-- Reference departments for the Department dropdown used by Employee CRUD.
-- Department CRUD belongs to Use Case 4.1 and is intentionally outside this module.
INSERT INTO departments (name, capacity) VALUES
    ('Administration', 25),
    ('Human Resources', 20),
    ('Accounts', 25),
    ('Computer Science', 60),
    ('Estate', 15),
    ('Outreach', 20)
ON CONFLICT (name) DO NOTHING;

-- Development login users are seeded by DevelopmentDataInitializer only when
-- SPRING_PROFILES_ACTIVE=dev. Do not use the demo credentials in production.
