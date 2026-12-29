# TEMNORA — Intelligent Temperature Management

A React + TypeScript + Vite interface for intelligent temperature management.

Your temperature. Your comfort.

## Run

```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```

The API defaults to `http://localhost:8000`. Set `VITE_API_URL` to override it.

The interface displays temperatures only after the API returns the agent's saved state. These are simulated application values, not physical sensor readings.
