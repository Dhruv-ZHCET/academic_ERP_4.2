# Academic ERP - Employee CRUD (Use Case 4.2)

A focused implementation of **Academic ERP, Human Resources - Use Case 4.2: Employee CRUD**.

## Stack

- Frontend: React 18, TypeScript, Vite
- Backend: Java 21, Spring Boot 3.5, Spring Web, Spring Data JPA, Bean Validation, Spring Security
- Database: PostgreSQL 16, Flyway migrations
- Authentication: Google Sign-In ID-token verification + backend-issued JWT; development-only password login for local testing
- Photograph storage: filesystem upload directory (the database stores only the photograph path)

## Scope

Included: create, read/list, read-by-ID, update, delete employee; department dropdown; department capacity enforcement; generated/editable employee ID; photograph upload/replace/remove; search; department filter; pagination; Admin and Normal User roles.

Department CRUD is **not** included because it is Use Case 4.1. This module reads department master data and capacity. Flyway seeds sample departments for a fresh local database.

## 1. Prerequisites

Install:

- Java 21
- Node.js 20 or newer and npm
- PostgreSQL 14+ (or Docker Desktop / Docker Engine)
- Maven 3.9+ (IntelliJ IDEA also includes Maven support)

## 2. Start PostgreSQL

From the project root:

```bash
docker compose up -d db
```

This creates:

- Database: `academic_erp`
- Username: `postgres`
- Password: `postgres`
- Port: `5432`

Check that it is healthy:

```bash
docker compose ps
```

If you already have a local PostgreSQL server, create a database named `academic_erp` and change `DB_URL`, `DB_USERNAME`, and `DB_PASSWORD` for the backend.

## 3. Run the Spring Boot backend in IntelliJ IDEA

1. Open the **`backend`** folder in IntelliJ IDEA, or open `backend/pom.xml` as a Maven project.
2. Set the Project SDK to **Java 21**.
3. Let IntelliJ import Maven dependencies.
4. Run `com.academic.erp.AcademicErpApplication`.
5. Keep the default active profile as `dev` for the local demo.

The default local settings are already configured in `backend/src/main/resources/application.yml`:

```text
DB_URL=jdbc:postgresql://localhost:5432/academic_erp
DB_USERNAME=postgres
DB_PASSWORD=postgres
SERVER_PORT=8080
```

Flyway creates the tables and seeds departments automatically on the first startup. Hibernate is configured with `ddl-auto=validate`, not `update`.

### Run backend from a terminal instead

From the project root on Linux/macOS:

```bash
cd backend
./mvnw spring-boot:run
```

If Maven 3.9+ is already installed, `mvn spring-boot:run` works too. The included `mvnw` launcher uses installed Maven or downloads Maven 3.9.9 on first use.

The API is available at `http://localhost:8080`.

## 4. Run the React frontend in VS Code

Open the **`frontend`** folder in VS Code.

```bash
cd frontend
cp .env .env
npm install
npm run dev
```

Open `http://localhost:5173` in your browser.

The frontend `.env` defaults to the local backend:

```dotenv
VITE_API_BASE_URL=http://localhost:8080
VITE_GOOGLE_CLIENT_ID=
```

After changing `.env`, restart the Vite server.

## 5. Local demo login

The backend's default `dev` profile seeds two separate accounts. These accounts are for local evaluation only.

| Role | Email | Password |
|---|---|---|
| Admin | `admin@university.edu` | `Admin@12345` |
| Normal User | `user@university.edu` | `User@12345` |

Admin can create, read, update and delete. Normal User can read and search but cannot create, update or delete. The backend rejects unauthorized write requests even if a user manually calls the API.

The development login endpoint is compiled into the application but is registered only when `SPRING_PROFILES_ACTIVE=dev`. Do not enable the `dev` profile in production.

## 6. Configure real Google OAuth login

The application supports Google Sign-In. The React client obtains a Google ID credential; Spring Boot verifies its signature, issuer/audience and expiry, checks that the Google email is verified, applies the allow-listed role, and then issues the application's JWT.

1. In Google Cloud Console, create an OAuth Client ID of type **Web application**.
2. Add this authorized JavaScript origin:
   `http://localhost:5173`
3. Copy the client ID.
4. Set the same client ID in both places:

Frontend `frontend/.env`:

```dotenv
VITE_GOOGLE_CLIENT_ID=your-client-id.apps.googleusercontent.com
```

Backend environment (IntelliJ Run Configuration -> Environment variables):

```text
GOOGLE_CLIENT_ID=your-client-id.apps.googleusercontent.com
ADMIN_EMAILS=admin.person@university.edu
USER_EMAILS=student.person@university.edu
```

Use separate Google accounts for Admin and Normal User. Comma-separate multiple email addresses if needed. Only emails in these allow-lists can log in; an unlisted Google account receives `403 Forbidden`. Restart both applications after changing configuration.

For a production deployment, set `SPRING_PROFILES_ACTIVE=prod`, provide a long random Base64-encoded JWT secret (at least 32 decoded bytes), configure real database credentials and upload storage, and keep development login disabled.

## 7. API endpoints

All `/api/**` endpoints except Google login and the dev-only login require a Bearer JWT.

| Method | Endpoint | Role | Purpose |
|---|---|---|---|
| POST | `/api/auth/google` | Public | Verify Google ID credential and issue app JWT |
| POST | `/api/auth/dev-login` | Public, dev profile only | Local demo login |
| GET | `/api/auth/me` | Admin/User | Current authenticated user |
| GET | `/api/departments` | Admin/User | Department dropdown, capacity and remaining slots |
| GET | `/api/employees` | Admin/User | Search/filter/paginated employee list |
| GET | `/api/employees/{employeeId}` | Admin/User | Employee details |
| POST | `/api/employees` | Admin | Create employee (`multipart/form-data`) |
| PUT | `/api/employees/{employeeId}` | Admin | Update employee (`multipart/form-data`) |
| DELETE | `/api/employees/{employeeId}` | Admin | Delete employee |

List query parameters:

```text
search=aditi
departmentId=2
page=0
size=10
sortBy=employeeId
direction=asc
```

`size` is restricted to 1-100. Sort fields are allow-listed. Search covers employee ID, first name, last name, email and job title.

Create/update multipart fields:

```text
firstName, lastName, email, title, departmentId, photo, removePhoto
```

Update additionally requires `employeeId`. Create requires a photograph; update preserves the current photograph unless a replacement is uploaded or `removePhoto=true` is supplied. Replacement and removal cannot be requested together.

## 8. Validation and exception behaviour

Expected failures are returned as structured JSON in the form:

```json
{
  "timestamp": "2026-12-05T10:00:00Z",
  "status": 409,
  "error": "Conflict",
  "message": "Department 'Accounts' is at full capacity (25 employees)",
  "path": "/api/employees",
  "fieldErrors": {}
}
```

Important status codes:

| Status | Examples |
|---|---|
| 400 | Empty request, missing required text, invalid email/name/department, invalid image contents, invalid pagination |
| 401 | Missing, expired or invalid JWT; invalid login credential |
| 403 | Normal User attempts a write; Google email is not allow-listed |
| 404 | Employee or department does not exist |
| 409 | Duplicate email/employee ID, full department, concurrent modification or database constraint conflict |
| 413 | Upload exceeds 5 MB |
| 415 | Create/update is not sent as multipart/form-data |
| 500 | Unexpected server defect only; response does not expose stack traces |

Additional rules:

- First/last names: required, max 60 characters, Unicode letters/marks plus spaces, apostrophes, dots and hyphens.
- Email: required, valid format, max 254 characters, unique case-insensitively.
- Job title: required, max 100 characters.
- Department: must exist; capacity is checked on the backend.
- Photograph: required on create; JPEG/PNG only; maximum 5 MB; file signature and actual image decoding are checked; dimensions are capped.
- Employee ID: generated as `EMP-000001`; an update can change it but must remain in the `EMP-000001` format and unique.
- The department row is pessimistically locked while the backend checks capacity and writes/moves the employee. This prevents simultaneous requests from exceeding the capacity.
- JPA optimistic locking detects two updates to the same employee and returns 409 instead of silently overwriting one update.
- Department deletion is restricted while employee rows reference it.

## 9. Database design and SQL files

- `docs/database-design.md` - conceptual class diagram and logical mapping.
- `docs/Database-Design-Use-Case-4.2.pdf` - submission-oriented database design PDF.
- `backend/db/create_xxx.sql` - create schema script.
- `backend/db/alter_xxx.sql` - safe column/index adjustments.
- `backend/db/insert_xxx.sql` - sample department data.
- `backend/src/main/resources/db/migration/` - Flyway migrations used automatically by the application.

Do not manually execute `create_xxx.sql` against a database already migrated by Flyway; choose either the standalone scripts or Flyway for a fresh database, not both.

## 10. Manual evaluation checklist (normal and exception flows)

### Normal flow

1. Sign in as Admin.
2. Open Employee Management and check that departments and capacity counts appear.
3. Add an employee with valid first/last name, unique email, title, a department with free capacity, and a valid JPEG/PNG photograph.
4. Confirm that the employee appears with a generated EMP ID and photograph.
5. Search by name, email and employee ID. Filter by department and move between pages.
6. Edit the employee ID, title, email, photograph and/or department; save and confirm the new values persist.
7. Remove a photograph using the explicit checkbox, or replace it with a valid image.
8. Delete an employee and confirm that it disappears from the list and the department's count decreases.
9. Sign out and sign in as Normal User. Confirm list/search/details work and all write controls are absent.

### Exception flow

1. Submit the employee form with required fields empty: the UI blocks it; direct API requests return 400 with field errors.
2. Submit an invalid email or a name containing digits: return 400.
3. Register an employee with an email already in use (including different letter casing): return 409.
4. Attempt to select a full department: UI excludes it for a new employee; backend also returns 409 if called directly.
5. Send an unknown department ID: return 404/400 depending on whether the ID is malformed or nonexistent.
6. Upload a PDF renamed as `.jpg`, a zero-byte image, a file larger than 5 MB, or an unsupported type: return 400/413.
7. Change an employee ID to an already-used ID or invalid format: return 409/400.
8. Request a nonexistent employee: return 404.
9. Sign in as Normal User and send `POST`, `PUT` and `DELETE` requests manually: return 403.
10. Send no token or an expired/invalid token to a protected endpoint: return 401.
11. Submit simultaneous registrations for the final department position: at most one request succeeds; other requests receive 409.

## 11. Build checks

Frontend production build:

```bash
cd frontend
npm run build
```

Backend package:

```bash
cd backend
./mvnw clean package
```

Backend tests:

```bash
./mvnw test
```

## 12. Important scope note

This submission implements only Use Case 4.2. Other Academic ERP modules (Department CRUD, Employee salary, Course/Faculty management, etc.) are not implemented here. If the full ERP database already contains foreign keys from other modules to `employees.employee_id`, those constraints should use `ON UPDATE CASCADE` so employee ID changes preserve referential integrity. The supplied Use Case 4.2 standalone schema includes the Department relationship only.
