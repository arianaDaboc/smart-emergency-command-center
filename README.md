# Smart Emergency Command Center

A web application that coordinates a medical emergency from the moment a patient presses SOS until the diagnosis is saved in the patient's medical history. Patients, dispatchers, ambulance crews, doctors and administrators work in the same system and see the same data in real time.

## Demo video

https://github.com/user-attachments/assets/798d4a74-7419-4313-81c2-534010da48a8

A 4-minute walk-through: every role, the whole emergency from SOS to the hospital, and Disaster Mode. The video plays directly on this page; it is also in [`docs/demo/SECC_Demo.mp4`](docs/demo/SECC_Demo.mp4).

## Contents

- [Demo video](#demo-video)
- [The problem](#the-problem)
- [How it works](#how-it-works)
- [Roles](#roles)
- [Main features](#main-features)
- [Business rules](#business-rules)
- [Architecture](#architecture)
- [Technologies](#technologies)
- [Project structure](#project-structure)
- [REST API](#rest-api)
- [Running locally](#running-locally)
- [High availability with Docker](#high-availability-with-docker)
- [Configuration](#configuration)
- [Testing](#testing)
- [Documentation](#documentation)

## The problem

In a medical emergency every minute counts, but the information is usually spread between several people:

- the dispatcher does not always know which ambulance is free and closest;
- several emergencies arrive at the same time and must be handled in the right order;
- the crew arrives without knowing the patient's allergies or medication;
- the hospital learns about the patient only when the ambulance is at the door.

SECC puts all the participants in one system. The patient's location, the priority of every case, the position of every ambulance, the Medical Card and the measurements made on the way are visible, in real time, to everyone who needs them.

## How it works

| Step | Who | What happens | What the others see |
|---|---|---|---|
| 1 | Patient | Presses **SOS**. The browser sends the GPS location. | The incident appears on the dispatcher's dashboard with a priority score. The nearest free ambulance is assigned automatically and its crew gets **NEW EMERGENCY**. |
| 2 | Dispatcher | For phone calls: logs the call, creates the incident and accepts the **Smart Dispatch** recommendation (nearest ambulances, fire and police units). | The crews are notified instantly; a radio channel opens for the incident. |
| 3 | Ambulance crew | Reads the patient's **Medical Card** (allergies in red), goes *En route → On scene*, records vital signs, starts the transport to a hospital. | The patient follows every step. The doctor sees the patient in *Incoming patients* with the arrival time. |
| 4 | Ambulance crew | Arrives at the hospital and hands the patient over with a note. | The transport record is locked and the ambulance is available again. |
| 5 | Doctor | Checks the card and the vital signs, saves diagnosis and treatment (with an allergy check) and finalizes the case. | The case is added to the patient's Medical History; the incident becomes *Ready to close*. |
| 6 | Dispatcher | Closes the incident. | All the resources are released. |

Every page that shows live data updates by itself within about a second, so nobody has to reload.

## Roles

Each role has its own pages and its own API path. A user only sees the data needed for their job.

### Patient
- **SOS button** with automatic GPS location and an optional type and note.
- **Live emergency status**: progress bar *Assigned → En route → On scene → Transporting → At hospital → Handed over*, ambulance code and distance, destination hospital.
- **Cancel** a request sent by mistake, until the crew arrives.
- **Medical Card** (blood type, allergies, chronic conditions, medication) and **Medical History**, read-only.
- Up to **5 emergency contacts**.

### Dispatcher
- **Dashboard** with counters, incidents ordered by priority and a **live map** (incidents coloured by priority, free and busy units, hospitals).
- **Smart Dispatch**: recommends the right number and type of units and the nearest free ones; one click assigns them, or the dispatcher chooses manually.
- **Phone call log**: every call is recorded; a call can become an incident with one click.
- **Radio channel** with the crews of each incident, with quick replies.
- **Resources**: ambulances, fire teams, fire trucks and police units, their status and current incident.
- Edits and **closes** incidents.

### Ambulance crew
- Gets the assigned emergency **instantly**, with the patient's Medical Card (allergies highlighted).
- Updates the transport status **one step at a time**; the server rejects invalid jumps.
- **Emergency Transport Record**: pulse, SpO2, blood pressure, temperature, oxygen, IV, medication, interventions; abnormal values in red, impossible values rejected.
- **Map that works offline**: tiles are saved in the browser, and *Save area offline* stores an area before leaving mobile coverage.
- Radio channel with the dispatcher and **hand-over** to the hospital.

### Doctor
- **Incoming patients** of their hospital, with the ambulance, estimated arrival time and last condition.
- One page with the Medical Card, history, transport timeline, hand-over note and vital signs.
- **Diagnosis and treatment**, with a warning when the prescribed medication matches an allergy.
- **Finalizes** the case: a new Medical History entry, optional Medical Card update.

### Administrator
- **User accounts**: create, edit, disable (a disabled user is logged out at the next request); crews are linked to ambulances, doctors to hospitals.
- **System status**: uptime, database response time, incidents and units by status.
- **Audit log** of every login and request, with filters and **CSV export**.
- **Disaster Mode** for major events (see below).

## Main features

- **Real-time updates**: after every change the server sends an event over a WebSocket (`/ws`) and the open pages reload their data. The events go through the database, so this also works with several backend servers. If the connection drops, pages refresh every 5 seconds until it is back (the *Live* label in the top bar shows the state).
- **Smart Dispatch and priority score**: every incident gets a priority from 0 to 100; the system recommends the closest suitable units and locks them in the database when they are assigned.
- **Medical safety**: allergies are shown in red to the crew and to the doctor, and the doctor is warned before prescribing a medication the patient is allergic to.
- **Disaster Mode**: the administrator declares a major event (earthquake, flood) with a scenario. Every user sees a red banner on every page, and Smart Dispatch recommends up to 6 ambulances per incident instead of 3. Activation and deactivation are written in the audit log.
- **Offline map**: OpenStreetMap tiles are cached in the browser; without internet the saved map is shown, and positions are still drawn on areas that were never saved.
- **Security**: BCrypt password hashes, JWT tokens valid 8 hours, every `/api/<role>` path reserved to one role, the user id always taken from the token.
- **Traceability**: every status change has a time stamp; every login and request is in the audit log.
- **High availability**: two backend servers behind an nginx load balancer with health checks.
- **Responsive**: works on computers, tablets (crew) and phones (patients).

## Business rules

| Rule | Definition |
|---|---|
| Priority score (0-100) | Severity (Low 15, Medium 30, High 45, Critical 60) + 2 points per affected person (max 20) + type (Fire / Building collapse 10, Traffic accident / Flood 8, Medical 6, Other 4) + 1 point per minute without resources (max 10). Example: critical fire, 12 people, 4 min = 94. |
| Nearest unit | Straight-line distance with the Haversine formula. An SOS request gets the nearest available ambulance automatically. |
| Recommended units | Ambulances = affected people / 4, rounded up (1-3, or 1-6 in Disaster Mode). Fire: +1 fire team, +1 fire truck. Traffic accident: +1 police unit. Building collapse: +1 fire team, +1 police unit. Flood: +1 fire team. |
| Concurrency | Selected units are locked in the database; a unit taken meanwhile by another dispatcher is rejected (HTTP 409). |
| Vital signs | Accepted: pulse 20-250, SpO2 50-100, systolic 50-260, diastolic 30-160, temperature 30-45. Shown in red: pulse < 50 or > 120, SpO2 < 92, systolic < 90 or > 180, temperature > 38.5. |
| Transport | Only valid transitions: Assigned → En route → On scene → Transporting → At hospital → Handed over (or *No transport needed* on scene). |

## Architecture

```
 Browser (React SPA)  ──REST + JWT──►  nginx  ──►  backend1 (Spring Boot) ─┐
   pages per role     ◄──WebSocket──  (load       backend2 (Spring Boot) ─┼──►  SQL Server
   offline map tiles                  balancer)                           ┘     (16 tables)
```

- **Presentation tier**: React pages for each role, a REST client that adds the JWT token, a WebSocket client for live events, and a Leaflet map. No business rules.
- **Application tier**: security filters (JWT authentication, role rules, audit) → REST controllers (one per role) → services (Smart Dispatch and priority, transport, medical case, radio, phone calls, administration, Disaster Mode) → JPA repositories. The live event component pushes every change to the open pages.
- **Data tier**: SQL Server with 16 tables. The schema is versioned with Flyway and created automatically at the first start.

**Processing a request**: the browser sends `Authorization: Bearer <JWT>` → the JWT filter loads the user and rejects disabled accounts → the security rules check the role for the path → the controller validates the data → the service applies the business rules in a transaction → JSON is returned (errors as 400 / 403 / 404 / 409) → the audit filter writes the request in the log → after a successful change an event is stored and every server pushes it to its WebSocket clients.

## Technologies

| Layer | Technology | Used for |
|---|---|---|
| Frontend | React 18 + TypeScript 5 | Single page application, typed access to the API |
| Frontend | Vite 5, React Router 6 | Development server and build, navigation and route protection by role |
| Frontend | Leaflet + OpenStreetMap | Map with incidents, resources and hospitals; offline tile cache |
| Backend | Java 17, Spring Boot 3.3 | REST API, dependency injection, transactions, validation |
| Backend | Spring Security, JJWT, BCrypt | Login, JWT tokens, role-based access, password hashing |
| Backend | Spring Data JPA / Hibernate, Flyway | Object-relational mapping, versioned database schema |
| Real time | Spring WebSocket | Live change events, reconnection to any healthy server |
| Database | Microsoft SQL Server 2022 | Persistent storage (administered with SSMS) |
| Deployment | Docker Compose, nginx | Two backend servers behind a load balancer with health checks |
| Tools | Maven, npm, Git | Build and dependencies |

## Project structure

```
backend/                      Spring Boot application
  src/main/java/com/smartemergency/
    config/                   security (JWT filter, roles), audit filter, demo data
    domain/                   JPA entities and enums (Incident, Resource, Assignment, MedicalCard, ...)
    repo/                     Spring Data repositories
    service/                  business logic (DispatchService, PriorityCalculator, DisasterService, ...)
    web/                      REST controllers, DTOs, error handling
    live/                     real-time events over WebSocket
  src/main/resources/
    db/migration/             Flyway migrations (V1 schema, V2 real time / radio / calls, V3 Disaster Mode)
  sql/create_database.sql     creates the database and its login
frontend/                     React + TypeScript client
  src/pages/                  one folder per role: patient, dispatcher, crew, doctor, admin
  src/components/             map, radio panel, vital signs table, shared UI
deploy/nginx.conf             load balancer configuration
docker-compose.yml            SQL Server + 2 backends + nginx
scripts/e2e-test.sh           end-to-end test of the main scenario
docs/                         documentation, UML diagrams, screenshots, demo video
start.bat                     starts backend and frontend on Windows
```

## REST API

All paths start with `/api`. Every request except login and the health check needs a JWT token.

| Path | Role | Main endpoints |
|---|---|---|
| `/auth` | everyone | `POST /login`, `GET /me` |
| `/common` | any logged-in user | `GET /hospitals`, `GET /disaster` |
| `/patient` | Patient | SOS (`POST /emergencies`), current and past emergencies, cancel, Medical Card, contacts |
| `/dispatcher` | Dispatcher | incidents (list, create, edit, assign, close), resources, patients search, radio channel, phone calls |
| `/crew` | Ambulance crew | assignment, transport status, no transport, vital signs, hand-over, radio channel |
| `/doctor` | Doctor | incoming patients, patient details, medical case, finalize |
| `/admin` | Administrator | users, ambulances, system status, audit log and CSV export, Disaster Mode activate / deactivate |
| `/health` | no login | health check used by the load balancer |

## Running locally

Requirements: JDK 17+, Maven, Node.js 18+, Microsoft SQL Server (and SQL Server Management Studio).

1. In SSMS, run `backend/sql/create_database.sql`. It creates the `secc` database and its login. Enable SQL Server authentication and TCP/IP on port 1433 (SQL Server Configuration Manager), then restart SQL Server.
2. Double-click `start.bat`, or start each part manually:

```bash
cd backend && mvn spring-boot:run            # http://localhost:8080
cd frontend && npm install && npm run dev    # http://localhost:5173
```

The tables and the demo data are created automatically on the first start.

**Demo accounts** (password `password123`):

| Username | Role | Notes |
|---|---|---|
| `patient1` | Patient | Ion Popescu, allergic to penicillin |
| `dispatcher` | Dispatcher | Andrei Pop |
| `crew1` | Ambulance crew | AMB-01 (also `crew2`-`crew4` for AMB-02 to AMB-04) |
| `doctor1` | Doctor | County Emergency Hospital Cluj |
| `admin` | Administrator | |

## High availability with Docker

```bash
docker compose up --build          # SQL Server + 2 backend servers + nginx, open http://localhost:8081
docker compose stop backend1       # the application keeps working on backend2
docker compose start backend1
```

Hover over the *Live* label in the top bar to see which server the page is connected to. When a server stops, the page reconnects to the other one within a few seconds.

## Configuration

The backend reads these environment variables (defaults are for local development):

| Variable | Meaning |
|---|---|
| `DB_URL`, `DB_USER`, `DB_PASSWORD` | SQL Server connection |
| `JWT_SECRET` | key used to sign the tokens (at least 32 characters; change it in production) |
| `SECC_ALLOWED_ORIGINS` | browser addresses allowed to call the API and open the WebSocket |
| `SECC_SEED_DEMO_DATA` | `true` to insert the demo data into an empty database |

The browser gives the GPS location only on `localhost` or over HTTPS, so a real deployment must use HTTPS.

## Testing

`scripts/e2e-test.sh` runs the whole scenario against a running backend on a freshly seeded database: login and role checks, SOS and automatic assignment, the crew's transport and vital signs, the doctor's case, closing, Smart Dispatch, radio and phone calls, administration and Disaster Mode. It needs `curl` and `jq`.

```bash
bash scripts/e2e-test.sh       # ends with "PASSED: n  FAILED: 0"
```

## Documentation

- [`docs/SECC_Documentation.docx`](docs/SECC_Documentation.docx): project documentation (14 pages): the problem, the roles, explained screenshots, use cases, architecture, design, the database and the business rules.
- [`docs/diagrams`](docs/diagrams): UML diagrams (use case, flow chart, class, object, sequence, activity, state, package, communication, component, deployment, relational), with their Mermaid sources.
- [`docs/demo/SECC_Demo.mp4`](docs/demo/SECC_Demo.mp4): demo video of the application.
- [`docs/screenshots`](docs/screenshots): screenshots of every role.
