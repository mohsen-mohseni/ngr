# syntax=docker/dockerfile:1.7
# Optional mirrors (set in .env, passed by compose.yaml): IMAGE_PREFIX for Docker Hub images,
# PIP_INDEX_URL for Python packages. Empty = the public defaults.
ARG IMAGE_PREFIX=""
FROM ${IMAGE_PREFIX}library/python:3.12-slim AS base
ARG PIP_INDEX_URL=""
ENV PIP_INDEX_URL=${PIP_INDEX_URL:-https://pypi.org/simple} \
    PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1
WORKDIR /app
RUN groupadd --system app && useradd --system --gid app --home /app app \
    && mkdir -p /data/uploads /data/media && chown -R app:app /data

COPY pyproject.toml ./
# Install dependencies first (cached layer), then the code.
RUN pip install --upgrade pip \
    && python - <<'PY'
import tomllib, subprocess, sys
deps = tomllib.load(open("pyproject.toml", "rb"))["project"]["dependencies"]
subprocess.check_call([sys.executable, "-m", "pip", "install", *deps])
PY

FROM base AS dev
RUN python - <<'PY'
import tomllib, subprocess, sys
deps = tomllib.load(open("pyproject.toml", "rb"))["project"]["optional-dependencies"]["dev"]
subprocess.check_call([sys.executable, "-m", "pip", "install", *deps])
PY
COPY --chown=app:app . .
USER app
EXPOSE 8000
ENTRYPOINT ["sh", "./docker-entrypoint.sh"]
# BIND_HOST: 0.0.0.0 on a bridge network; 127.0.0.1 with host networking.
CMD ["sh", "-c", "exec uvicorn app.main:app --host \"${BIND_HOST:-0.0.0.0}\" --port 8000 --reload --proxy-headers"]

FROM base AS prod
COPY --chown=app:app app ./app
COPY --chown=app:app alembic ./alembic
COPY --chown=app:app alembic.ini ./
COPY --chown=app:app docker-entrypoint.sh ./
USER app
EXPOSE 8000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD python -c "import urllib.request,sys; sys.exit(0 if urllib.request.urlopen('http://127.0.0.1:8000/api/v1/health', timeout=4).status == 200 else 1)"
ENTRYPOINT ["sh", "./docker-entrypoint.sh"]
CMD ["sh", "-c", "exec uvicorn app.main:app --host \"${BIND_HOST:-0.0.0.0}\" --port 8000 --workers 2 --proxy-headers --forwarded-allow-ips '*'"]
