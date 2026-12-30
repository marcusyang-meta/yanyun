-- Account-synced graduation plans (Companion 毕业测算方案). Until
-- now plans lived only in the Companion's localStorage, so they
-- vanished with the machine and never followed the account — the
-- same gap the gear library closed by storing per account. One row
-- per saved plan, owned by user_id; payload carries the pasted
-- affix text, the three rates and the last result snapshot as JSON
-- (the same payload shape the gear library uses). Primary keys are
-- typed public IDs (type code 33, see docs/ID_SYSTEM.md).
CREATE TABLE user_graduation_plans (
  id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL,
  name TEXT NOT NULL DEFAULT '',
  sect_slug TEXT NOT NULL DEFAULT '',
  payload TEXT NOT NULL DEFAULT '{}',
  created_at INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX idx_user_graduation_plans_owner ON user_graduation_plans (user_id);
