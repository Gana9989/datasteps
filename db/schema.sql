-- Run once in an empty DataSteps database on MySQL 8.
CREATE TABLE ds_users (
  id CHAR(36) PRIMARY KEY,
  access_hash CHAR(64) NOT NULL UNIQUE,
  goal TINYINT UNSIGNED NOT NULL DEFAULT 1,
  goal_at BIGINT UNSIGNED NOT NULL DEFAULT 0,
  daily JSON,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;
CREATE TABLE ds_lessons (
  id VARCHAR(80) PRIMARY KEY,
  module VARCHAR(80) NOT NULL,
  title VARCHAR(180) NOT NULL
) ENGINE=InnoDB;
CREATE TABLE ds_progress (
  user_id CHAR(36) NOT NULL,
  lesson_id VARCHAR(80) NOT NULL,
  step TINYINT UNSIGNED NOT NULL,
  visited JSON NOT NULL,
  complete BOOLEAN NOT NULL,
  touched BIGINT UNSIGNED NOT NULL,
  review JSON,
  PRIMARY KEY (user_id, lesson_id),
  FOREIGN KEY (user_id) REFERENCES ds_users(id),
  FOREIGN KEY (lesson_id) REFERENCES ds_lessons(id)
) ENGINE=InnoDB;
CREATE TABLE ds_attempts (
  user_id CHAR(36) NOT NULL,
  id CHAR(36) NOT NULL,
  lesson_id VARCHAR(80) NOT NULL,
  task TINYINT UNSIGNED NOT NULL,
  passed BOOLEAN NOT NULL,
  attempted_at BIGINT UNSIGNED NOT NULL,
  local_day INT NOT NULL,
  PRIMARY KEY (user_id,id),
  INDEX chronological(user_id,attempted_at),
  FOREIGN KEY (user_id) REFERENCES ds_users(id),
  FOREIGN KEY (lesson_id) REFERENCES ds_lessons(id)
) ENGINE=InnoDB;
CREATE TABLE ds_achievements (
  user_id CHAR(36) NOT NULL,
  badge VARCHAR(40) NOT NULL,
  earned_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY(user_id,badge),
  FOREIGN KEY (user_id) REFERENCES ds_users(id)
) ENGINE=InnoDB;
CREATE TABLE ds_quota (
  bucket CHAR(64) PRIMARY KEY,
  hits INT UNSIGNED NOT NULL,
  expires BIGINT NOT NULL,
  INDEX expiry(expires)
) ENGINE=InnoDB;
