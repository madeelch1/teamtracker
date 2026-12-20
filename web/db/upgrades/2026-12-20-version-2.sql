-- Upgrades a version 1 database to version 2. Keeps every rider, code and journey.
-- Version 1 of the website and app keep working after this. Safe to run twice.
-- Afterwards, run schema.sql, which adds the new owners and shares tables.
ALTER TABLE teams ADD COLUMN IF NOT EXISTS is_public TINYINT NOT NULL DEFAULT 0 COMMENT '1 for the one team shown on /demo';
ALTER TABLE teams ADD COLUMN IF NOT EXISTS claim_email VARCHAR(255) NULL COMMENT 'Google address that gets this team when it first signs in. Then emptied.';
ALTER TABLE teams ADD UNIQUE INDEX IF NOT EXISTS teams_code (code);
ALTER TABLE riders ADD COLUMN IF NOT EXISTS code_sealed VARCHAR(100) NULL COMMENT 'Encrypted rider code, so the owner can see it';
ALTER TABLE shifts ADD COLUMN IF NOT EXISTS kind VARCHAR(5) NOT NULL DEFAULT 'work' COMMENT 'work or break';
