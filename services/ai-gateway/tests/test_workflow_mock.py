from fastapi.testclient import TestClient
from app.main import app


def test_mock_is_independent_of_live_config(monkeypatch):
    monkeypatch.setenv('AI_GATEWAY_SECRET', 'test-key')
    monkeypatch.setenv('AI_PROVIDER', 'gemini')
    monkeypatch.delenv('GEMINI_API_KEY', raising=False)
    client = TestClient(app)
    payload = {'question': 'Summarize', 'context': ['synthetic input']}
    assert client.post('/v1/workflow-mock', json=payload).status_code == 401
    result = client.post('/v1/workflow-mock', json=payload, headers={'x-gateway-key': 'test-key'})
    assert result.status_code == 200
    assert result.json()['provider'] == 'mock'
    assert 'synthetic input' in result.json()['answer']
