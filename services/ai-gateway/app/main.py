from fastapi import FastAPI
from pydantic import BaseModel


class Health(BaseModel):
    status: str
    service: str


app = FastAPI(title="AgentSphere AI Gateway", version="0.1.0")


@app.get("/", tags=["foundation"])
def root():
    return {"name": "AgentSphere", "phase": 1, "model_provider": "not_configured"}


@app.get("/health", response_model=Health, tags=["foundation"])
def health():
    return Health(status="healthy", service="agentsphere-ai-gateway")


@app.get("/ready", tags=["foundation"])
def ready():
    return {"status": "ready", "scope": "foundation", "inference_enabled": False}
