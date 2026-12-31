-- Opt-in listings only. No guild events are copied into the public directory.
CREATE TABLE lobby_rides (
  code TEXT PRIMARY KEY NOT NULL,
  owner_id INTEGER NOT NULL,
  title TEXT NOT NULL,
  host TEXT NOT NULL,
  departure INTEGER NOT NULL,
  capacity INTEGER NOT NULL
);
CREATE INDEX lobby_upcoming ON lobby_rides(departure, code);
CREATE INDEX lobby_owner ON lobby_rides(owner_id);
CREATE TABLE lobby_guests (
  ride TEXT NOT NULL REFERENCES lobby_rides(code) ON DELETE CASCADE,
  user_id INTEGER NOT NULL,
  nickname TEXT NOT NULL,
  PRIMARY KEY (ride, user_id)
);
CREATE INDEX lobby_member ON lobby_guests(user_id);
