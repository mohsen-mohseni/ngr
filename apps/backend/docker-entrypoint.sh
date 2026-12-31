#!/bin/sh
# Container start-up for the backend image (API and scheduler).
#   RUN_MIGRATIONS=true (default): apply pending Alembic migrations first.
#   RUN_SEED=true: run the idempotent seed (first admin, countries, taxonomy, pages, sample services).
set -e
if [ "${RUN_MIGRATIONS:-true}" = "true" ]; then
  alembic upgrade head
fi
if [ "${RUN_SEED:-false}" = "true" ]; then
  python -m app.cli seed
fi
exec "$@"
