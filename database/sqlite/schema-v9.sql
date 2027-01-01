-- Activity database identity and immutable profile binding — schema v9.
-- This table stores the profile identity encoded by the dedicated SQLite filename.
CREATE TABLE IF NOT EXISTS bakry_business_profile (
  id INTEGER PRIMARY KEY NOT NULL CHECK (id = 1),
  profile_id TEXT NOT NULL UNIQUE CHECK (length(profile_id) BETWEEN 3 AND 100),
  activities_json TEXT NOT NULL CHECK (json_valid(activities_json) AND json_type(activities_json) = 'array'),
  sale_mode TEXT NOT NULL CHECK (sale_mode IN ('cashier','installment')),
  database_name TEXT NOT NULL UNIQUE CHECK (length(database_name) BETWEEN 16 AND 100),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
