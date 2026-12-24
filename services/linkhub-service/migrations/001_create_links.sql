CREATE SCHEMA IF NOT EXISTS linkhub;

CREATE TABLE IF NOT EXISTS linkhub.links (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  label TEXT NOT NULL CHECK (char_length(label) BETWEEN 1 AND 60),
  url TEXT NOT NULL,
  position INTEGER NOT NULL CHECK (position >= 0),
  hidden BOOLEAN NOT NULL DEFAULT FALSE,
  CONSTRAINT links_position_unique UNIQUE (position) DEFERRABLE INITIALLY DEFERRED
);
