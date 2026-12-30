-- What the phone told last: its contact with the server, whether location is on, and the settings the app needs.
-- Only adds empty columns. Nothing that was saved changes. Run it once, before the website that needs it. Running it again changes nothing.
ALTER TABLE riders ADD COLUMN IF NOT EXISTS contact_at BIGINT NULL COMMENT 'When the phone last reached the server, by the clock of the server';
ALTER TABLE riders ADD COLUMN IF NOT EXISTS location_at BIGINT NULL COMMENT 'When the phone last told whether location is on, by its own clock';
ALTER TABLE riders ADD COLUMN IF NOT EXISTS location_on TINYINT NULL COMMENT 'What it told: 1 on, 0 off';
ALTER TABLE riders ADD COLUMN IF NOT EXISTS setup_at BIGINT NULL COMMENT 'When the phone last told its settings, by its own clock';
ALTER TABLE riders ADD COLUMN IF NOT EXISTS setup VARCHAR(500) NULL COMMENT 'The settings the app needs, JSON: location, battery, notifications, automatic start. Never a place.';
