-- Existing rides have no recorded type. Preserve them without guessing from titles.
ALTER TABLE lobby_rides ADD COLUMN ride_type TEXT
  CHECK (ride_type IN ('TALENT', 'RACE', 'EXPLORE'));
ALTER TABLE lobby_rides ADD COLUMN dungeon_id INTEGER
  CHECK (dungeon_id IS NULL OR (ride_type IS NOT NULL AND ride_type IN ('TALENT', 'RACE') AND dungeon_id > 0));
