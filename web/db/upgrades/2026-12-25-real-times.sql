-- The real times beside those of a phone whose clock was wrong, for app 1.2.3.
-- Only adds empty columns and an index. Nothing that was saved changes. Run it once, before the website that needs it. Running it again changes nothing.
ALTER TABLE shifts ADD COLUMN IF NOT EXISTS true_started_at BIGINT NULL COMMENT 'The real start, when the clock of the phone was wrong. From app 1.2.3.';
ALTER TABLE shifts ADD COLUMN IF NOT EXISTS true_ended_at BIGINT NULL COMMENT 'As above: the real end';
ALTER TABLE points ADD COLUMN IF NOT EXISTS true_at BIGINT NULL COMMENT 'The real time, when the clock of the phone was wrong. From app 1.2.3.';
ALTER TABLE points ADD INDEX IF NOT EXISTS points_true (rider_id, true_at);
