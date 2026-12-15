CREATE TABLE IF NOT EXISTS typing_totals (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  words INTEGER NOT NULL DEFAULT 0,
  letters INTEGER NOT NULL DEFAULT 0,
  key_presses INTEGER NOT NULL DEFAULT 0,
  tests_tracked INTEGER NOT NULL DEFAULT 0,
  tracked_since TEXT,
  last_test_at INTEGER
);

INSERT OR IGNORE INTO typing_totals
  (id, words, letters, key_presses, tests_tracked, tracked_since, last_test_at)
VALUES (1, 0, 0, 0, 0, NULL, NULL);

CREATE TABLE IF NOT EXISTS typing_tests (
  test_id TEXT PRIMARY KEY,
  timestamp INTEGER NOT NULL,
  date_utc TEXT NOT NULL,
  words INTEGER NOT NULL,
  letters INTEGER NOT NULL,
  key_presses INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_typing_tests_date ON typing_tests(date_utc);

CREATE TABLE IF NOT EXISTS activity_baseline (
  date_utc TEXT PRIMARY KEY,
  api_tests_at_start INTEGER NOT NULL DEFAULT 0
);
