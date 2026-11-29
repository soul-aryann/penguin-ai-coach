🐧 Penguin: AI English Communication Coach

Penguin is a full-stack, AI-powered voice assistant designed to help non-native speakers practice and improve their spoken English. By leveraging the Google Gemini API, Penguin listens to user audio input, analyzes the speech, and provides real-time, actionable feedback on grammar, vocabulary, and pronunciation.

🚀 Key Features

Dynamic Audio Visualization: Custom HTML5 <canvas> integration using the Web Audio API to render real-time frequency waves reacting to user speech.

AI-Powered Feedback: Direct integration with Google's Gemini 3.5 Flash API to analyze multimodal data (audio) and return structured corrections.

Resilient Architecture: Enterprise-grade API communication featuring Exponential Backoff and automated retry logic to handle high-traffic 503 errors gracefully.

Conversation Management: Full CRUD capabilities for conversation histories, featuring cascading database deletes and seamless state updates.

Secure Authentication: Custom JWT-based stateless authentication backed by Spring Security.

💻 Tech Stack

Frontend:

React 19 & Next.js 15 (App Router)

Tailwind CSS (Custom Dark Theme: #0b0909, #2e4540, #408175, #b5b9f0)

TypeScript

Web Audio API

Backend:

Java 21 & Spring Boot 3.4

PostgreSQL & Hibernate (JPA)

Spring Security & JWT

GraalVM Native Image Support

AI & Cloud:

Google Gemini API (Generative AI)

🛠️ Local Setup Instructions

Prerequisites

Node.js (v18+)

Java 21 (JDK)

PostgreSQL installed and running locally

Google Gemini API Key

Backend Setup

Navigate to the backend-api directory.

Provide these environment variables to the backend process from a local, untracked environment file or a secret manager in deployed environments. The application fails to start if any required setting is missing:

```sh
export GEMINI_API_KEY="<your Gemini API key>"
export DB_URL="jdbc:postgresql://localhost:5432/english_coach"
export DB_NAME="english_coach"
export DB_USER="<your database username>"
export DB_PASSWORD="<a unique database password>"
```

For the local Postgres container, `docker compose up -d` (from `backend-api`) binds port 5432 to loopback only and requires `DB_USER` and `DB_PASSWORD`. Use the same values for the backend. Deployed databases should not publish port 5432 publicly; connect the backend through the deployment's private network.

The previously committed database password is compromised. Do not reuse it. If it was used by any reachable deployment, rotate that database user's password in the database provider and update the backend and database secret settings before redeploying. The repository has no configured deployment provider or reachable deployment address, so the live credential cannot be rotated from this checkout.

Generate a strong JWT signing secret for local development and export it before starting the backend:

export JWT_SECRET="$(openssl rand -base64 48)"


Run the Spring Boot application:

mvn clean spring-boot:run

The application fails to start if `JWT_SECRET` is missing. Never commit the secret. Rotating it invalidates all JWTs signed with the previous secret, so users must sign in again.


Frontend Setup

Navigate to the frontend-web directory.

The local API address defaults to `http://localhost:8080/api` in development. For a deployed frontend, set `NEXT_PUBLIC_API_BASE_URL` to that environment's backend API URL (including `/api`) before building the frontend. For example, use the backend's actual HTTPS URL followed by `/api`; Next.js embeds this public variable at build time.

Set `CORS_ALLOWED_ORIGINS` on the backend to the exact frontend origin for that environment (scheme and host, with no path). Multiple origins can be comma-separated. The local default is `http://localhost:3000`. With credentialed cookie authentication, do not use `*`.

Install dependencies:

npm install


Start the Next.js development server:

npm run dev


Open your browser and visit http://localhost:3000.

## Tests

Run the frontend unit and component tests with `cd frontend-web && npm test`. Run the backend tests with `cd backend-api && mvn test`.

🧠 What I Learned

Building Penguin involved navigating complex challenges at the intersection of browser APIs and backend multi-threading. Major learnings included bypassing strict Next.js SSR hydration crashes when implementing the Web Audio API, configuring Spring Security filters to safely handle streaming multipart/form-data blobs alongside standard REST calls, and building resilient API architectures that can survive remote traffic limitations.
