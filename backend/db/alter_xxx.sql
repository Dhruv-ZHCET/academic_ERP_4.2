-- Safe-to-rerun indexes and defensive column checks for the Employee CRUD schema.
ALTER TABLE employees ADD COLUMN IF NOT EXISTS version BIGINT NOT NULL DEFAULT 0;
ALTER TABLE employees ADD COLUMN IF NOT EXISTS photograph_path VARCHAR(500);
ALTER TABLE employees ADD COLUMN IF NOT EXISTS created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE employees ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP;

CREATE UNIQUE INDEX IF NOT EXISTS ux_employees_email_lower ON employees (lower(email));
CREATE INDEX IF NOT EXISTS ix_employees_department_id ON employees (department_id);
CREATE INDEX IF NOT EXISTS ix_employees_last_first ON employees (lower(last_name), lower(first_name));
CREATE UNIQUE INDEX IF NOT EXISTS ux_app_users_email_lower ON app_users (lower(email));
CREATE UNIQUE INDEX IF NOT EXISTS ux_app_users_google_subject ON app_users (google_subject)
    WHERE google_subject IS NOT NULL;
