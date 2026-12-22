# Zenith

Real-time astronomical phenomenon tracker featuring a Stellarium-Web-inspired interactive 3D WebGL sky dome, client-side ephemeris (`astronomy-engine`), mobile quaternion gyroscope/compass tracking, and MongoDB-backed GraphQL telemetry drawers.

## Stack

- **Frontend (`client/`):** React, Vite, Three.js, `astronomy-engine`, Apollo Client, React-Leaflet + Leaflet
- **Backend (`server/`):** Node.js, Express, Apollo Server (GraphQL), `node-cron`, Mongoose (MongoDB Time-Series collection with TTL expiry for ISS positions)

## Prerequisites

- Node.js 20+
- MongoDB Server running locally (`mongodb://127.0.0.1:27017/zenith`)

## Setup & Running Locally

1. **Install dependencies:**
   ```bash
   npm --prefix server install
   npm --prefix client install
   ```

2. **Configure environment (`server/.env`):**
   Copy `server/.env.example` to `server/.env` and optionally supply a NASA API key (`NASA_API_KEY=DEMO_KEY` by default).

3. **Start the backend server:**
   ```bash
   npm --prefix server start
   ```
   GraphQL endpoint runs at `http://localhost:4000/graphql`.

4. **Start the frontend:**
   - Desktop HTTP:
     ```bash
     npm --prefix client run dev
     ```
   - Mobile Gyro / Compass testing over HTTPS on LAN:
     ```bash
     npm --prefix client run dev:https
     ```
     Open `https://<YOUR-LAN-IP>:5173` on Android Chrome or iOS Safari. Vite proxies `/graphql` directly to `http://127.0.0.1:4000`.

## Verification

- Backend & MongoDB Time-Series / GraphQL check: `npm --prefix server run verify`
- Ephemeris & quaternion gyro math check: `node client/scripts/verifyMathAndGyro.mjs`
- Frontend production build: `npm --prefix client run build`
