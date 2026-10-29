CREATE TABLE public.hme_sso_states (
  state_hash text PRIMARY KEY,
  expires_at timestamptz NOT NULL
);
GRANT ALL ON public.hme_sso_states TO service_role;
ALTER TABLE public.hme_sso_states ENABLE ROW LEVEL SECURITY;
COMMENT ON TABLE public.hme_sso_states IS 'Hashed, one-use login requests bind HME callbacks to the initiating browser.';