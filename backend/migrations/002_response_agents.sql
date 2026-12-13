CREATE TABLE IF NOT EXISTS response_briefs (
  id uuid PRIMARY KEY,
  created_by uuid NOT NULL REFERENCES staff_users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  reviewed_by uuid REFERENCES staff_users(id),
  reviewed_at timestamptz,
  review_decision text CHECK (review_decision IN ('reviewed', 'dismissed')),
  status text NOT NULL DEFAULT 'pending_review'
    CHECK (status IN ('pending_review', 'reviewed', 'dismissed')),
  provider text NOT NULL,
  model text NOT NULL,
  evidence jsonb NOT NULL,
  decision jsonb NOT NULL,
  ai_brief jsonb NOT NULL
);

CREATE INDEX IF NOT EXISTS response_briefs_created_at_idx
  ON response_briefs (created_at DESC);
