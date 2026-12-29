# TEMNORA — Intelligent Temperature Management

TEMNORA is a React + TypeScript + Vite interface backed by a FastAPI service and a LangGraph temperature assistant. The API sends requests to a RabbitMQ queue, the Worker runs the graph, PostgreSQL stores LangGraph checkpoints, and MongoDB stores request logs.

## Start the complete application

From the repository root, run:

```powershell
docker compose up --build
```

Open **http://localhost:5173**. The Vite development server proxies `/api` requests to the `api` Compose service; the browser never needs to resolve an internal Docker hostname. API docs are available at http://localhost:8000/docs and RabbitMQ management at http://localhost:15672.

Docker Compose supplies safe local-only defaults for infrastructure credentials, so the stack can start without an `.env` file. To customize them, copy `.env.example` to `.env` and edit the values before first startup. Keep `.env` private. If changing credentials after a database volume has already been initialized, update that service's stored credentials deliberately; changing environment variables alone does not rewrite existing database users.

## Assistant credentials

The graph uses Cloudflare Workers AI through the OpenAI-compatible API. Set `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN` in `.env` for assistant requests. The configured token needs permission to invoke Workers AI. `CLOUDFLARE_MODEL` defaults to `@cf/google/gemma-4-26b-a4b-it`. The local infrastructure and UI can start with those two values empty, but LLM-backed chat requests will fail until valid credentials are supplied. Do not put credentials in Dockerfiles or source files.

## Services and persistence

| Service | Purpose | Host access |
| --- | --- | --- |
| `frontend` | Vite-hosted React interface and API proxy | `http://localhost:5173` |
| `api` | FastAPI chat endpoint and RabbitMQ request/reply | `http://localhost:8000` |
| `worker` | Consumes temperature tasks and invokes LangGraph | Internal only |
| `postgres` | LangGraph checkpoints | Internal only |
| `rabbitmq` | API-to-worker messaging | Internal; management UI on port 15672 |
| `mongodb` | API request logs | Internal only |

Named volumes `postgres_data`, `rabbitmq_data`, and `mongodb_data` preserve service state across normal restarts and image rebuilds. The worker's existing `PostgresSaver.setup()` initializes the LangGraph checkpoint schema when it starts after PostgreSQL reports healthy. MongoDB creates its configured database and collections on first use. No startup path drops or resets stored data.

## Useful commands

Run these from the repository root:

```powershell
# Start and build
docker compose up --build

# Stop containers and network while preserving database volumes
docker compose down

# Follow all service logs
docker compose logs -f

# Follow one service
docker compose logs -f api

# Restart one service
docker compose restart worker

# Rebuild and recreate after code or dependency changes
docker compose up --build -d

# Check container health/status
docker compose ps

# Run the frontend TypeScript and production build checks
docker compose run --rm frontend npm run build

# Run Python tests if/when a test suite is present
docker compose run --rm api python -m pytest
```

`docker compose down -v` removes the persistent database volumes and their data; use it only when intentionally resetting local state. Pressing Ctrl+C in the foreground `docker compose up` sends a normal stop signal, and `docker compose down` stops services without deleting data. The Worker reconnects to RabbitMQ after connection failures, and its 30-second stop grace period allows in-flight work to finish where possible.

## API contract

`POST /chat` accepts `{ "message": "...", "thread_id": "..." }` and returns the answer with request and temperature state metadata. `GET /health` is the Compose readiness endpoint. The temperatures represent simulated checkpointed agent state, not physical sensor readings.
