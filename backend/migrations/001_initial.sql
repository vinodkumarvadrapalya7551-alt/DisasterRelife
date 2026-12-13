CREATE TABLE IF NOT EXISTS shelters (
  id uuid PRIMARY KEY,
  name text NOT NULL,
  node_id text NOT NULL,
  lat double precision NOT NULL,
  lng double precision NOT NULL,
  beds_total integer NOT NULL CHECK (beds_total >= 0),
  beds_used integer NOT NULL DEFAULT 0 CHECK (beds_used BETWEEN 0 AND beds_total),
  food_packets integer NOT NULL DEFAULT 0 CHECK (food_packets >= 0),
  medical_kits integer NOT NULL DEFAULT 0 CHECK (medical_kits >= 0),
  is_open boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS hazards (
  id uuid PRIMARY KEY,
  category text NOT NULL CHECK (category IN ('waterlogging', 'blocked_bridge', 'power_line', 'other')),
  severity text NOT NULL CHECK (severity IN ('low', 'medium', 'high')),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'rejected', 'cleared')),
  edge_id text,
  lat double precision NOT NULL,
  lng double precision NOT NULL,
  note text,
  reported_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS hazards_created_at_idx ON hazards (created_at DESC);
CREATE INDEX IF NOT EXISTS hazards_reporter_created_idx ON hazards (reported_by, created_at DESC);

CREATE TABLE IF NOT EXISTS contacts (
  id serial PRIMARY KEY,
  name text NOT NULL,
  phone text NOT NULL
);

CREATE TABLE IF NOT EXISTS staff_users (
  id uuid PRIMARY KEY,
  email text NOT NULL UNIQUE,
  password_hash text NOT NULL,
  role text NOT NULL CHECK (role IN ('verifier', 'shelter_admin')),
  shelter_id uuid REFERENCES shelters(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((role = 'verifier' AND shelter_id IS NULL) OR role = 'shelter_admin')
);

CREATE TABLE IF NOT EXISTS audit_log (
  id bigserial PRIMARY KEY,
  actor uuid,
  action text NOT NULL,
  target uuid,
  at timestamptz NOT NULL DEFAULT now()
);
