-- Duty hours, automatic start, live watching and phone logs, for app 1.2.2.
-- Keeps all data. The website from before keeps working. Run it before the deploy. Safe to run twice.
ALTER TABLE teams ADD COLUMN IF NOT EXISTS auto_start TINYINT NOT NULL DEFAULT 0 COMMENT '1 when duty may start by itself as a rider drives. Each rider must also agree in the app.';
ALTER TABLE riders ADD COLUMN IF NOT EXISTS duty_from SMALLINT NOT NULL DEFAULT 420 COMMENT 'Duty may start by itself from this minute of the day, by the clock of the phone';
ALTER TABLE riders ADD COLUMN IF NOT EXISTS duty_to SMALLINT NOT NULL DEFAULT 1320 COMMENT 'Until this minute of the day. Smaller than duty_from for a night shift.';
ALTER TABLE riders ADD COLUMN IF NOT EXISTS watched_at BIGINT NULL COMMENT 'When the owner last had this rider open, so the phone sends more often';
CREATE TABLE IF NOT EXISTS phone_logs (
  rider_id CHAR(36) NOT NULL COMMENT 'Whose phone',
  at BIGINT NOT NULL COMMENT 'When it happened, by the clock of the phone',
  id CHAR(36) NOT NULL COMMENT 'Made on the phone, so a repeated upload is harmless',
  kind VARCHAR(30) NOT NULL COMMENT 'Such as start, stopped or battery',
  detail VARCHAR(500) NOT NULL COMMENT 'JSON. Never a place.',
  PRIMARY KEY (rider_id, at, id),
  CONSTRAINT phone_logs_rider_fk FOREIGN KEY (rider_id) REFERENCES riders (id) ON DELETE CASCADE
) COMMENT='How the app ran on the phone: start-up time, battery, why it stopped. Older than 30 days is deleted when newer ones arrive.';
