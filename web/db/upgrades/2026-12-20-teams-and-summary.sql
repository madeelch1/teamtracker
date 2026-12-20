-- Lets an owner have several teams, and keeps each shift's totals for the summary.
-- Keeps all data. The website from before keeps working. Safe to run twice: run it again after the deploy,
-- so anyone who signed up in between is linked to their team.
ALTER TABLE teams ADD COLUMN IF NOT EXISTS owner_id CHAR(36) NULL COMMENT 'Who owns the team. An owner can have several.';
CREATE INDEX IF NOT EXISTS teams_owner ON teams (owner_id);
ALTER TABLE shifts ADD COLUMN IF NOT EXISTS distance_m DOUBLE NULL COMMENT 'Worked out from the points for the summary. Emptied when more points arrive.';
ALTER TABLE shifts ADD COLUMN IF NOT EXISTS riding_ms BIGINT NULL COMMENT 'As above: time riding';
ALTER TABLE shifts ADD COLUMN IF NOT EXISTS stop_ms BIGINT NULL COMMENT 'As above: time stopped';
ALTER TABLE shifts ADD COLUMN IF NOT EXISTS stops INT NULL COMMENT 'As above: number of stops';
UPDATE teams t JOIN owners o ON o.team_id = t.id SET t.owner_id = o.id WHERE t.owner_id IS NULL;
