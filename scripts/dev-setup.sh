#!/usr/bin/env bash
# Start the development stack. Migrations and the seed run automatically when the backend starts.
set -euo pipefail
cd "$(dirname "$0")/.."
[ -f .env ] || cp .env.example .env
echo "Site: http://localhost  |  API docs: http://localhost:8000/api/docs  |  Emails: http://localhost:8025"
exec docker compose up --build --watch
