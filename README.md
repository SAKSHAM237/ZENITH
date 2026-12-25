# Zenith

**An interactive 3D night sky, real-time satellite tracker, asteroid radar, and Earth observatory—right in your browser.**

[![React](https://img.shields.io/badge/React-18.3.1-61dafb?logo=react&logoColor=white)](https://react.dev/)
[![Three.js](https://img.shields.io/badge/Three.js-0.173.0-black?logo=three.js)](https://threejs.org/)
[![Apollo GraphQL](https://img.shields.io/badge/Apollo_GraphQL-4.13.0-311C87?logo=apollographql&logoColor=white)](https://www.apollographql.com/)
[![MongoDB](https://img.shields.io/badge/MongoDB-Time--Series_TTL-47A248?logo=mongodb&logoColor=white)](https://www.mongodb.com/)
[![Frontend](https://img.shields.io/badge/Frontend-Vercel-000000?logo=vercel)](https://client-nine-chi-bzjfclbq4e.vercel.app)
[![Backend](https://img.shields.io/badge/API-Railway-0B0D0E?logo=railway)](https://zenith-server-production.up.railway.app/health)

### Live Links
- **Live Web App:** https://client-nine-chi-bzjfclbq4e.vercel.app *(also https://client-ultron10.vercel.app)*
- **Live GraphQL API Health Check:** https://zenith-server-production.up.railway.app/health

<!-- Add desktop & mobile screenshots here -->

---

## Part 1: For Everyone

### What Is Zenith?
Space data is usually scattered across separate NASA feeds, dense scientific tables, and heavy desktop planetarium apps. **Zenith** brings the live sky and active space telemetry together inside one fast web page that runs on both laptops and phones. Whether you are standing under open stars or sitting indoors under a roof, you can drag around the sky or point your phone toward the ceiling to see exactly which stars, constellations, planets, deep-sky objects, or the International Space Station are in that direction right now.

### Key Features at a Glance

| Feature | What You Can Do |
| --- | --- |
| **Interactive 3D Sky** | Explore 28,597 stars, nebulae, galaxies, planets, Pluto, Jupiter's Galilean moons, asteroids, comets, and constellations. Drag to pan, scroll or pinch to zoom, and tap any object for plain-English directions (e.g., *"Face SW (224°), look 38° above the horizon"*). |
| **Phone Compass & Gyro Pointing** | Tap the **Compass** icon on mobile (over HTTPS) to turn your phone into a live sky window adjusted for True North, with a target-finder arrow, free-roll/horizon-level toggle, fine-tune heading drag, and a figure-8 calibration guide. |
| **±48-Hour Time Travel** | Scrub backward or forward up to 48 hours in 5-minute steps, pause time, or speed playback up to `3600x` to preview upcoming skies. |
| **Live ISS Tracking Map** | Open **ISS Track** to watch the International Space Station move along its recent orbital path over a dark world map, view altitude/velocity and visibility footprint, and jump straight to its spot in the 3D sky. |
| **Asteroid (NEO) Radar** | Open **NEO Radar** to browse NASA's upcoming Near-Earth Object close approaches with size estimates, speed, Lunar Distances (`LD`), search, and a **Potentially Hazardous** filter. |
| **Earth Natural Events** | Open **EONET Events** to monitor active wildfires, volcanoes, storms, and sea-ice events from NASA's Earth Observatory, filterable by category and keyword. |
| **Stargazing Comforts** | Includes a red **Night Mode** filter to protect dark-adapted eyes, toggleable sky grids/atmosphere/horizon ridge, instant search (`M31`, `NGC 224`, `Ceres`, `Halley`, `ISS`), GPS auto-location with 8 city presets, and fullscreen mode. |

---

## Part 2: For Developers & Evaluators

### System Architecture & Data Flow

```text
 External Public Feeds                    Backend (Railway)                     Database (MongoDB Atlas)
 ┌─────────────────────┐                  ┌──────────────────────────────┐      ┌──────────────────────────┐
 │ WhereTheISS.at API  │──(25s cron)─────▶│ node-cron Ingestion Workers  │─────▶│ iss_positions            │
 │ NASA NeoWs Feed     │──(6h cron)──────▶│  • issPoller.js              │      │  (Time-Series + 24h TTL) │
 │ NASA EONET v3 API   │──(6h cron)──────▶│  • neowsIngestor.js          │─────▶│ near_earth_objects       │
 └─────────────────────┘                  │  • eonetIngestor.js          │─────▶│ natural_events           │
                                          │  • NASA 429 cooldown tracker │─────▶│ ingestion_meta           │
                                          └──────────────┬───────────────┘      └──────────────────────────┘
                                                         │
                                          ┌──────────────▼───────────────┐
                                          │ Express + Apollo GraphQL API │
                                          │  • /graphql  • /health       │
                                          │  • AST field projection      │
                                          │  • CORS origin allowlist     │
                                          └──────────────┬───────────────┘
                                                         │ HTTPS / GraphQL
                                          ┌──────────────▼─────────────────────────────────────┐
                                          │ Frontend (Vercel) — React + Vite + Apollo Client   │
                                          │  • Drawers: ISS Leaflet Map, NEO Radar, EONET Feed │
                                          │  • 3D Sky: Three.js WebGL + custom GLSL shaders    │
                                          │  • Ephemeris: astronomy-engine + Keplerian solver  │
                                          │  • Catalogs: 28,597 Stellarium objects (local chunk)│
                                          │  • Mobile Sensors: 3-tier Gyro/Compass + WMM2025   │
                                          └────────────────────────────────────────────────────┘
```

**Why split server-side vs. client-side?**
- **Server-side caching (external feeds):** Polling `wheretheiss.at`, NASA NeoWs, and NASA EONET via `node-cron` into MongoDB keeps NASA API keys off the client, shields users from upstream rate limits (`HTTP 429` cooldowns are persisted in `ingestion_meta`), and builds a rolling 24-hour ISS trajectory without hammering public APIs on every browser load.
- **Client-side ephemeris (sky dome):** Computing star, planet, DSO, minor-body, and topocentric ISS horizontal (`Az`/`Alt`) coordinates directly in the browser gives zero-latency 60 fps rendering, smooth `±48h` scrubbing, and instant sensor tracking without round-tripping to a server.

### Tech Stack

| Layer | Technology (Installed Version) | Purpose |
| --- | --- | --- |
| **Frontend UI** | `react` `18.3.1`, `react-dom` `18.3.1`, `vite` `6.4.6`, `lucide-react` `0.475.0` | Component UI, bundling, manual chunking, icons |
| **3D Sky & Maps** | `three` `0.173.0`, `leaflet` `1.9.4`, `react-leaflet` `4.2.1` | WebGL sky dome, GLSL shaders, dark ISS ground-track map |
| **Astronomy & Sensors** | `astronomy-engine` `2.1.19`, `magvar` `2.2.0` | Ephemeris, Pluto, Galilean moons, WMM2025 magnetic declination |
| **GraphQL Client** | `@apollo/client` `3.14.1`, `graphql` `16.15.0` | Cached polling (`GET_ISS_TRACK`, `GET_NEAR_EARTH_OBJECTS`, `GET_NATURAL_EVENTS`) |
| **Backend API** | `express` `4.22.3`, `@apollo/server` `4.13.0`, `graphql` `16.15.0`, `cors` `2.8.6`, `dotenv` `16.6.1` | `/graphql` API, `/health` endpoint, CORS allowlist, env config |
| **Scheduling & DB** | `node-cron` `3.0.3`, `mongoose` `8.24.15` | Background ingestion & MongoDB ODM (native Time-Series + TTL) |
| **Local HTTPS Dev** | `@vitejs/plugin-basic-ssl` `1.2.0` | Self-signed HTTPS for LAN mobile sensor testing |
| **Hosting** | Vercel (`client/`), Railway (`server/`), MongoDB Atlas | Production frontend, Node/GraphQL backend, cloud database |

### Technical Highlights

#### 3D Sky & Stellarium Catalogs (**28,597 total objects**)
Imported via [importStellariumCatalogs.mjs](client/scripts/importStellariumCatalogs.mjs) from official open-source `Stellarium/stellarium` catalogs and isolated into a cacheable Vite `catalogs` chunk (~`462 kB` gzipped):
- **Stars (`26,476`):** Decoded directly from Stellarium Hipparcos/Gaia DR3 binary `Star1` catalogs (`stars_0_0v0_21.cat` + `stars_1_0v0_16.cat`, `mag ≤ 7.5`), enriched with `702` proper names (`skycultures/modern/index.json`) and `3,697` Bayer/Flamsteed designations (`name.fab`). Rendered via custom Airy-like GLSL shader with B-V blackbody coloring and FOV-driven `uLimitMag` reveal as you zoom in.
- **Deep Sky Objects (`1,561`):** Parsed from `nebulae/default/catalog.txt` (v3.23) + `names.dat` — includes all **110 Messier** objects, all **110 Caldwell** objects, **723 named DSOs**, and bright NGC/IC/Collinder/Melotte/Barnard/Sharpless objects (`mag ≤ 10.5`). Rendered in one WebGL draw call with procedural type-shaped markers (galaxy ellipses, cluster rings, planetary nebula rings, diffuse nebula diamonds).
- **Solar System & Minor Bodies (`471`):**
  - `10` major/dwarf bodies: Sun, Moon (procedural mare/crater texture + solar phase + earthshine), Mercury, Venus, Mars, Jupiter, Saturn (rings), Uranus, Neptune, and **Pluto**
  - `4` Galilean moons of Jupiter: Io, Europa, Ganymede, Callisto (visible when zoomed `< 25°` FOV)
  - `457` elliptical minor bodies parsed from `data/ssystem_minor.ini`: `6` dwarf planets/plutinos (incl. Eris, Makemake, Haumea), `9` TNOs (incl. Sedna, Gonggong, Quaoar), `344` asteroids (incl. Ceres, Vesta, Pallas, Juno), and `98` periodic comets (incl. 1P/Halley)
- **Constellations (`89` entries):** All 88 IAU constellations, with Serpens split into distinct `SerCap` (`Serpens Caput`) and `SerCau` (`Serpens Cauda`) entries.
- **Performance & UX Details:** Imperative 2D projected DOM label pool, zero-allocation pre-allocated `THREE.Vector3` tap picking across all 28k+ objects, day/twilight/night atmosphere shader with daylight star dimming, local-date rise/set cache keys, and antimeridian-split ISS map polylines with pan-friendly one-shot recentering (**Center on ISS** button).

#### Astronomy & Mobile Sensors
- **Hybrid Ephemeris (`client/src/utils/astronomy.js`):** Uses `astronomy-engine` for Sun, Moon, planets, Pluto, Jupiter's Galilean moons, `EQJ → HOR` frame rotation, and rise/set times; uses a pure-JS Newton-Raphson **Keplerian orbital solver** (`computeKeplerHelioEquatorial` / `computeAllMinorBodies`) supporting both asteroid elements and comet perihelion parameterization (`q`, `T0`), plus WGS-84 ECEF→ENU topocentric projection for the live ISS.
- **3-Tier Mobile Orientation Pipeline (`client/src/hooks/useGyroCompass.js`, `client/src/utils/gyroOrientation.js`):**
  1. `AbsoluteOrientationSensor` (`referenceFrame: 'device'`, 60 Hz quaternion — avoids Euler gimbal lock at Zenith on Android Chromium)
  2. `deviceorientationabsolute` (Android Firefox / older Chromium fallback)
  3. `deviceorientation` (`webkitCompassHeading` with iOS 13+ `requestPermission()` inside the user gesture, ignoring compass flips past `beta > 85°` and landscape; or relative-gyro fallback with drag alignment)
- **WMM2025 Declination & Stabilization:** Computes local geomagnetic declination via `magvar` (`2.2.0`, WMM2025–2030) to rotate Magnetic North to True North; applies instant snap on first sample, FOV-scaled frame-rate-independent exponential quaternion SLERP, 4-orientation (`0°/90°/180°/270°`) screen compensation, gravity-aligned counter-rotated labels (attenuated from `66°` to `82°` altitude), optional **Horizon Level** roll lock, one-finger horizontal heading offset drag, Screen Wake Lock, jump-based interference detection, target-finder arrow overlay, and an animated figure-8 calibration modal (`SensorHud.jsx`).

#### Backend & GraphQL
- **Native MongoDB Time-Series (`server/src/models/IssPosition.js`):** Ensures `iss_positions` is created as a true `timeseries` collection (`timeField: 'timestamp'`, `metaField: 'meta'`, `granularity: 'seconds'`) with `expireAfterSeconds` TTL synced via `collMod` and compound index `{ 'meta.satelliteId': 1, timestamp: -1 }`.
- **Resilient Ingestion:** `isPolling`/`isIngesting` concurrency locks, duplicate ISS epoch guard, `fetchJsonWithRetry()` timeout/retry wrapper, `RateLimitError` cooldown persisted in `ingestion_meta` for NASA HTTP `429` responses, and NeoWs missing-field null safety.
- **Query & Runtime Hardening:** GraphQL AST field projection (`collectRequestedFields()`), regex escaping, clamped `limit`/`minutes` bounds, explicit `CORS_ORIGINS` allowlist (allowing no-`Origin` health checks), safe startup logging (MongoDB host only, never credentials), and guarded single-run `SIGINT`/`SIGTERM` graceful shutdown.

### Project Directory Structure

```text
ZENITH/
├── package.json                         # Root helper scripts
├── server/
│   ├── package.json
│   ├── .env.example                     # Sample backend env keys (DEMO_KEY placeholder)
│   ├── scripts/
│   │   └── verifyBackend.js             # MongoDB Time-Series, ingestion & GraphQL check
│   └── src/
│       ├── index.js                     # Express, Apollo, CORS allowlist, SIGINT/SIGTERM
│       ├── config/env.js                # dotenv loader & typed config defaults
│       ├── graphql/
│       │   ├── typeDefs.js              # GraphQL SDL schema
│       │   └── resolvers.js             # Field-projected MongoDB resolvers
│       ├── models/
│       │   ├── IssPosition.js           # Native Time-Series + TTL collection
│       │   ├── NearEarthObject.js       # Cached NASA NeoWs approaches
│       │   ├── NaturalEvent.js          # Active NASA EONET events
│       │   └── IngestionMeta.js         # Sync status, rate limits & cooldowns
│       └── services/ingestion/
│           ├── scheduler.js             # node-cron bootstrap & 6h staleness check
│           ├── issPoller.js             # wheretheiss.at poller
│           ├── neowsIngestor.js         # NASA NeoWs 3-day feed upserter
│           ├── eonetIngestor.js         # NASA EONET v3 open events upserter
│           └── utils.js                 # Retry/timeout fetch, RateLimitError, meta helpers
└── client/
    ├── package.json
    ├── index.html
    ├── vite.config.js                   # /graphql proxy, basicSsl HTTPS mode, manualChunks
    ├── scripts/
    │   ├── importStellariumCatalogs.mjs # Builds stars.json, dsos.json, minorBodies.json
    │   └── verifyMathAndGyro.mjs        # Ephemeris, catalogs, Kepler, WMM2025 & gyro tests
    └── src/
        ├── main.jsx                     # ApolloProvider entry
        ├── App.jsx                      # State orchestration, sim clock, HUD shell
        ├── apollo/
        │   ├── client.js                # Apollo HttpLink (VITE_GRAPHQL_URL || '/graphql')
        │   └── queries.js               # GET_ISS_TRACK, GET_NEAR_EARTH_OBJECTS, GET_NATURAL_EVENTS, GET_SYSTEM_STATUS
        ├── components/
        │   ├── SkyDomeCanvas.jsx        # Three.js sky dome, layers, picking, DOM labels
        │   ├── SearchBar.jsx            # Normalized search across 28k+ objects
        │   ├── ObjectInfoCard.jsx       # Direction text, Alt/Az, RA/Dec, DSO/orbit details
        │   ├── BottomToolbar.jsx        # Layer toggles, Night Mode, Compass, Fullscreen
        │   ├── TimeScrubber.jsx         # ±48h slider, Play/Pause, speed presets
        │   ├── LocationModal.jsx        # GPS detect, 8 city presets, manual lat/lon
        │   ├── SensorHud.jsx            # Crosshair, sensor bar, figure-8 calibration modal
        │   ├── TargetFinderOverlay.jsx  # Off-screen directional ring in sensor mode
        │   └── drawers/
        │       ├── ModuleDrawer.jsx     # Slide-over drawer container
        │       ├── IssTrackDrawer.jsx   # Leaflet track map, footprint & Center on ISS
        │       ├── NeoRadarDrawer.jsx   # NEO table, hazard badge/filter, JPL links
        │       └── EonetEventsDrawer.jsx# Active EONET cards & category filters
        ├── data/
        │   ├── stars.json               # 26,476 Stellarium Hipparcos/Gaia DR3 stars
        │   ├── dsos.json                # 1,561 Stellarium DSOs (M/C/NGC/IC/etc.)
        │   ├── minorBodies.json         # 457 Stellarium dwarf planets, TNOs, asteroids, comets
        │   └── constellations.json      # 89 entries (88 IAU constellations; SerCap/SerCau)
        ├── hooks/
        │   └── useGyroCompass.js        # 3-tier sensors, Wake Lock, yaw offset, roll lock
        ├── styles/index.css             # Glass HUD, night mode, mobile safe-area layout
        ├── three/skyShaders.js          # Atmosphere, starfield, DSO & Moon GLSL shaders
        └── utils/
            ├── astronomy.js             # astronomy-engine wrapper, Kepler solver, ISS ENU
            ├── catalogs.js              # Compact tuple decoders & DSO color mapping
            ├── gyroOrientation.js       # Quaternions, declination, adaptive SLERP, roll math
            └── magneticDeclination.js   # WMM2025 wrapper around magvar
```

### GraphQL API Reference

Endpoint: `POST /graphql` (health check: `GET /health`).

| Query | Arguments (Defaults / Bounds) | Returns | Client Usage |
| --- | --- | --- | --- |
| `issTrack` | `limit: Int = 200` (`1..600`), `minutes: Int = 95` (`1..1440`) | `[IssPoint!]!` | Polled every `20s` in `App.jsx` (`limit: 220, minutes: 95`) |
| `nearEarthObjects` | `hazardousOnly: Boolean = false`, `search: String`, `limit: Int = 100` (`1..500`) | `[NearEarthObject!]!` | Polled every `300s` in `NeoRadarDrawer.jsx` (`limit: 150`) |
| `naturalEvents` | `category: String`, `search: String`, `limit: Int = 100` (`1..300`) | `[NaturalEvent!]!` | Polled every `300s` in `EonetEventsDrawer.jsx` (`limit: 120`) |
| `systemStatus` | *(none)* | `SystemStatus!` | Defined in `queries.js` (`GET_SYSTEM_STATUS`); available for monitoring/diagnostics |

```graphql
query ZenithSnapshot {
  issTrack(limit: 5, minutes: 95) {
    timestamp
    latitude
    longitude
    altitudeKm
    velocityKmh
    visibility
  }
  nearEarthObjects(hazardousOnly: true, limit: 5) {
    neoId
    name
    closeApproachDate
    missDistanceLunar
    estimatedDiameterMaxM
  }
  naturalEvents(category: "wildfires", limit: 5) {
    eventId
    title
    latitude
    longitude
    latestDate
  }
  systemStatus {
    issTtlSeconds
    counts { issPoints nearEarthObjects naturalEvents }
    sources { source status lastRecordCount rateLimitRemaining }
  }
}
```

### Local Setup & Environment Variables

#### Server Environment Variables (`server/.env`)

| Variable | Default (`server/src/config/env.js`) | Description |
| --- | --- | --- |
| `PORT` | `4000` | HTTP port for Express + Apollo Server |
| `MONGODB_URI` | `mongodb://127.0.0.1:27017/zenith` | Local MongoDB or MongoDB Atlas connection string |
| `NASA_API_KEY` | `DEMO_KEY` | Free key from https://api.nasa.gov/ (avoids `DEMO_KEY` rate limits) |
| `ISS_TTL_SECONDS` | `86400` | Auto-expiry TTL for `iss_positions` Time-Series documents (min `60`) |
| `ISS_POLL_CRON` | `*/25 * * * * *` | `node-cron` schedule for `wheretheiss.at` polling |
| `NASA_REFRESH_CRON` | `0 */6 * * *` | `node-cron` schedule for NASA NeoWs and EONET refreshes |
| `CORS_ORIGINS` | Built-in allowlist *(Vercel aliases + `localhost:5173` / `127.0.0.1:5173`)* | Optional comma-separated list of allowed browser origins |

#### Client Environment Variables (optional, Vite build/runtime)

| Variable | Default | Description |
| --- | --- | --- |
| `VITE_GRAPHQL_URL` | `/graphql` | Override GraphQL endpoint URL (in dev/preview, `/graphql` proxies to `http://127.0.0.1:4000`) |
| `VITE_HTTPS` | `false` | Set `'true'` (or use `dev:https`) to enable `@vitejs/plugin-basic-ssl` |

#### Running Locally

```bash
# 1. Install dependencies
npm --prefix server install
npm --prefix client install

# 2. Configure backend env
cp server/.env.example server/.env
# Optionally set your own NASA_API_KEY and MONGODB_URI

# 3. Start backend (requires running MongoDB)
npm --prefix server start          # or: npm run dev:server

# 4. Start frontend
npm --prefix client run dev        # Desktop HTTP: http://localhost:5173
npm --prefix client run dev:https  # Mobile HTTPS (required for gyro/compass): https://<LAN-IP>:5173

# 5. Build & verify
npm --prefix server run verify     # Checks MongoDB Time-Series/TTL, ingestion & GraphQL
node client/scripts/verifyMathAndGyro.mjs
npm --prefix client run build
```

> **Note on mobile testing:** Modern mobile browsers block `AbsoluteOrientationSensor` and `DeviceOrientationEvent` on plain HTTP. Use `npm --prefix client run dev:https` locally on the same Wi-Fi network (accept the self-signed dev certificate warning) or open the live Vercel HTTPS URL.

> **Note on Railway hosting:** `zenith-server` does not require an artificial keep-alive pinger; its 25-second `node-cron` ISS poller continuously generates outbound traffic to `wheretheiss.at` and MongoDB.

### Future Roadmap & Credits

#### Future Roadmap *(Not Yet Implemented)*
- **Satellite Pass Predictions:** TLE/SGP4 propagation to predict upcoming visible ISS/satellite overhead passes and scrub ISS positions across `±48h`.
- **Event & Approach Alerts:** Configurable notifications for bright ISS passes, close NEO approaches, or nearby EONET events.
- **Dark-Sky / Light-Pollution Finder:** Bortle-scale overlay and nearest low-light-pollution site suggestions.
- **Optional AR Camera Overlay:** Live `getUserMedia` rear-camera passthrough behind the WebGL sky dome.
- **Geocoding & Observer Timezone:** City-name geocoding search (replacing the 8 static presets) and clock display converted to the observer's local timezone.
- **In-App System Status Drawer:** UI view consuming the existing `GET_SYSTEM_STATUS` GraphQL query.

#### Data & Library Attributions
- **NASA NeoWs** (Near-Earth Object Web Service) — asteroid close-approach telemetry
- **NASA EONET v3** (Earth Observatory Natural Event Tracker) — active Earth natural events
- **WhereTheISS.at API** — real-time ISS orbital telemetry
- **Stellarium** (`Stellarium/stellarium`, GPL) — Hipparcos/Gaia DR3 star catalogs, DSO catalog v3.23 & names, minor-body orbital elements, and modern skyculture star names
- **OpenStreetMap** — map tiles rendered inside the dark Leaflet ISS ground-track drawer
- **NOAA / NCEI World Magnetic Model (WMM2025)** via `magvar` — True North declination correction
- **`astronomy-engine`** by Don Cross — solar system, moon, and horizontal coordinate ephemeris
