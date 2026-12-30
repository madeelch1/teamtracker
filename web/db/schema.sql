-- Team Tracker tables. Times are milliseconds since 1970 (UTC).
-- Trips and stops are calculated from points. Each shift keeps its totals, so the summary is quick.

CREATE TABLE IF NOT EXISTS teams (
  id INT NOT NULL PRIMARY KEY COMMENT 'Random number',
  name VARCHAR(60) NOT NULL COMMENT 'Shown on the dashboard and in the app',
  code VARCHAR(12) NOT NULL COMMENT 'Team code riders type when joining',
  is_public TINYINT NOT NULL DEFAULT 0 COMMENT 'Not used since 30 December 2026: the demo has made-up rides only',
  owner_id CHAR(36) NULL COMMENT 'Who owns the team. An owner can have several.',
  base_lat DOUBLE NULL COMMENT 'Where riders work from, if the owner chose a place. Only the owner sees it.',
  base_lng DOUBLE NULL COMMENT 'As above: longitude',
  auto_start TINYINT NOT NULL DEFAULT 0 COMMENT '1 when duty may start by itself as a rider drives. Each rider must also agree in the app.',
  claim_email VARCHAR(255) NULL COMMENT 'Google address that gets this team when it first signs in. Then emptied.',
  UNIQUE KEY teams_code (code),
  KEY teams_owner (owner_id)
) COMMENT='A team of riders';

CREATE TABLE IF NOT EXISTS owners (
  id CHAR(36) NOT NULL PRIMARY KEY COMMENT 'Random ID',
  google_sub VARCHAR(64) NOT NULL COMMENT 'Google account number',
  email VARCHAR(255) NOT NULL COMMENT 'Shown to the owner, so they know which account is signed in',
  team_id INT NOT NULL COMMENT 'The team they opened last',
  UNIQUE KEY owners_google (google_sub),
  UNIQUE KEY owners_team (team_id),
  CONSTRAINT owners_team_fk FOREIGN KEY (team_id) REFERENCES teams (id)
) COMMENT='People who sign in with Google';

CREATE TABLE IF NOT EXISTS riders (
  id CHAR(36) NOT NULL PRIMARY KEY COMMENT 'Random ID',
  team_id INT NOT NULL COMMENT 'Team the rider belongs to',
  name VARCHAR(30) COLLATE utf8mb4_general_ci NOT NULL COMMENT 'Code name, never a real name',
  code_hash CHAR(64) NULL COMMENT 'Scrambled rider code, to check what is typed',
  code_sealed VARCHAR(100) NULL COMMENT 'Encrypted rider code, so the owner can see it',
  token_hash CHAR(64) NULL COMMENT 'Scrambled secret of the phone that joined',
  last_seen_at BIGINT NULL COMMENT 'Time of the newest point',
  last_lat DOUBLE NULL COMMENT 'Latitude of the newest point',
  last_lng DOUBLE NULL COMMENT 'Longitude of the newest point',
  duty_from SMALLINT NOT NULL DEFAULT 420 COMMENT 'Duty may start by itself from this minute of the day, by the clock of the phone',
  duty_to SMALLINT NOT NULL DEFAULT 1320 COMMENT 'Until this minute of the day. Smaller than duty_from for a night shift.',
  watched_at BIGINT NULL COMMENT 'When the owner last had this rider open, so the phone sends more often',
  contact_at BIGINT NULL COMMENT 'When the phone last reached the server, by the clock of the server',
  location_at BIGINT NULL COMMENT 'When the phone last told whether location is on, by its own clock',
  location_on TINYINT NULL COMMENT 'What it told: 1 on, 0 off',
  setup_at BIGINT NULL COMMENT 'When the phone last told its settings, by its own clock',
  setup VARCHAR(500) NULL COMMENT 'The settings the app needs, JSON: location, battery, notifications, automatic start. Never a place.',
  removed_at BIGINT NOT NULL DEFAULT 0 COMMENT 'When the owner removed the rider, 0 for never. Removed riders are hidden, and everything about them is kept.',
  UNIQUE KEY riders_present_name (team_id, name, removed_at),
  UNIQUE KEY riders_code (code_hash),
  UNIQUE KEY riders_token (token_hash),
  CONSTRAINT riders_team FOREIGN KEY (team_id) REFERENCES teams (id)
) COMMENT='People being tracked, one phone each';

CREATE TABLE IF NOT EXISTS shifts (
  id CHAR(36) NOT NULL PRIMARY KEY COMMENT 'Made on the phone, so a repeated upload is harmless',
  rider_id CHAR(36) NOT NULL COMMENT 'Who was on duty',
  kind VARCHAR(5) NOT NULL DEFAULT 'work' COMMENT 'work or break',
  started_at BIGINT NOT NULL COMMENT 'Start duty, Break or Resume tapped',
  ended_at BIGINT NULL COMMENT 'Break, Resume or End duty tapped. Empty while it goes on.',
  true_started_at BIGINT NULL COMMENT 'The real start, when the clock of the phone was wrong. From app 1.2.3.',
  true_ended_at BIGINT NULL COMMENT 'As above: the real end',
  distance_m DOUBLE NULL COMMENT 'Worked out from the points for the summary. Emptied when more points arrive.',
  riding_ms BIGINT NULL COMMENT 'As above: time riding',
  stop_ms BIGINT NULL COMMENT 'As above: time stopped',
  stops INT NULL COMMENT 'As above: number of stops',
  KEY shifts_rider (rider_id, started_at),
  CONSTRAINT shifts_rider_fk FOREIGN KEY (rider_id) REFERENCES riders (id) ON DELETE CASCADE
) COMMENT='Time on duty: one row per stretch of work or break';

CREATE TABLE IF NOT EXISTS points (
  rider_id CHAR(36) NOT NULL COMMENT 'Who was there',
  recorded_at BIGINT NOT NULL COMMENT 'When the phone recorded it, not when it was uploaded',
  id CHAR(36) NOT NULL COMMENT 'Made on the phone, so a repeated upload is harmless',
  shift_id CHAR(36) NOT NULL COMMENT 'Shift it belongs to. Not enforced, so a late shift cannot block points.',
  lat DOUBLE NOT NULL COMMENT 'Latitude',
  lng DOUBLE NOT NULL COMMENT 'Longitude',
  accuracy FLOAT NULL COMMENT 'GPS accuracy in metres',
  speed FLOAT NULL COMMENT 'Speed in metres per second',
  cadence FLOAT NULL COMMENT 'Steps a second felt by the movement sensor, 0 for none. From app 1.2.1.',
  shake FLOAT NULL COMMENT 'How strongly the phone shook, in m/s2. From app 1.2.1.',
  charging TINYINT NULL COMMENT '1 while the phone was charging. From app 1.2.1.',
  satellites SMALLINT NULL COMMENT 'Satellites used for the position. From app 1.2.1.',
  awake_ms BIGINT NULL COMMENT 'Milliseconds since the phone was switched on, a counter nobody can set. From app 1.2.1.',
  boot INT NULL COMMENT 'Counts how often the phone was switched on, so counters of one boot belong together. From app 1.2.1.',
  booted_by BIGINT NULL COMMENT 'When the phone was switched on, at the latest, by the server clock. The earliest of a boot is the best. From app 1.2.1.',
  true_at BIGINT NULL COMMENT 'The real time, when the clock of the phone was wrong. From app 1.2.3.',
  PRIMARY KEY (rider_id, recorded_at, id),
  KEY points_true (rider_id, true_at),
  CONSTRAINT points_rider_fk FOREIGN KEY (rider_id) REFERENCES riders (id) ON DELETE CASCADE
) COMMENT='GPS points, about four a minute while moving';

CREATE TABLE IF NOT EXISTS shares (
  token_hash CHAR(64) NOT NULL PRIMARY KEY COMMENT 'Scrambled secret from the shared link',
  rider_id CHAR(36) NOT NULL COMMENT 'Whose live location is shared',
  expires_at BIGINT NOT NULL COMMENT 'When the link ends, 4 hours after it was made',
  KEY shares_rider (rider_id, expires_at),
  CONSTRAINT shares_rider_fk FOREIGN KEY (rider_id) REFERENCES riders (id) ON DELETE CASCADE
) COMMENT='Live location links made by an owner';

CREATE TABLE IF NOT EXISTS failed_attempts (
  id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  who CHAR(64) NOT NULL COMMENT 'Scrambled network address, never the address itself',
  at BIGINT NOT NULL COMMENT 'When the wrong code or password was entered',
  KEY failed_attempts_who (who, at)
) COMMENT='Wrong codes and passwords, kept for one day to stop guessing';

CREATE TABLE IF NOT EXISTS phone_logs (
  rider_id CHAR(36) NOT NULL COMMENT 'Whose phone',
  at BIGINT NOT NULL COMMENT 'When it happened, by the clock of the phone',
  id CHAR(36) NOT NULL COMMENT 'Made on the phone, so a repeated upload is harmless',
  kind VARCHAR(30) NOT NULL COMMENT 'Such as start, stopped or battery',
  detail VARCHAR(500) NOT NULL COMMENT 'JSON. Never a place.',
  PRIMARY KEY (rider_id, at, id),
  CONSTRAINT phone_logs_rider_fk FOREIGN KEY (rider_id) REFERENCES riders (id) ON DELETE CASCADE
) COMMENT='How the app ran on the phone: start-up time, battery, why it stopped. Older than 30 days is deleted when newer ones arrive.';
