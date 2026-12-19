-- Team Tracker tables. Times are milliseconds since 1970 (UTC).
-- Trips, stops and distance are not stored. They are calculated from points.

CREATE TABLE IF NOT EXISTS teams (
  id INT NOT NULL PRIMARY KEY COMMENT 'Always 1 for the hackathon',
  name VARCHAR(60) NOT NULL COMMENT 'Shown on the dashboard and in the app',
  code VARCHAR(12) NOT NULL COMMENT 'Team code riders type when joining'
) COMMENT='The team being tracked';

CREATE TABLE IF NOT EXISTS riders (
  id CHAR(36) NOT NULL PRIMARY KEY COMMENT 'Random ID',
  team_id INT NOT NULL COMMENT 'Team the rider belongs to',
  name VARCHAR(30) COLLATE utf8mb4_general_ci NOT NULL COMMENT 'Code name, never a real name',
  code_hash CHAR(64) NULL COMMENT 'Scrambled rider code. Empty once used.',
  token_hash CHAR(64) NULL COMMENT 'Scrambled secret of the phone that joined',
  last_seen_at BIGINT NULL COMMENT 'Time of the newest point',
  last_lat DOUBLE NULL COMMENT 'Latitude of the newest point',
  last_lng DOUBLE NULL COMMENT 'Longitude of the newest point',
  UNIQUE KEY riders_name (team_id, name),
  UNIQUE KEY riders_code (code_hash),
  UNIQUE KEY riders_token (token_hash),
  CONSTRAINT riders_team FOREIGN KEY (team_id) REFERENCES teams (id)
) COMMENT='People being tracked, one phone each';

CREATE TABLE IF NOT EXISTS shifts (
  id CHAR(36) NOT NULL PRIMARY KEY COMMENT 'Made on the phone, so a repeated upload is harmless',
  rider_id CHAR(36) NOT NULL COMMENT 'Who was on duty',
  started_at BIGINT NOT NULL COMMENT 'Start duty tapped',
  ended_at BIGINT NULL COMMENT 'End duty tapped. Empty while on duty.',
  KEY shifts_rider (rider_id, started_at),
  CONSTRAINT shifts_rider_fk FOREIGN KEY (rider_id) REFERENCES riders (id) ON DELETE CASCADE
) COMMENT='One row per Start duty to End duty';

CREATE TABLE IF NOT EXISTS points (
  rider_id CHAR(36) NOT NULL COMMENT 'Who was there',
  recorded_at BIGINT NOT NULL COMMENT 'When the phone recorded it, not when it was uploaded',
  id CHAR(36) NOT NULL COMMENT 'Made on the phone, so a repeated upload is harmless',
  shift_id CHAR(36) NOT NULL COMMENT 'Shift it belongs to. Not enforced, so a late shift cannot block points.',
  lat DOUBLE NOT NULL COMMENT 'Latitude',
  lng DOUBLE NOT NULL COMMENT 'Longitude',
  accuracy FLOAT NULL COMMENT 'GPS accuracy in metres',
  speed FLOAT NULL COMMENT 'Speed in metres per second',
  PRIMARY KEY (rider_id, recorded_at, id),
  CONSTRAINT points_rider_fk FOREIGN KEY (rider_id) REFERENCES riders (id) ON DELETE CASCADE
) COMMENT='GPS points, about four a minute while moving';

CREATE TABLE IF NOT EXISTS failed_attempts (
  id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  who CHAR(64) NOT NULL COMMENT 'Scrambled network address, never the address itself',
  at BIGINT NOT NULL COMMENT 'When the wrong code or password was entered',
  KEY failed_attempts_who (who, at)
) COMMENT='Wrong codes and passwords, kept for one day to stop guessing';
