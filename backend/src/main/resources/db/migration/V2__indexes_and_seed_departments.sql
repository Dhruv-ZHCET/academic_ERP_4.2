CREATE UNIQUE INDEX ux_employees_email_lower ON employees (lower(email));
CREATE INDEX ix_employees_department_id ON employees (department_id);
CREATE INDEX ix_employees_last_first ON employees (lower(last_name), lower(first_name));
CREATE UNIQUE INDEX ux_app_users_email_lower ON app_users (lower(email));
CREATE UNIQUE INDEX ux_app_users_google_subject ON app_users (google_subject)
    WHERE google_subject IS NOT NULL;

INSERT INTO departments (name, capacity) VALUES
    ('Administration', 25),
    ('Human Resources', 20),
    ('Accounts', 25),
    ('Computer Science', 60),
    ('Estate', 15),
    ('Outreach', 20)
ON CONFLICT (name) DO NOTHING;
