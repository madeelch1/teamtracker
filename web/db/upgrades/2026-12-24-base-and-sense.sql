-- Lets an owner choose a base, and keeps what app 1.2.1 senses with each position.
-- Keeps all data. The website from before keeps working. Run it before the deploy. Safe to run twice.
ALTER TABLE teams ADD COLUMN IF NOT EXISTS base_lat DOUBLE NULL COMMENT 'Where riders work from, if the owner chose a place. Only the owner sees it.';
ALTER TABLE teams ADD COLUMN IF NOT EXISTS base_lng DOUBLE NULL COMMENT 'As above: longitude';
ALTER TABLE points ADD COLUMN IF NOT EXISTS cadence FLOAT NULL COMMENT 'Steps a second felt by the movement sensor, 0 for none. From app 1.2.1.';
ALTER TABLE points ADD COLUMN IF NOT EXISTS shake FLOAT NULL COMMENT 'How strongly the phone shook, in m/s2. From app 1.2.1.';
ALTER TABLE points ADD COLUMN IF NOT EXISTS charging TINYINT NULL COMMENT '1 while the phone was charging. From app 1.2.1.';
ALTER TABLE points ADD COLUMN IF NOT EXISTS satellites SMALLINT NULL COMMENT 'Satellites used for the position. From app 1.2.1.';
ALTER TABLE points ADD COLUMN IF NOT EXISTS clock_ahead_s INT NULL COMMENT 'Seconds the phone clock was ahead of the real time, below 0 when behind. From app 1.2.1.';
