import base64
import math
import pytest
from fastapi.testclient import TestClient
from app import main

client = TestClient(main.app)
headers = {"x-gateway-key": "test-secret"}

@pytest.fixture(autouse=True)
def config(monkeypatch):
    monkeypatch.setenv("AI_GATEWAY_SECRET", "test-secret")
    monkeypatch.setenv("AI_PROVIDER", "mock")
    monkeypatch.setenv("AI_MOCK_FALLBACK", "false")


def upload(name, text):
    return client.post("/v1/ingest", headers=headers, json={"name": name, "data": base64.b64encode(text).decode()})


def test_authentication():
    assert client.post("/v1/embed", json={"text": "hello"}).status_code == 401
    assert client.get("/v1/providers/health", headers=headers).json()["provider"] == "mock"


def test_ingest_overlap_and_reproducibility():
    text = ("AgentSphere support policy. " * 90).encode()
    r = upload("policy.md", text)
    assert r.status_code == 200
    data = r.json()
    assert len(data["chunks"]) == 3
    assert data["chunks"][0]["content"][-200:] == data["chunks"][1]["content"][:200]
    assert data == upload("policy.md", text).json()
    for c in data["chunks"]:
        assert len(c["vector"]) == 768
        assert math.isclose(sum(v*v for v in c["vector"]), 1)


@pytest.mark.parametrize("name,content", [("bad.exe", b"hello"), ("empty.txt", b" "), ("bad.csv", b"\xff"), ("large.txt", b"x"*12001)])
def test_invalid_documents(name, content):
    assert upload(name, content).status_code == 400


def test_mock_search_and_stream():
    a = client.post("/v1/embed", headers=headers, json={"text":"refund policy"}).json()
    b = client.post("/v1/embed", headers=headers, json={"text":"refund policy"}).json()
    assert a == b
    request = {"question":"refund?", "context":["Refunds within 30 days."]}
    assert client.post("/v1/generate", headers=headers, json=request).json()["provider"] == "mock"
    r = client.post("/v1/stream", headers=headers, json=request)
    assert "text/event-stream" in r.headers["content-type"] and '"done": true' in r.text


def test_gemini_payload_and_invalid_response(monkeypatch):
    monkeypatch.setenv("AI_PROVIDER", "gemini")
    monkeypatch.setenv("GEMINI_API_KEY", "synthetic")
    monkeypatch.setenv("GEMINI_EMBED_MODEL", "gemini-embedding-2")
    monkeypatch.setenv("GEMINI_MODEL", "gemini-3.8-flash")
    def fake(action, name, payload):
        assert action == "batchEmbedContents"
        assert payload["requests"][0]["outputDimensionality"] == 768
        return {"embeddings": [{"values": [1.0]*768}]}
    monkeypatch.setattr(main, "remote", fake)
    assert client.post("/v1/embed", headers=headers, json={"text":"hello"}).json()["embeddingId"] == "gemini:gemini-embedding-2:768"
    monkeypatch.setattr(main, "remote", lambda *args: {"embeddings": [{"values": [0.0]*768}]})
    assert client.post("/v1/embed", headers=headers, json={"text":"hello"}).status_code == 502


def test_generation_failure_and_explicit_fallback(monkeypatch):
    monkeypatch.setenv("AI_PROVIDER", "gemini")
    monkeypatch.setenv("GEMINI_API_KEY", "synthetic")
    monkeypatch.setenv("GEMINI_MODEL", "gemini-3.8-flash")
    def fail(*args):
        raise main.HTTPException(502,"outage")
    monkeypatch.setattr(main,"remote",fail)
    payload={"question":"test","context":["example"]}
    assert client.post("/v1/generate",headers=headers,json=payload).status_code == 502
    monkeypatch.setenv("AI_MOCK_FALLBACK","true")
    assert client.post("/v1/generate",headers=headers,json=payload).json()["provider"] == "mock"
