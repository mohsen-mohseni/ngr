# packages/shared

Code and types shared between apps. Today it holds the TypeScript types generated from the backend's
OpenAPI schema:

```bash
docker compose up -d backend
./scripts/gen-types.sh   # writes packages/shared/src/api-types.ts
```

The frontend currently uses a hand-written mirror of the API contract (`apps/frontend/src/lib/api/types.ts`).
Once the generated file is committed, CI can compare the two to catch contract drift.
