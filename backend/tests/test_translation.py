import asyncio

import pytest
from fastapi import HTTPException
from starlette.requests import Request

from app import main


def test_language_list_is_available_without_translation_credentials(monkeypatch):
    monkeypatch.delenv("GOOGLE_TRANSLATE_API_KEY", raising=False)
    request = Request({"type": "http", "client": ("127.0.0.1", 1234)})

    languages = asyncio.run(main.relife_languages(request))["languages"]

    assert {"code": "kn", "name": "Kannada"} in languages
    assert {"code": "en", "name": "English"} in languages


def test_chat_uses_selected_language_for_input_and_reply(monkeypatch):
    calls = []

    async def fake_translate(text, source, target):
        calls.append((text, source, target))
        return "flood" if target == "en" else "localized reply"

    monkeypatch.setattr(main, "mymemory_translate", fake_translate)
    request = Request({"type": "http", "client": ("127.0.0.1", 1234)})
    payload = main.ChatRequest(message="flood", target_language="kn")

    response = asyncio.run(main.relife_chat(payload, request))

    assert response["reply"]
    assert calls[0] == ("flood", "kn", "en")
    assert calls[1][1:] == ("en", "kn")


def test_mymemory_translation_uses_language_pair_and_unescapes_text(monkeypatch):
    calls = {}
    monkeypatch.setattr(main, "MYMEMORY_TRANSLATE_URL", "https://translation.example/get")

    class FakeResponse:
        is_error = False

        def json(self):
            return {
                "responseStatus": 200,
                "responseData": {"translatedText": "Namaskara &amp; stay safe"},
            }

    class FakeAsyncClient:
        def __init__(self, timeout):
            calls["timeout"] = timeout

        async def __aenter__(self):
            return self

        async def __aexit__(self, *_args):
            return None

        async def get(self, url, params):
            calls.update({"url": url, "params": params})
            return FakeResponse()

    monkeypatch.setattr(main.httpx, "AsyncClient", FakeAsyncClient)

    translated = asyncio.run(main.mymemory_translate("hello", "en", "kn"))

    assert translated == "Namaskara & stay safe"
    assert calls["url"] == "https://translation.example/get"
    assert calls["params"] == {"q": "hello", "langpair": "en|kn"}
    assert calls["timeout"] == 10


def test_mymemory_translation_raises_on_provider_failure(monkeypatch):
    class FakeResponse:
        is_error = False

        def json(self):
            return {"responseStatus": "403", "responseDetails": "unsupported pair"}

    class FakeAsyncClient:
        def __init__(self, timeout):
            pass

        async def __aenter__(self):
            return self

        async def __aexit__(self, *_args):
            return None

        async def get(self, url, params):
            return FakeResponse()

    monkeypatch.setattr(main.httpx, "AsyncClient", FakeAsyncClient)

    with pytest.raises(HTTPException) as error:
        asyncio.run(main.mymemory_translate("hello", "en", "xx"))

    assert error.value.status_code == 502


def test_mymemory_translation_skips_identical_languages(monkeypatch):
    def unexpected_client(*_args, **_kwargs):
        raise AssertionError("Translation service should not be called for identical languages.")

    monkeypatch.setattr(main.httpx, "AsyncClient", unexpected_client)

    assert asyncio.run(main.mymemory_translate("hello", "en", "EN")) == "hello"
