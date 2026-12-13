import html
import json
import os
import re
import threading
import time
from collections import defaultdict, deque
from contextlib import asynccontextmanager
from datetime import datetime
from typing import Any
from uuid import UUID

import httpx
from fastapi import Depends, FastAPI, HTTPException, Query, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field

from .database import connect, initialize_database
from .response_agents import (
    ExecutionAgent,
    ResponseAgentError,
    response_brief_json,
    run_response_workflow,
)
from .security import (
    anonymous_identity,
    create_access_token,
    get_optional_user,
    require_role,
    require_user,
    verify_password,
)

TRANSLATE_URL = "https://translation.googleapis.com/language/translate/v2"
LANGUAGES_URL = "https://translation.googleapis.com/language/translate/v2/languages"
_subscribers: set[Any] = set()
_subscribers_lock = threading.Lock()
_rate_lock = threading.Lock()
_request_times: dict[str, deque[float]] = defaultdict(deque)
_response_request_times: dict[str, deque[float]] = defaultdict(deque)


@asynccontextmanager
async def lifespan(_: FastAPI):
    initialize_database()
    yield


app = FastAPI(title="DisasterRelife API", version="1.0.0", lifespan=lifespan)
allowed_origins = [
    origin.strip()
    for origin in os.getenv(
        "CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173"
    ).split(",")
    if origin.strip()
]
app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PATCH", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)


class LoginRequest(BaseModel):
    email: str = Field(min_length=3, max_length=254)
    password: str = Field(min_length=1, max_length=256)


class HazardRequest(BaseModel):
    id: UUID
    category: str = Field(pattern=r"^(waterlogging|blocked_bridge|power_line|other)$")
    severity: str = Field(pattern=r"^(low|medium|high)$")
    edge_id: str | None = Field(default=None, max_length=120)
    lat: float = Field(ge=-90, le=90)
    lng: float = Field(ge=-180, le=180)
    note: str | None = Field(default=None, max_length=1000)
    created_at: datetime


class HazardReview(BaseModel):
    status: str = Field(pattern=r"^(confirmed|rejected|cleared)$")
    severity: str = Field(pattern=r"^(low|medium|high)$")
    edge_id: str | None = Field(default=None, max_length=120)


class BedChange(BaseModel):
    delta: int = Field(ge=-150, le=150)


class StockUpdate(BaseModel):
    food_packets: int = Field(ge=0, le=1_000_000)
    medical_kits: int = Field(ge=0, le=1_000_000)
    is_open: bool


class ChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=500)
    target_language: str = Field(pattern=r"^[a-zA-Z]{2,3}(?:[-_][a-zA-Z0-9]{2,8})?$")


class ResponseBriefReview(BaseModel):
    decision: str = Field(pattern=r"^(reviewed|dismissed)$")


def user_summary(user: dict[str, Any]) -> dict[str, Any]:
    return {
        "id": user["sub"],
        "email": user.get("email"),
        "isAnonymous": bool(user.get("is_anonymous")),
    }


def publish_refresh() -> None:
    with _subscribers_lock:
        for subscriber in list(_subscribers):
            subscriber.put_nowait({"type": "refresh"})


def enforce_translation_limit(request: Request) -> None:
    client_ip = request.client.host if request.client else "unknown"
    now = time.monotonic()
    with _rate_lock:
        recent = _request_times[client_ip]
        while recent and recent[0] < now - 60:
            recent.popleft()
        if len(recent) >= 30:
            raise HTTPException(status_code=429, detail="Chat rate limit reached. Try again in a minute.")
        recent.append(now)


def enforce_response_agent_limit(actor_id: str) -> None:
    now = time.monotonic()
    with _rate_lock:
        recent = _response_request_times[actor_id]
        while recent and recent[0] < now - 300:
            recent.popleft()
        if len(recent) >= 3:
            raise HTTPException(
                status_code=429,
                detail="Response brief limit reached. Try again in five minutes.",
            )
        recent.append(now)


def translated_text(result: dict[str, Any]) -> str:
    data = result.get("data")
    translations = data.get("translations") if isinstance(data, dict) else None
    text = (
        translations[0].get("translatedText")
        if isinstance(translations, list) and translations and isinstance(translations[0], dict)
        else None
    )
    if not isinstance(text, str):
        raise HTTPException(status_code=502, detail="Translation service returned an invalid response.")
    return html.unescape(text)


async def google_translate(text: str, target: str) -> str:
    key = os.getenv("GOOGLE_TRANSLATE_API_KEY")
    if not key:
        raise HTTPException(status_code=503, detail="Google Cloud Translation is not configured on the server.")
    try:
        async with httpx.AsyncClient(timeout=10) as client:
            response = await client.post(
                TRANSLATE_URL,
                params={"key": key},
                json={"q": text, "target": target, "format": "text"},
            )
        data = response.json()
    except (httpx.HTTPError, ValueError):
        raise HTTPException(status_code=502, detail="Could not reach Google Cloud Translation.")
    if response.is_error:
        detail = data.get("error", {}).get("message", "Translation request failed.")
        raise HTTPException(status_code=502, detail=detail)
    return translated_text(data)


def safety_reply(message: str) -> str:
    normalized = message.lower()
    if re.search(r"\b(emergency|urgent|trapped|injur(?:y|ed)|bleed(?:ing)?|danger|help|112)\b", normalized):
        return "If anyone is in immediate danger, call India’s emergency number 112 now. Move to a safer, higher place if you can do so without crossing floodwater."
    if re.search(r"\b(flood|water|rain|river|dam|overflow)\b", normalized):
        return "Move to higher ground and stay away from floodwater, drains, and riverbanks. Never walk or drive through moving water. Check the Flood Watch page for current alerts."
    if re.search(r"\b(shelter|safe place|camp|relief)\b", normalized):
        return "Open the Shelters page to see listed relief locations and their reported availability. Confirm locally before traveling, and avoid routes through floodwater."
    if re.search(r"\b(route|road|directions|navigate|way)\b", normalized):
        return "Use the map to set your location and find a route. Do not follow a route through standing or moving floodwater; call 112 if you are in immediate danger."
    return "I can help with flood safety, shelters, and routes. Tell me what is happening. If you are in immediate danger, call India’s emergency number 112."


@app.get("/api/health")
def health() -> dict[str, str]:
    with connect() as connection:
        connection.execute("SELECT 1")
    return {"status": "ok"}


@app.post("/api/auth/anonymous")
def create_anonymous_session() -> dict[str, Any]:
    identity = anonymous_identity()
    token = create_access_token(identity, "citizen", is_anonymous=True)
    user = {"sub": str(identity), "is_anonymous": True}
    return {"access_token": token, "token_type": "bearer", "user": user_summary(user), "profile": None}


@app.post("/api/auth/login")
def login(payload: LoginRequest) -> dict[str, Any]:
    with connect() as connection:
        staff = connection.execute(
            "SELECT id, email, password_hash, role, shelter_id FROM staff_users WHERE email = %s",
            (payload.email.strip().lower(),),
        ).fetchone()
    if not staff or not verify_password(payload.password, staff["password_hash"]):
        raise HTTPException(status_code=401, detail="Email or password is incorrect.")
    profile = {
        "id": str(staff["id"]),
        "role": staff["role"],
        "shelter_id": str(staff["shelter_id"]) if staff["shelter_id"] else None,
    }
    token = create_access_token(
        staff["id"], staff["role"], email=staff["email"], shelter_id=staff["shelter_id"]
    )
    user = {"sub": str(staff["id"]), "email": staff["email"], "is_anonymous": False}
    return {"access_token": token, "token_type": "bearer", "user": user_summary(user), "profile": profile}


@app.get("/api/bootstrap")
def bootstrap(user: dict[str, Any] | None = Depends(get_optional_user)) -> dict[str, Any]:
    with connect() as connection:
        shelters = connection.execute("SELECT * FROM shelters ORDER BY name").fetchall()
        contacts = connection.execute("SELECT * FROM contacts ORDER BY id").fetchall()
        if user and user.get("role") == "verifier" and not user.get("is_anonymous"):
            hazards = connection.execute("SELECT * FROM hazards ORDER BY created_at DESC").fetchall()
            audit_log = connection.execute(
                "SELECT * FROM audit_log ORDER BY id DESC LIMIT 50"
            ).fetchall()
        elif user:
            hazards = connection.execute(
                """
                SELECT * FROM hazards
                WHERE status = 'confirmed' OR reported_by = %s
                ORDER BY created_at DESC
                """,
                (UUID(user["sub"]),),
            ).fetchall()
            audit_log = []
        else:
            hazards = connection.execute(
                "SELECT * FROM hazards WHERE status = 'confirmed' ORDER BY created_at DESC"
            ).fetchall()
            audit_log = []

    staff_profile = None
    if user and not user.get("is_anonymous") and user.get("role") in ("verifier", "shelter_admin"):
        staff_profile = {
            "id": user["sub"],
            "role": user["role"],
            "shelter_id": user.get("shelter_id"),
        }
    return {
        "shelters": shelters,
        "hazards": hazards,
        "contacts": contacts,
        "auditLog": audit_log,
        "authUser": user_summary(user) if user else None,
        "staffProfile": staff_profile,
    }


@app.post("/api/hazards", status_code=201)
def create_hazard(
    payload: HazardRequest,
    user: dict[str, Any] = Depends(require_user),
) -> dict[str, Any]:
    with connect() as connection:
        connection.execute("SELECT pg_advisory_xact_lock(hashtext(%s))", (user["sub"],))
        recent = connection.execute(
            "SELECT count(*) AS count FROM hazards WHERE reported_by = %s AND created_at > now() - interval '10 minutes'",
            (UUID(user["sub"]),),
        ).fetchone()["count"]
        if recent >= 8:
            raise HTTPException(status_code=429, detail="Too many reports. Try again in 10 minutes.")
        row = connection.execute(
            """
            INSERT INTO hazards (id, category, severity, status, edge_id, lat, lng, note, reported_by, created_at)
            VALUES (%s, %s, %s, 'pending', %s, %s, %s, %s, %s, %s)
            ON CONFLICT (id) DO NOTHING
            RETURNING *
            """,
            (
                payload.id,
                payload.category,
                payload.severity,
                payload.edge_id,
                payload.lat,
                payload.lng,
                payload.note,
                UUID(user["sub"]),
                payload.created_at,
            ),
        ).fetchone()
        if not row:
            row = connection.execute(
                "SELECT * FROM hazards WHERE id = %s AND reported_by = %s",
                (payload.id, UUID(user["sub"])),
            ).fetchone()
            if not row:
                raise HTTPException(status_code=409, detail="A report with that ID already exists.")
    publish_refresh()
    return row


@app.patch("/api/hazards/{hazard_id}/review")
def review_hazard(
    hazard_id: UUID,
    payload: HazardReview,
    user: dict[str, Any] = Depends(require_role("verifier")),
) -> dict[str, Any]:
    with connect() as connection:
        hazard = connection.execute(
            """
            UPDATE hazards SET status = %s, severity = %s, edge_id = %s
            WHERE id = %s RETURNING *
            """,
            (payload.status, payload.severity, payload.edge_id, hazard_id),
        ).fetchone()
        if not hazard:
            raise HTTPException(status_code=404, detail="Hazard not found.")
        connection.execute(
            "INSERT INTO audit_log (actor, action, target) VALUES (%s, %s, %s)",
            (UUID(user["sub"]), f"review_hazard:{payload.status}:{payload.severity}", hazard_id),
        )
    publish_refresh()
    return hazard


def require_assigned_shelter(user: dict[str, Any], shelter_id: UUID) -> None:
    if user.get("role") != "shelter_admin" or user.get("shelter_id") != str(shelter_id):
        raise HTTPException(status_code=403, detail="Not assigned administrator for this shelter.")


@app.patch("/api/shelters/{shelter_id}/beds")
def change_beds(
    shelter_id: UUID,
    payload: BedChange,
    user: dict[str, Any] = Depends(require_role("shelter_admin")),
) -> dict[str, Any]:
    require_assigned_shelter(user, shelter_id)
    with connect() as connection:
        shelter = connection.execute(
            """
            UPDATE shelters SET beds_used = beds_used + %s, updated_at = now()
            WHERE id = %s AND beds_used + %s BETWEEN 0 AND beds_total
            RETURNING *
            """,
            (payload.delta, shelter_id, payload.delta),
        ).fetchone()
        if not shelter:
            exists = connection.execute("SELECT 1 FROM shelters WHERE id = %s", (shelter_id,)).fetchone()
            if not exists:
                raise HTTPException(status_code=404, detail="Shelter not found.")
            raise HTTPException(status_code=409, detail="Bed count must remain between zero and total capacity.")
        connection.execute(
            "INSERT INTO audit_log (actor, action, target) VALUES (%s, %s, %s)",
            (UUID(user["sub"]), f"change_beds:{payload.delta:+d}", shelter_id),
        )
    publish_refresh()
    return shelter


@app.patch("/api/shelters/{shelter_id}/stock")
def update_stock(
    shelter_id: UUID,
    payload: StockUpdate,
    user: dict[str, Any] = Depends(require_role("shelter_admin")),
) -> dict[str, Any]:
    require_assigned_shelter(user, shelter_id)
    with connect() as connection:
        shelter = connection.execute(
            """
            UPDATE shelters SET food_packets = %s, medical_kits = %s, is_open = %s, updated_at = now()
            WHERE id = %s RETURNING *
            """,
            (payload.food_packets, payload.medical_kits, payload.is_open, shelter_id),
        ).fetchone()
        if not shelter:
            raise HTTPException(status_code=404, detail="Shelter not found.")
        connection.execute(
            "INSERT INTO audit_log (actor, action, target) VALUES (%s, %s, %s)",
            (
                UUID(user["sub"]),
                f"update_stock:open={str(payload.is_open).lower()},food={payload.food_packets},med={payload.medical_kits}",
                shelter_id,
            ),
        )
    publish_refresh()
    return shelter


@app.get("/api/events")
def events() -> StreamingResponse:
    from queue import Empty, Queue

    subscriber: Queue[dict[str, str]] = Queue()
    with _subscribers_lock:
        _subscribers.add(subscriber)

    def generate():
        try:
            yield "retry: 3000\n\n"
            while True:
                try:
                    event = subscriber.get(timeout=15)
                    yield f"data: {json.dumps(event)}\n\n"
                except Empty:
                    yield ": keepalive\n\n"
        finally:
            with _subscribers_lock:
                _subscribers.discard(subscriber)

    return StreamingResponse(
        generate(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )


def response_brief_row(row: dict[str, Any]) -> dict[str, Any]:
    return response_brief_json(row)


@app.get("/api/response/briefs")
def list_response_briefs(
    limit: int = Query(default=10, ge=1, le=50),
    user: dict[str, Any] = Depends(require_role("verifier")),
) -> dict[str, Any]:
    with connect() as connection:
        rows = connection.execute(
            "SELECT * FROM response_briefs ORDER BY created_at DESC LIMIT %s",
            (limit,),
        ).fetchall()
    return {"briefs": [response_brief_row(row) for row in rows]}


@app.post("/api/response/briefs", status_code=201)
async def create_response_brief(
    user: dict[str, Any] = Depends(require_role("verifier")),
) -> dict[str, Any]:
    enforce_response_agent_limit(user["sub"])
    try:
        workflow = await run_response_workflow()
    except ResponseAgentError as error:
        raise HTTPException(status_code=error.status_code, detail=error.detail) from error
    return ExecutionAgent().save_for_human_review(workflow, user["sub"])


@app.patch("/api/response/briefs/{brief_id}/review")
def review_response_brief(
    brief_id: UUID,
    payload: ResponseBriefReview,
    user: dict[str, Any] = Depends(require_role("verifier")),
) -> dict[str, Any]:
    with connect() as connection:
        row = connection.execute(
            """
            UPDATE response_briefs
            SET status = %s, review_decision = %s, reviewed_by = %s, reviewed_at = now()
            WHERE id = %s AND status = 'pending_review'
            RETURNING *
            """,
            (payload.decision, payload.decision, UUID(user["sub"]), brief_id),
        ).fetchone()
        if not row:
            exists = connection.execute(
                "SELECT 1 FROM response_briefs WHERE id = %s", (brief_id,)
            ).fetchone()
            if not exists:
                raise HTTPException(status_code=404, detail="Response brief not found.")
            raise HTTPException(status_code=409, detail="Response brief has already been reviewed.")
        connection.execute(
            "INSERT INTO audit_log (actor, action, target) VALUES (%s, %s, %s)",
            (UUID(user["sub"]), f"response_brief_{payload.decision}", brief_id),
        )
    return response_brief_row(row)


@app.get("/api/relife/languages")
async def relife_languages(request: Request) -> dict[str, Any]:
    enforce_translation_limit(request)
    key = os.getenv("GOOGLE_TRANSLATE_API_KEY")
    if not key:
        raise HTTPException(status_code=503, detail="Google Cloud Translation is not configured on the server.")
    try:
        async with httpx.AsyncClient(timeout=10) as client:
            response = await client.get(LANGUAGES_URL, params={"target": "en", "key": key})
        result = response.json()
    except (httpx.HTTPError, ValueError):
        raise HTTPException(status_code=502, detail="Could not load Google Cloud Translation languages.")
    if response.is_error or not isinstance(result.get("data", {}).get("languages"), list):
        detail = result.get("error", {}).get("message", "Could not load supported languages.")
        raise HTTPException(status_code=502, detail=detail)
    languages = [
        {"code": item["language"], "name": item["name"]}
        for item in result["data"]["languages"]
        if isinstance(item.get("language"), str) and isinstance(item.get("name"), str)
    ]
    return {"languages": sorted(languages, key=lambda item: item["name"].casefold())}


@app.post("/api/relife/chat")
async def relife_chat(payload: ChatRequest, request: Request) -> dict[str, str]:
    enforce_translation_limit(request)
    english_message = await google_translate(payload.message.strip(), "en")
    reply = safety_reply(english_message)
    return {"reply": await google_translate(reply, payload.target_language)}
