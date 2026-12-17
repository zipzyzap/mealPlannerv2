-- ---------------------------------------------------------------
-- 0001: household settings, stored as a single typed row
-- ---------------------------------------------------------------

-- one row only: the CHECK on id makes a second row impossible
CREATE TABLE household_settings
(
    id INTEGER PRIMARY KEY CHECK (id = 1),

    -- IANA time zone name (America/Chicago); decides what "today" means for the plan
    time_zone TEXT NOT NULL CHECK (length(time_zone) BETWEEN 1 AND 64),

    -- servings every planned meal starts at; a single meal can still be changed (a hosted dinner)
    default_servings INTEGER NOT NULL CHECK (default_servings BETWEEN 1 AND 50),

    -- when the row last changed, as UTC ISO 8601 text
    updated_at TEXT NOT NULL
) STRICT;

-- starting values for a new install, changed from the settings page
INSERT INTO household_settings (id, time_zone, default_servings, updated_at)
VALUES (1, 'UTC', 4, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'));
