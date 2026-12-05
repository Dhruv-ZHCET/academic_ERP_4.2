# Academic ERP - Database Design (Use Case 4.2)

## 1. Scope and assumptions

This design covers only **4.2 Employee CRUD**. The department table is treated as existing reference/master data supplied by Use Case 4.1. This module reads departments and their capacity; it does not create, update, or delete departments.

The Employee table retains `employee_id` as the primary key shown in the supplied ER diagram. `employee_id` is generated from a database sequence (`EMP-000001`, `EMP-000002`, ...) and is editable through the update operation. A future module that references employees should use `ON UPDATE CASCADE` for foreign keys to this identifier, or introduce a stable internal surrogate key before adding those relationships.

Photographs are stored in the application upload directory. Only the relative URL/path is persisted in `employees.photograph_path`; image bytes are never stored in PostgreSQL.

## 2. Conceptual class diagram

```mermaid
classDiagram
    class Department {
        +Long id
        +String name
        +Integer capacity
    }
    class Employee {
        +String employeeId
        +String firstName
        +String lastName
        +String email
        +String title
        +String photographPath
        +Instant createdAt
        +Instant updatedAt
    }
    class AppUser {
        +UUID id
        +String email
        +String fullName
        +AppRole role
        +String passwordHash
        +String googleSubject
    }
    class AppRole {
        <<enumeration>>
        ADMIN
        USER
    }
    Department "1" <-- "0..*" Employee : belongs to
    AppUser --> AppRole : has
```

`Department 1 : Employee 0..*` means each employee must belong to exactly one existing department; a department can contain zero or more employees, up to its capacity. `AppUser` and `AppRole` are included because the overall project deliverable requires Admin and Normal User authentication. `AppUser` is separate from an HR employee record: login accounts are not implicitly created for every employee.

## 3. Logical relational mapping

| Relation | Primary key | Attributes | Foreign key / constraints |
|---|---|---|---|
| `departments` | `id` | `name`, `capacity` | `name` unique; `capacity > 0` |
| `employees` | `employee_id` | `first_name`, `last_name`, `email`, `title`, `photograph_path`, `department_id`, `version`, `created_at`, `updated_at` | `department_id -> departments.id`; lower-case email unique; required fields nonblank |
| `app_users` | `id` | `email`, `full_name`, `role`, `password_hash`, `google_subject`, `created_at` | role in ADMIN/USER; lower-case email unique; Google subject unique when present |

### Relationship and business rules

1. `employees.department_id` is `NOT NULL` and references an existing department.
2. A department cannot be deleted while employees reference it (`ON DELETE RESTRICT`).
3. Department capacity must be a positive integer.
4. Employee email is unique case-insensitively. The database enforces this with a unique index on `lower(email)`.
5. Employee IDs are unique primary keys. Generated IDs come from `employee_code_seq`.
6. Employee registration and department transfer lock the destination department row before counting employees. The transaction prevents two concurrent requests from both consuming the final available slot.
7. Photograph paths are nullable for legacy records and may be removed during update; a new employee registration requires a valid JPEG/PNG photograph.
8. `version` supports optimistic locking for concurrent updates to one employee record.
9. Employee deletion and department reference integrity are enforced by the database.

## 4. Implementation design

The implementation uses PostgreSQL and Flyway migrations:

- `src/main/resources/db/migration/V1__create_core_tables.sql`: sequence and core tables.
- `src/main/resources/db/migration/V2__indexes_and_seed_departments.sql`: unique/search indexes and reference departments.
- `db/create_xxx.sql`: standalone create script.
- `db/alter_xxx.sql`: idempotent column/index adjustments.
- `db/insert_xxx.sql`: reference department data.

JPA uses `ddl-auto=validate`; Flyway owns schema creation. This prevents Hibernate from silently altering the schema at startup.

## 5. Why photograph is a path, not a BLOB

The file is validated, stored on the server using a generated UUID filename, and referenced by a URL such as `/uploads/6e...jpg`. This keeps the database row small, avoids sending image bytes in normal employee queries, and prevents user-supplied file names from becoming storage paths. Production deployment should use persistent object/file storage and access controls appropriate to the institution.
