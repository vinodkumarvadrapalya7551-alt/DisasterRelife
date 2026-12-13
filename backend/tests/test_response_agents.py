import asyncio
import json

import pytest

from app.response_agents import (
    BriefingAgent,
    DecisionAgent,
    GeminiBrief,
    ResponseAgentError,
    summarize_cwc_payload,
    validate_evidence_refs,
)


def test_cwc_summary_reports_local_coverage_and_forecast_thresholds():
    summary = summarize_cwc_payload(
        {
            "success": True,
            "cwcData": [
                {
                    "name": "Karnataka station",
                    "state": "KARNATAKA",
                    "WarningLevel": 10,
                    "DangerLevel": 15,
                    "levels": [{"forecast_level": 16}],
                },
                {
                    "name": "Other state station",
                    "state": "TELANGANA",
                    "WarningLevel": 20,
                    "DangerLevel": 25,
                    "levels": [{"forecast_level": 22}],
                },
            ],
        },
        "2026-12-13T00:00:00+00:00",
    )

    assert summary["stationCount"] == 2
    assert summary["karnatakaStationCount"] == 1
    assert summary["karnatakaDangerStationCount"] == 1
    assert summary["nationalWarningStationCount"] == 1
    assert summary["nationalDangerStationCount"] == 1


def test_cwc_summary_rejects_empty_or_malformed_feeds():
    with pytest.raises(ValueError):
        summarize_cwc_payload({"success": True, "cwcData": []}, "now")


def test_decision_agent_uses_confirmed_snapshot_and_warns_about_missing_local_cwc():
    research = {
        "sources": {
            "verifiedHazards": {
                "status": "available",
                "confirmedCount": 1,
                "bySeverity": {"high": 1, "medium": 0, "low": 0},
            },
            "shelters": [
                {"id": "s1", "isOpen": True, "bedsAvailable": 4},
                {"id": "s2", "isOpen": False, "bedsAvailable": 10},
            ],
            "cwc": {
                "status": "available",
                "stationCount": 12,
                "karnatakaStationCount": 0,
                "karnatakaWarningStationCount": 0,
                "karnatakaDangerStationCount": 0,
            },
        }
    }

    decision = DecisionAgent().decide(research)

    assert any("high-severity" in signal["title"] for signal in decision["signals"])
    assert any("4 reported available beds" in signal["detail"] for signal in decision["signals"])
    assert any("no Karnataka station" in item for item in decision["limitations"])
    assert any("verifier review" in item for item in decision["operatorChecks"])


def test_gemini_observations_cannot_cite_unknown_evidence():
    brief = GeminiBrief.model_validate({
        "summary": "A concise summary.",
        "summaryEvidenceRefs": ["hazards:confirmed"],
        "observations": [{
            "text": "A reported observation.",
            "evidenceRefs": ["hazards:confirmed"],
        }],
    })

    with pytest.raises(ResponseAgentError, match="unknown evidence reference"):
        validate_evidence_refs(brief, {"shelter:s1"})


def test_briefing_agent_fails_explicitly_when_gemini_is_not_configured(monkeypatch):
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)

    with pytest.raises(ResponseAgentError, match="Gemini is not configured"):
        asyncio.run(BriefingAgent().draft({}, {}))


def test_briefing_agent_keeps_api_key_in_header_and_validates_citations(monkeypatch):
    monkeypatch.setenv("GEMINI_API_KEY", "test-key")
    calls = {}

    class FakeResponse:
        is_error = False

        def json(self):
            return {
                "candidates": [{
                    "content": {
                        "parts": [{
                            "text": json.dumps({
                                "summary": "One confirmed report is in the snapshot.",
                                "summaryEvidenceRefs": ["hazards:confirmed"],
                                "observations": [{
                                    "text": "The data contains one confirmed report.",
                                    "evidenceRefs": ["hazards:confirmed"],
                                }],
                            })
                        }]
                    }
                }]
            }

    class FakeAsyncClient:
        def __init__(self, timeout):
            calls["timeout"] = timeout

        async def __aenter__(self):
            return self

        async def __aexit__(self, *_args):
            return None

        async def post(self, url, headers, json):
            calls.update({"url": url, "headers": headers, "body": json})
            return FakeResponse()

    monkeypatch.setattr("app.response_agents.httpx.AsyncClient", FakeAsyncClient)
    research = {
        "facts": [{"ref": "hazards:confirmed", "text": "One confirmed report."}],
        "sources": {
            "verifiedHazards": {"status": "available"},
            "cwc": {"status": "available"},
        },
    }

    result, model = asyncio.run(BriefingAgent().draft(research, {"signals": []}))

    assert model == "gemini-4-hydrogen"
    assert result["summaryEvidenceRefs"] == ["hazards:confirmed"]
    assert calls["headers"]["x-goog-api-key"] == "test-key"
    assert "test-key" not in calls["url"]
    assert calls["timeout"] == 25
