-- Remove only marks a rider as removed. Their rides stay, and their name can be used again.
-- Adds a column and swaps one index. Nothing that was saved changes. Run it once, before the website that needs it. Until that website is live, Remove still deletes, so nobody should use it. Running it again changes nothing.
ALTER TABLE riders ADD COLUMN IF NOT EXISTS removed_at BIGINT NOT NULL DEFAULT 0 COMMENT 'When the owner removed the rider, 0 for never. Removed riders are hidden, and everything about them is kept.';
CREATE UNIQUE INDEX IF NOT EXISTS riders_present_name ON riders (team_id, name, removed_at);
ALTER TABLE riders DROP INDEX IF EXISTS riders_name;
