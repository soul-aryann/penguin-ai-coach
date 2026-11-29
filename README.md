# Penguin — AI English Speaking Coach

Penguin is a voice-first English practice app. Learners record a response, receive a transcript and coaching notes, and keep their practice in private conversations.

## What it does

- Records speech in the browser with the MediaRecorder and Web Audio APIs.
- Sends audio to a Spring Boot API, which requests analysis from Google Gemini.
- Returns the transcript, grammar corrections, vocabulary suggestions, pronunciation feedback, and an assistant reply.
- Saves conversations and feedback in PostgreSQL, scoped to the signed-in user.
- Authenticates with an `HttpOnly`, `Secure`, `SameSite=Strict` cookie and CSRF protection.

Audio is processed in memory by the backend; uploaded recordings are not stored in the database. Audio uploads are limited to 10 MB.

## Architecture

```mermaid
flowchart LR
    Browser[Next.js browser app<br/>MediaRecorder + Web Audio]
    API[Spring Boot API<br/>Authentication + conversation ownership]
    DB[(PostgreSQL)]
    Gemini[Google Gemini API]

    Browser -->|Cookie-authenticated REST + audio| API
    API -->|Users, conversations, messages, feedback| DB
    API -->|Audio for analysis| Gemini
    Gemini -->|Transcript + coaching response| API
    API -->|Conversation history| Browser
```

## Technology

| Area | Stack |
| --- | --- |
| Frontend | Next.js 16, React 19, TypeScript, Tailwind CSS 4 |
| Backend | Java 21, Spring Boot 3.4, Spring Security, Spring Data JPA |
| Database | PostgreSQL 16, Hibernate |
| AI | Google Gemini API |
| Frontend package manager | npm (`frontend-web/package-lock.json`) |
| Frontend tests | Vitest, Testing Library |
| Backend tests | JUnit, Spring Boot Test, Mockito |

## Repository layout

```text
backend-api/   Spring Boot API, PostgreSQL schema, and Docker Compose setup
frontend-web/  Next.js application, tests, and browser audio recording
PRD_EnglishCoach.md  Product and technical planning notes
```

## Run locally

### Prerequisites

- Node.js 20.9 or newer and npm
- Java 21 and Maven 3.9 or newer
- Docker with the Compose plugin, or a local PostgreSQL 16 instance
- A Google Gemini API key

### 1. Configure and start the backend

From the repository root, enter the backend directory and create a private, untracked `.env` file. Keeping the generated database password here lets Docker and the backend reuse the same credentials across restarts.

```sh
cd backend-api
umask 077
cat > .env <<EOF
DB_NAME=english_coach
DB_USER=penguin_local
DB_PASSWORD=$(openssl rand -hex 32)
DB_URL=jdbc:postgresql://localhost:5432/english_coach
JWT_SECRET=$(openssl rand -base64 48)
GEMINI_API_KEY=replace-with-your-Gemini-API-key
CORS_ALLOWED_ORIGINS=http://localhost:3000
EOF
```

Replace the `GEMINI_API_KEY` placeholder in `.env` with your key. Then load the values into the backend shell, start PostgreSQL, and run Spring Boot:

```sh
set -a
. ./.env
set +a
docker compose up -d
docker compose exec postgres pg_isready -U "$DB_USER" -d "$DB_NAME"
mvn spring-boot:run
```

Leave this terminal running. The API listens on `http://localhost:8080`; the schema is initialized from `backend-api/src/main/resources/schema.sql` at startup. The Compose database publishes port 5432 only on loopback.

If PostgreSQL is installed outside Docker, create the database and role yourself, set `DB_URL`, `DB_USER`, and `DB_PASSWORD` to match, and omit the `docker compose` commands.

### 2. Start the frontend

In a second terminal, from the repository root:

```sh
cd frontend-web
npm ci
export NEXT_PUBLIC_API_BASE_URL="http://localhost:8080/api"
npm run dev
```

Open [http://localhost:3000](http://localhost:3000), create an account, then sign in. Microphone access works on `localhost`; deployed sites must use HTTPS.

Spring Boot does not automatically load a `.env` file; source it with `set -a; . ./.env; set +a` in the shell that starts Maven, as shown above. Docker Compose also reads the same `.env` file. The repository ignores `.env`; never commit it.

## Configuration

| Variable | Used by | Description |
| --- | --- | --- |
| `DB_URL` | Backend | JDBC connection URL, for example `jdbc:postgresql://localhost:5432/english_coach`. Required. |
| `DB_USER` | Backend and local Compose | Database role. Required. |
| `DB_PASSWORD` | Backend and local Compose | Database password. Required. |
| `DB_NAME` | Local Compose | Database name; defaults to `english_coach` in Compose. |
| `JWT_SECRET` | Backend | Fresh, random signing secret. Required. Rotating it invalidates existing sessions. |
| `GEMINI_API_KEY` | Backend | Google Gemini API credential. Required. |
| `CORS_ALLOWED_ORIGINS` | Backend | Comma-separated frontend origins, including scheme and host but no path. Local default: `http://localhost:3000`. |
| `NEXT_PUBLIC_API_BASE_URL` | Frontend | Backend API base URL including `/api`. Development defaults to `http://localhost:8080/api`; production builds must set the deployed URL. |

The frontend embeds `NEXT_PUBLIC_API_BASE_URL` at build time. Set a different value for each deployment before running `npm run build`. Set `CORS_ALLOWED_ORIGINS` to the matching frontend origin for that environment. Because authentication uses credentialed cookies, do not use `*` for allowed origins. The frontend and API should be on the same site so the `SameSite=Strict` session cookie is sent.

Production secrets (`DB_PASSWORD`, `JWT_SECRET`, and `GEMINI_API_KEY`) belong in the deployment platform's secret manager or protected environment configuration. Use HTTPS for production so the secure session cookie is transmitted. Connect to PostgreSQL over a private network; do not publish port 5432 to the public internet. This repository does not define production hostnames, so configure the actual frontend and backend addresses in each deployment environment.

**Credential rotation:** Do not reuse any database password previously committed to this repository. If it was used by a reachable deployment, rotate the database role password there and update both the database and backend deployment settings. Use a new `JWT_SECRET`; all sessions signed with an earlier key will then require users to sign in again.

## API overview

The API is rooted at `/api`. Authentication endpoints:

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/auth/csrf` | Obtain a CSRF token for state-changing requests |
| `POST` | `/api/auth/signup` | Create an account |
| `POST` | `/api/auth/login` | Sign in and set the session cookie |
| `GET` | `/api/auth/me` | Get the signed-in user's profile |
| `POST` | `/api/auth/logout` | Clear the session cookie |

Conversation endpoints use `/api/conversations`: list and create conversations, read a conversation by ID, delete it, and submit audio to `/{conversationId}/messages` as multipart form data using the `audio` field. The backend verifies conversation ownership before requesting Gemini analysis.

## Tests and checks

Run the frontend tests and linter:

```sh
cd frontend-web
npm test
npm run lint
```

Run the backend tests:

```sh
cd backend-api
mvn test
```

Create a production frontend build after setting the deployment API URL:

```sh
cd frontend-web
NEXT_PUBLIC_API_BASE_URL="https://<your-api-host>/api" npm run build
```

## Contributing

Keep changes focused, include or update tests for behavior changes, and run the relevant test suite before opening a pull request. Do not commit credentials, local environment files, build output, or recorded audio.
