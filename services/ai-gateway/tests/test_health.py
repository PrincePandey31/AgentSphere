from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)


def test_liveness():
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json() == {"status": "healthy", "service": "agentsphere-ai-gateway"}


def test_readiness_does_not_claim_inference():
    response = client.get("/ready")
    assert response.status_code == 200
    assert response.json()["inference_enabled"] is False


def test_provider_configuration(monkeypatch):
    monkeypatch.setenv("AI_PROVIDER", "mock")
    assert client.get("/").json()["model_provider"] == "mock"


def test_unknown_endpoint():
    assert client.get("/missing").status_code == 404


def test_invalid_method():
    assert client.post("/health").status_code == 405
