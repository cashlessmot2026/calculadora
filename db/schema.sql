CREATE TABLE IF NOT EXISTS quotes (
  space TEXT NOT NULL,
  id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  data TEXT NOT NULL,
  PRIMARY KEY (space, id)
);
