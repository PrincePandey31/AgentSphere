FROM python:3.12-slim

ENV PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1 PIP_DISABLE_PIP_VERSION_CHECK=1

WORKDIR /app/services/ai-gateway

COPY services/ai-gateway/requirements.txt ./

RUN python -m pip install --no-cache-dir --timeout 120 --retries 10 --prefer-binary -r requirements.txt && useradd --create-home --uid 10001 agent

COPY services/ai-gateway/app ./app

USER agent

EXPOSE 8011

CMD ["python", "-m", "uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8011", "--workers", "1"]
