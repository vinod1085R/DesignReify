-- Many-to-many assignments between projects and approved proprietor users.
CREATE TABLE IF NOT EXISTS project_proprietors (
    project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    PRIMARY KEY (project_id, user_id)
);
CREATE INDEX IF NOT EXISTS ix_project_proprietors_user_id
    ON project_proprietors(user_id);
