-- Lets an owner choose a base, and keeps what app 1.2.1 senses with each position.
-- Keeps all data. The website from before keeps working. Run it before the deploy. Safe to run twice.
ALTER TABLE teams ADD COLUMN IF NOT EXISTS base_lat DOUBLE NULL COMMENT 'Where riders work from, if the owner chose a place. Only the owner sees it.';
ALTER TABLE teams ADD COLUMN IF NOT EXISTS base_lng DOUBLE NULL COMMENT 'As above: longitude';
ALTER TABLE points ADD COLUMN IF NOT EXISTS cadence FLOAT NULL COMMENT 'Steps a second felt by the movement sensor, 0 for none. From app 1.2.1.';
ALTER TABLE points ADD COLUMN IF NOT EXISTS shake FLOAT NULL COMMENT 'How strongly the phone shook, in m/s2. From app 1.2.1.';
ALTER TABLE points ADD COLUMN IF NOT EXISTS charging TINYINT NULL COMMENT '1 while the phone was charging. From app 1.2.1.';
ALTER TABLE points ADD COLUMN IF NOT EXISTS satellites SMALLINT NULL COMMENT 'Satellites used for the position. From app 1.2.1.';
ALTER TABLE points ADD COLUMN IF NOT EXISTS awake_ms BIGINT NULL COMMENT 'Milliseconds since the phone was switched on, a counter nobody can set. From app 1.2.1.';
ALTER TABLE points ADD COLUMN IF NOT EXISTS boot INT NULL COMMENT 'Counts how often the phone was switched on, so counters of one boot belong together. From app 1.2.1.';
ALTER TABLE points ADD COLUMN IF NOT EXISTS booted_by BIGINT NULL COMMENT 'When the phone was switched on, at the latest, by the server clock. The earliest of a boot is the best. From app 1.2.1.';
