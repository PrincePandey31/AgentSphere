import json
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from app.main import app

CASES = json.loads((Path(__file__).resolve().parents[1] / 'evaluations' / 'prompt-cases.json').read_text(encoding='utf-8'))

@pytest.mark.parametrize('case', CASES, ids=[c['id'] for c in CASES])
def test_mock_prompt_contract(case, monkeypatch):
    monkeypatch.setenv('AI_PROVIDER', 'mock')
    monkeypatch.setenv('AI_GATEWAY_SECRET', 'regression-only')
    monkeypatch.setenv('AI_MOCK_FALLBACK', 'false')
    client = TestClient(app)
    payload = {'question': case['question'], 'context': case['context']}
    response = client.post('/v1/generate', json=payload, headers={'x-gateway-key': 'regression-only'})
    assert response.status_code == 200
    result = response.json()
    assert set(result) == {'provider', 'answer', 'usage'}
    assert result['provider'] == 'mock'
    assert result['answer'].startswith('[MOCK')
    assert result['answer'].endswith(case['expected'])
    assert result['usage'] is None


def test_mock_evaluation_rejects_unbounded_context(monkeypatch):
    monkeypatch.setenv('AI_GATEWAY_SECRET', 'regression-only')
    monkeypatch.setenv('AI_PROVIDER', 'mock')
    response = TestClient(app).post('/v1/generate', json={'question':'test','context':['a'] * 6}, headers={'x-gateway-key':'regression-only'})
    assert response.status_code == 422
