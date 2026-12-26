# DevOpsHub

<p align="center">
  <strong>An Engineering Incident Management Platform</strong>
  <br />
  Centralize incident reporting, ownership, investigation, and resolution in one place.
</p>

<p align="center">
  <a href="https://devopshub-seven.vercel.app">Live Application</a>
  &nbsp;•&nbsp;
  <a href="https://github.com/itsroshan09/DevOpsHub">GitHub Repository</a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Java-21-orange?logo=openjdk" alt="Java 21" />
  <img src="https://img.shields.io/badge/Spring%20Boot-4.0.8-6DB33F?logo=springboot" alt="Spring Boot" />
  <img src="https://img.shields.io/badge/PostgreSQL-18-4169E1?logo=postgresql" alt="PostgreSQL" />
  <img src="https://img.shields.io/badge/React-19-61DAFB?logo=react" alt="React" />
  <img src="https://img.shields.io/badge/TypeScript-6-3178C6?logo=typescript" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Maven-Build-C71A36?logo=apachemaven" alt="Maven" />
  <img src="https://img.shields.io/badge/CI-GitHub%20Actions-2088FF?logo=githubactions" alt="GitHub Actions" />
</p>

---

## Overview

DevOpsHub lets engineering teams report an incident, assign an owner, track investigation updates and resolve or reopen the issue. Each incident connects an affected service to the people handling it and a history of changes.

## Why I built DevOpsHub

An incident can be marked resolved in a chat message while the engineer investigating it still has an open task. I wanted a single record to answer three questions. Which service is affected, who owns the next action and what evidence explains the latest status?

That shaped the backend around two constraints. A state change must follow a valid transition, and the history explaining that change must survive with it. The frontend can guide a responder toward the right action, but the service enforces the rule for every client.

### Trace a status change

1. [IncidentController](src/main/java/com/roshan/devopshub/incident/IncidentController.java) exposes the HTTP operations for incidents.
2. [IncidentService](src/main/java/com/roshan/devopshub/incident/IncidentService.java) checks the current state. An open incident must enter `IN_PROGRESS` before resolution. Reopening a resolved incident returns it to `IN_PROGRESS`.
3. The service records the change and its audit event in one transaction. [IncidentAuditTransactionIntegrationTest](src/test/java/com/roshan/devopshub/incident/IncidentAuditTransactionIntegrationTest.java) covers the failure case where the audit insert fails and the status change must roll back.

For a local run, jump to [Getting Started](#getting-started). For the storage model, see [Database Design](#database-design).

The application is built as a **modular monolith** using Java and Spring Boot, with PostgreSQL for persistence and React with TypeScript for the frontend.

> **Project scope:** DevOpsHub is an incident management platform. It does not automatically detect production outages or repair infrastructure.

## Two implementation details worth reviewing

### What happens when an audit insert fails?

Consider a responder moving an incident from `OPEN` to `IN_PROGRESS`. If the status update commits but the audit write fails, the activity history no longer explains the state. The integration test deliberately exercises that failure path. The key assertion is the persisted status after rollback.

### Why check a session ID on every authenticated request?

A second login should replace the previous session. [AuthService](src/main/java/com/roshan/devopshub/auth/AuthService.java) revokes earlier refresh tokens, and [JwtAuthenticationFilter](src/main/java/com/roshan/devopshub/security/JwtAuthenticationFilter.java) compares the access token’s `sid` claim with the user’s active session. [Migration V13](src/main/resources/db/migration/V13__enforce_single_active_session.sql) introduces session columns and revokes older refresh tokens.

This makes early invalidation possible at the cost of checking current account state. See [the second-login regression test](src/test/java/com/roshan/devopshub/auth/AuthServiceTest.java).

## Local walkthrough after setup

Follow [Getting Started](#getting-started) and use disposable accounts with the appropriate roles.

| Step | Expected behavior |
| --- | --- |
| Create an incident against a sample service | The incident starts in `OPEN` and has an activity record. |
| Attempt to resolve it immediately | The service rejects the skipped investigation state. |
| Move to `IN_PROGRESS`, add an update and resolve | The incident history explains the sequence. |
| Reopen the resolved incident | The status returns to `IN_PROGRESS`. |
| Sign in again from a separate browser profile | A protected request with the earlier session should fail. |

For a focused check, configure the database as described below and run the following from the repository root in PowerShell.

```powershell
.\mvnw.cmd "-Dtest=IncidentServiceTest,IncidentAuditTransactionIntegrationTest,AuthServiceTest" test
```

## Project Quality & Verification

DevOpsHub is tested through automated backend and frontend test suites. The single-session feature has been merged into `main` through [pull request #2](https://github.com/itsroshan09/DevOpsHub/pull/2), with successful feature-branch, pull-request, and main-branch CI runs.

| Quality Check | Verified Result |
|---|----------------:|
| Backend automated tests | 193 expected in full suite; 81 targeted tests passed |
| Frontend automated tests |       22 passed |
| Total automated tests | 215 expected across both suites |
| Frontend linting |          Passed |
| Frontend production build |          Passed |
| GitHub Actions CI |          Passed |
| Production deployment | Live; single-session behavior manually verified in production |

**Verification:** The previous backend suite contained 185 tests. Eight session regression tests were added, bringing the expected total to 193. All 81 targeted tests passed locally, and CI runs #36, #37, and #38 succeeded. The exact full-suite count has not been independently confirmed from CI logs. Frontend results reflect the previously verified npm runs.

## Live Demo

**Application:** [https://devopshub-seven.vercel.app](https://devopshub-seven.vercel.app)

**Backend API:** [https://devopshub-api-agwn.onrender.com](https://devopshub-api-agwn.onrender.com)

**Source Code:** [https://github.com/itsroshan09/DevOpsHub](https://github.com/itsroshan09/DevOpsHub)

### Demo access

Use a provisioned viewer account to explore the dashboard. The application permits one active session per account, so a second login can end an earlier session. For write operations, use a local development instance with test data.

**Note:** The backend is hosted on Render's free tier and may take some time to respond after a period of inactivity.

## Key Features

### Incident Management

- Create and track engineering incidents.
- View incident details and current status.
- Update incident information and severity.
- Assign incidents to responsible users.
- Resolve incidents and support permitted reopening.
- Track incidents using severity and status classifications.

### Incident Investigation

- Add investigation updates to incidents.
- Maintain a history of incident activity.
- Track progress and investigation information.
- Preserve accountability through recorded actions.

### Authentication and Authorization

- User registration and login.
- JWT-based authentication.
- Role-based access control.
- Three application roles:
    - `ADMIN`
    - `RESPONDER`
    - `VIEWER`
- Backend-enforced authorization.
- Secure password hashing.
- Refresh-token authentication using HTTP-only cookies (Secure in production).
- Single active session per user, using a latest-login-wins policy.
- Server-side JWT session validation and revocation of previous refresh tokens.
- Refresh-token rotation that preserves the current session.
- CSRF protection for cookie-based authentication operations.
- Account deactivation invalidates the active session.

### Single Active Session Enforcement

Each successful login creates a new UUID session identifier stored in `users.active_session_id`. The access JWT includes a `sid` claim, and refresh-token records store their associated `session_id`.

```mermaid
sequenceDiagram
    participant A as Browser A
    participant B as Browser B
    participant API as Spring Boot API
    participant DB as PostgreSQL
    A->>API: Login
    API->>DB: Lock user, create session A, revoke previous tokens
    API-->>A: Access token and refresh cookie
    B->>API: Login with same account
    API->>DB: Lock user, replace session A with session B, revoke previous tokens
    API-->>B: Access token and refresh cookie
    A->>API: Protected request with session A
    API->>DB: Check active session
    API-->>A: 401 Unauthorized
    B->>API: Protected request with session B
    API->>DB: Check active session
    API-->>B: Authorized request
```

- Access tokens from replaced sessions are rejected even before their expiration.
- Login, refresh and logout coordinate through pessimistic database locks and transactions.
- Refresh-token rotation retains the current session identifier.
- Logout with a usable current-session refresh token clears the active session and revokes its refresh tokens. Stale-session logout does not terminate a newer session.
- The old browser may display cached content until its next API request; there is no real-time push-based logout.
- Deployment of migration V13 requires existing users to log in again.

### Software Service Registry

- Maintain a registry of software services.
- Associate incidents with the relevant service.
- Retrieve service information through REST APIs.

### Audit and Activity Tracking

- Record important application activities.
- Associate audit events with their actors.
- Maintain incident-related activity history.
- Support accountability and traceability.

### Dashboard

- View incident summary statistics.
- Get an overview of incident management activity.

### API and Data Management

- RESTful API architecture.
- Request validation.
- Centralized exception handling.
- PostgreSQL persistence through Spring Data JPA and Hibernate.
- Version-controlled database migrations using Flyway.
- Filtering and pagination support.

## Technology Stack

### Backend

| Technology              | Purpose                          |
| ----------------------- | -------------------------------- |
| Java 21                 | Primary programming language     |
| Spring Boot 4.0.8       | Backend application framework    |
| Spring MVC              | REST API development             |
| Spring Data JPA         | Database access and persistence  |
| Hibernate               | ORM implementation               |
| Spring Security         | Authentication and authorization |
| JWT                     | Token-based authentication       |
| Jakarta Bean Validation | Request validation               |
| Maven                   | Dependency and build management  |
| Flyway                  | Database schema migrations       |
| PostgreSQL              | Relational database              |

### Frontend

| Technology   | Purpose                                |
| ------------ | -------------------------------------- |
| React 19     | User interface                         |
| TypeScript 6 | Type-safe frontend development         |
| Vite         | Frontend development and build tooling |

### Testing and DevOps

| Technology       | Purpose                         |
| ---------------- | ------------------------------- |
| JUnit 5          | Backend testing                 |
| Mockito          | Unit testing and mocking        |
| Spring Boot Test | Integration testing             |
| Vitest           | Frontend testing                |
| GitHub Actions   | Continuous integration          |
| Docker           | Application containerization    |
| Docker Compose   | Local application orchestration |
| Render           | Backend deployment              |
| Neon             | Managed PostgreSQL database     |
| Vercel           | Frontend deployment             |

## Architecture

DevOpsHub follows a **modular monolithic architecture**.

The backend is maintained as a single deployable Spring Boot application, organized into feature-oriented packages. This keeps related functionality together while maintaining clear boundaries between responsibilities.

```text
DevOpsHub/
│
├── src/
│   ├── main/
│   │   ├── java/com/roshan/devopshub/
│   │   │   ├── auth/
│   │   │   ├── user/
│   │   │   ├── security/
│   │   │   ├── service/
│   │   │   ├── incident/
│   │   │   ├── audit/
│   │   │   ├── dashboard/
│   │   │   ├── common/
│   │   │   └── DevopshubApplication.java
│   │   │
│   │   └── resources/
│   │       ├── db/migration/
│   │       └── application.properties
│   │
│   └── test/
│
├── frontend/
│   ├── src/
│   ├── public/
│   └── package.json
│
├── .github/
│   └── workflows/
│
├── Dockerfile
├── docker-compose.yml
├── pom.xml
└── README.md
```

### Backend Module Responsibilities

| Module      | Responsibility                                             |
| ----------- | ---------------------------------------------------------- |
| `auth`      | Registration and authentication                            |
| `user`      | User management and user representations                   |
| `security`  | JWT processing, password configuration, and security rules |
| `service`   | Software service registry                                  |
| `incident`  | Incident lifecycle and investigation workflows             |
| `audit`     | Audit-event persistence and activity tracking              |
| `dashboard` | Dashboard summary statistics                               |
| `common`    | Shared exceptions and application-wide components          |

### High-Level Architecture

```mermaid
flowchart TD
    A[React + TypeScript Frontend] --> B[Vercel]
    B --> C[Backend API - Render]
    C --> D[Spring Security]
    D --> E[Spring Boot Application]
    E --> F[Feature Modules]
    F --> G[Spring Data JPA / Hibernate]
    G --> H[(PostgreSQL - Neon)]
    E --> I[Flyway Migrations]
```

The production deployment uses Vercel for the frontend, Render for the backend API, and Neon for PostgreSQL.

The frontend communicates with the backend through an `/api` proxy configured in Vercel.

## Incident Lifecycle

DevOpsHub uses the following incident statuses:

| Status        | Description                        |
| ------------- | ---------------------------------- |
| `OPEN`        | Incident has been reported         |
| `IN_PROGRESS` | Incident investigation is underway |
| `RESOLVED`    | Incident has been resolved         |

Incident severity levels:

| Severity   | Description                              |
| ---------- | ---------------------------------------- |
| `LOW`      | Minor impact                             |
| `MEDIUM`   | Moderate impact                          |
| `HIGH`     | Significant impact                       |
| `CRITICAL` | Severe impact requiring urgent attention |

The backend enforces valid status transitions rather than allowing arbitrary status changes.

## API Overview

The backend exposes REST endpoints for authentication, users, services, incidents, dashboard information, and activity tracking.

Some important API routes include:

| Method | Endpoint                          | Purpose                         |
| ------ | --------------------------------- | ------------------------------- |
| POST   | `/api/auth/register`              | Register a user                 |
| POST   | `/api/auth/login`                 | Authenticate a user             |
| POST   | `/api/auth/refresh`               | Refresh authentication          |
| POST   | `/api/auth/logout`                | Log out                         |
| GET    | `/api/users/me`                   | Retrieve the authenticated user |
| POST   | `/api/services`                   | Create a software service       |
| GET    | `/api/services`                   | Retrieve services               |
| GET    | `/api/services/{id}`              | Retrieve a service              |
| POST   | `/api/incidents`                  | Create an incident              |
| GET    | `/api/incidents`                  | Retrieve incidents              |
| GET    | `/api/incidents/{id}`             | Retrieve incident details       |
| PATCH  | `/api/incidents/{id}`             | Update an incident              |
| PUT    | `/api/incidents/{id}/assignee`    | Assign an incident              |
| POST   | `/api/incidents/{id}/updates`     | Add an investigation update     |
| POST   | `/api/incidents/{id}/transitions` | Change incident status          |
| GET    | `/api/incidents/{id}/history`     | Retrieve incident history       |
| GET    | `/api/dashboard/summary`          | Retrieve dashboard statistics   |

Authentication and authorization requirements depend on the endpoint and the caller's role.

## Database Design

PostgreSQL is used as the primary relational database.

The core domain includes:

- **User** — application users and their roles.
- **Service** — registered software services.
- **Incident** — incident details, severity, status, and ownership.
- **IncidentUpdate** — investigation updates.
- **AuditEvent** — records of important application activities.
- **RefreshToken** — hashed refresh tokens, expiration, revocation and associated session identifiers.

Spring Data JPA and Hibernate handle object-relational mapping and persistence.

Flyway manages database schema changes through 13 versioned SQL migrations (V1–V13).

`V13__enforce_single_active_session.sql` adds `users.active_session_id` and `refresh_tokens.session_id`, and revokes previously unrevoked refresh tokens. Existing access tokens without a valid session identifier are rejected by the updated backend.

**Migration location:**

```text
src/main/resources/db/migration/
```

Existing migrations should not be modified after they have been applied to a shared database. New schema changes should be introduced through new versioned migrations.

## Screenshots

<img width="1912" height="981" alt="image" src="https://github.com/user-attachments/assets/e7914194-2807-41eb-8b74-7a82990b576f" />

<img width="1917" height="983" alt="image" src="https://github.com/user-attachments/assets/8032b7de-98d5-4c5b-a7cb-e32cc80b879d" />
<img width="1917" height="988" alt="image" src="https://github.com/user-attachments/assets/bdcb7b50-1d0b-4ad8-9749-70e954a4e520" />
<img width="1917" height="985" alt="image" src="https://github.com/user-attachments/assets/2c6defd8-f25e-44a6-a51e-289d3fee4f82" />
<img width="1917" height="992" alt="image" src="https://github.com/user-attachments/assets/2c9def76-5d61-452d-84a6-c13975c5cad3" />
<img width="1917" height="987" alt="image" src="https://github.com/user-attachments/assets/57a5687d-81f5-4989-b4a1-e51027b273a7" />
<img width="1917" height="987" alt="image" src="https://github.com/user-attachments/assets/4168d43c-bd89-425a-b23a-960aedb81a5d" />
<img width="1917" height="992" alt="image" src="https://github.com/user-attachments/assets/cb0d2570-0e1c-4ad5-8bdf-c87db2dae051" />
<img width="1917" height="988" alt="image" src="https://github.com/user-attachments/assets/acb155f1-754d-49ef-aa74-9e958028e2f3" />
<img width="1917" height="985" alt="image" src="https://github.com/user-attachments/assets/d9b4ca2a-7ee8-4213-8d93-033ecef70d29" />


## Getting Started

You can run DevOpsHub locally using Docker Compose or run the backend directly.

### Prerequisites

Install the following:

- JDK 21
- Git
- Docker Desktop with Docker Compose support
- Node.js and npm (for frontend development)

A separate Maven installation is not required because the repository includes the Maven Wrapper.

### 1. Clone the Repository

```bash
git clone https://github.com/itsroshan09/DevOpsHub.git
cd DevOpsHub
```

### 2. Configure Environment Variables

The backend requires the following environment variables:

| Variable      | Description                    |
| ------------- | ------------------------------ |
| `DB_URL`      | PostgreSQL JDBC connection URL |
| `DB_USERNAME` | PostgreSQL username            |
| `DB_PASSWORD` | PostgreSQL password            |
| `JWT_SECRET`  | Secret used for JWT signing    |

Use your own local database credentials and a cryptographically strong JWT signing secret. Never commit secrets to Git.

### 3. Run with Docker Compose

The recommended way to start the complete backend and PostgreSQL stack locally is Docker Compose.

In PowerShell, from the project root:

```powershell
$env:DB_PASSWORD = "your-local-database-password"

$bytes = New-Object byte[] 32
$rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()

try {
    $rng.GetBytes($bytes)
    $env:JWT_SECRET = [Convert]::ToBase64String($bytes)
}
finally {
    $rng.Dispose()
}

docker compose up -d --build
```

Check the running containers:

```powershell
docker compose ps
```

View backend logs:

```powershell
docker compose logs --tail 100 app
```

The Compose configuration starts PostgreSQL and the backend application. The backend waits for the database health check before starting.

Flyway automatically applies pending migrations when the application starts.

The local endpoints are:

| Component   | Address                                        |
| ----------- | ---------------------------------------------- |
| Backend API | [http://localhost:8080](http://localhost:8080) |
| PostgreSQL  | localhost:5433                                 |

The API is bound to `127.0.0.1:8080` and PostgreSQL to `127.0.0.1:5433` on the host.

**Important:** When running the application directly on your host machine, use:

```text
jdbc:postgresql://localhost:5433/devopshub
```

If you use a separately installed PostgreSQL instance, use its actual port (commonly 5432) instead.

When running through Docker Compose, the backend connects to PostgreSQL using the internal Docker service address:

```text
jdbc:postgresql://postgres:5432/devopshub
```

Do not replace the Compose database URL with the host-side URL when running the complete Compose stack.

### 4. Run the Backend Without Docker Compose

If PostgreSQL is already running and accessible, configure the environment variables in PowerShell:

```powershell
$env:DB_URL = "jdbc:postgresql://localhost:5433/devopshub"
$env:DB_USERNAME = "devopshub_app"
$env:DB_PASSWORD = "your-local-database-password"
# Generate a strong Base64 JWT secret using the PowerShell snippet in step 3.
```

Start Spring Boot:

```powershell
.\mvnw.cmd spring-boot:run
```

Hibernate validates the database schema, while Flyway applies pending migrations.

### 5. Run the Frontend

Open a separate terminal:

```powershell
cd frontend
npm install
npm run dev
```

The frontend development server is managed by Vite.

### 6. Stop Docker Compose

```powershell
docker compose down
```

This stops and removes the containers while preserving the PostgreSQL volume.

To remove the local database volume as well:

```powershell
docker compose down -v
```

**Warning:** The `-v` option deletes the local database volume and its data. Use it only when you intentionally want to remove that data.

## Testing

Testing is an important part of the project.

### Backend Tests

The backend uses:

- JUnit 5
- Mockito
- Spring Boot Test
- Database-backed integration testing

Run the complete Maven verification:

```powershell
.\mvnw.cmd --batch-mode --no-transfer-progress clean verify
```

This command cleans the previous build, compiles the application, runs the tests, and verifies the Maven build.

### Session Regression Coverage

The authentication test updates cover replacement of an existing session, missing or mismatched JWT session claims, refresh-token rotation and rejection of stale tokens, logout behavior, and session invalidation during account deactivation.

Run the focused suite:

```powershell
.\mvnw.cmd "-Dtest=AuthServiceTest,RefreshTokenServiceTest,SecurityConfigTest,JwtServiceTest,UserServiceTest" test
```

Manual multi-device login testing passed locally and in production (reported by the project owner on December 24, 2026). Concurrent login stress testing remains a separate verification task.

### Frontend Tests

Run:

```powershell
cd frontend
npm test
```

Run linting:

```powershell
npm run lint
```

Create a production frontend build:

```powershell
npm run build
```

### Latest Verified Test Results

| Test Suite                |           Result |
| ------------------------- |-----------------:|
| Backend                   | 81 targeted tests passed; 193 expected in full suite |
| Frontend                  |  22 tests passed |
| Frontend lint             |           Passed |
| Frontend production build |           Passed |

The targeted backend run completed with zero failures, errors or skipped tests. Main-branch CI run #38 succeeded after merge commit `2ae4363`. Frontend results are from earlier verification. The full backend test count remains an expected count until confirmed from the complete test summary. Run the commands above again to verify the current repository state after future changes.

## Continuous Integration

GitHub Actions is configured to build and test the backend automatically.

The CI workflow uses Java 21 and PostgreSQL 18 and runs the Maven verification process.

This helps detect build failures and test regressions before changes are integrated into the main branch.

## Security Considerations

Security is enforced at the backend rather than relying only on frontend restrictions.

The application includes:

- Password hashing instead of plaintext password storage.
- JWT-based authentication.
- Refresh-token handling through HTTP-only cookies, with Secure enabled in production.
- Refresh tokens stored as hashes rather than raw tokens.
- Single-session enforcement using persistent session IDs and JWT `sid` validation.
- Pessimistic locking to serialize competing session changes.
- CSRF protection for cookie-based authentication endpoints.
- Role-based authorization.
- Server-side request validation.
- Protected API endpoints.
- Environment-based configuration for secrets and database credentials.

Never commit:

- Database passwords.
- JWT signing secrets.
- Production access tokens.
- Private environment files.
- Personal account credentials.

## Release Verification

Single-session enforcement was merged in commit `2ae4363`. The project owner verified the feature on the live application on December 24, 2026. Production Flyway logs have not been independently reviewed; confirm schema version 13 in the deployment logs when checking migration history. A successful Vercel preview alone does not establish backend deployment success.

## Future Improvements

Potential areas for further development include:

- Additional automated integration and end-to-end test coverage.
- Improved operational observability and monitoring.
- More comprehensive API documentation.
- Enhanced frontend usability and reporting.
- Additional incident analytics and reporting capabilities.

These are potential improvements, not claims that they are already implemented.

## Engineering Decisions

A few important design decisions shaped this project:

**Modular monolith instead of microservices**

A modular monolith keeps deployment and development manageable while maintaining feature boundaries. It avoids introducing distributed-system complexity before it is necessary.

**Spring Data JPA and Hibernate**

The persistence layer uses ORM-based entity mapping and repositories, while database migrations remain explicitly controlled through Flyway.

**Backend-enforced authorization**

The backend determines whether an authenticated user can perform an operation. Hiding a frontend control alone is not considered authorization.

**Stateful session enforcement with JWTs**

Although access tokens are signed JWTs, authorization also checks the user's current session identifier in PostgreSQL. This enables immediate rejection of replaced sessions on subsequent authenticated requests, at the cost of a database lookup. Pessimistic user-row locking serializes competing login operations without introducing Redis or a separate session service.

**Flyway-managed schema**

Database changes are version-controlled and reproducible instead of relying on automatic Hibernate schema updates.

**Transactional business operations**

Important business changes and their corresponding audit records are designed to remain consistent within transactions.

## Contributing

This is an actively developed portfolio project. Suggestions, bug reports, and constructive feedback are welcome.

If you find an issue, please open a GitHub issue with the relevant details.

## License

No open-source license has been specified for this project yet. All rights are reserved by the repository owner unless a license is added.

---

<p align="center">   <strong>DevOpsHub</strong>   <br />   Built with Java, Spring Boot, PostgreSQL, React, and TypeScript.   <br />   <a href="https://github.com/itsroshan09/DevOpsHub">View the source code on GitHub</a> </p>
