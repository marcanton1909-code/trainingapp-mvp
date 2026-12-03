CREATE TABLE IF NOT EXISTS master50_profiles (
  user_id TEXT PRIMARY KEY NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  age_band TEXT NOT NULL CHECK (age_band IN ('50-59', '60-69', '70-79', '80+')),
  experience TEXT NOT NULL CHECK (experience IN ('starting', 'returning', 'regular')),
  goal TEXT NOT NULL CHECK (goal IN ('fitness', '5k', '10k', 'half', 'marathon')),
  days_per_week INTEGER NOT NULL CHECK (
    typeof(days_per_week) = 'integer' AND days_per_week BETWEEN 1 AND 7
  ),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
