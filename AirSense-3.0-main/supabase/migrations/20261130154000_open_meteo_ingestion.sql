/*
# Open-Meteo Ingestion Indexes, Units & Anon Read Policies

1. Unique upsert indexes on (city, observed_at, data_source) for:
   - aqi_observations
   - weather_observations
   - methane_observations (adds nullable `city` and allows NULL `methane_index`
     so real Open-Meteo NULL values can be stored without inventing numbers)

2. Unit documentation comment on aqi_observations.co (µg/m³).

3. Public read-only (SELECT) RLS policies for `anon`:
   - aqi_observations: all rows
   - weather_observations: all rows
   - methane_observations: ONLY rows where data_source = 'open-meteo'
     (user_uploaded and other rows remain authenticated-only)
   - No INSERT, UPDATE, or DELETE granted to `anon`.
*/

-- ============================================================
-- 1. UNIQUE UPSERT INDEXES
-- ============================================================
CREATE UNIQUE INDEX IF NOT EXISTS uq_aqi_city_observed_source
  ON aqi_observations (city, observed_at, data_source);

CREATE UNIQUE INDEX IF NOT EXISTS uq_weather_city_observed_source
  ON weather_observations (city, observed_at, data_source);

ALTER TABLE methane_observations
  ADD COLUMN IF NOT EXISTS city text;

ALTER TABLE methane_observations
  ALTER COLUMN methane_index DROP NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_methane_city_observed_source
  ON methane_observations (city, observed_at, data_source);

-- ============================================================
-- 2. UNIT COMMENT ON aqi_observations.co
-- ============================================================
COMMENT ON COLUMN aqi_observations.co IS
  'Carbon monoxide concentration in µg/m³ (converted once to mg/m³ inside calculateCpcbAqi).';

-- ============================================================
-- 3. ANON SELECT-ONLY POLICIES
-- ============================================================
DROP POLICY IF EXISTS "read_aqi_anon" ON aqi_observations;
CREATE POLICY "read_aqi_anon" ON aqi_observations FOR SELECT
  TO anon USING (true);

DROP POLICY IF EXISTS "read_weather_anon" ON weather_observations;
CREATE POLICY "read_weather_anon" ON weather_observations FOR SELECT
  TO anon USING (true);

DROP POLICY IF EXISTS "read_open_meteo_methane_anon" ON methane_observations;
CREATE POLICY "read_open_meteo_methane_anon" ON methane_observations FOR SELECT
  TO anon USING (data_source = 'open-meteo');
