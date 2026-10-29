CREATE TABLE public.hme_identities (
  miner_id uuid PRIMARY KEY,
  user_id uuid NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.hme_identities TO service_role;
ALTER TABLE public.hme_identities ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.hme_sso_nonces (
  nonce text PRIMARY KEY,
  expires_at timestamptz NOT NULL
);
GRANT ALL ON public.hme_sso_nonces TO service_role;
ALTER TABLE public.hme_sso_nonces ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.hme_sso_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  miner_id uuid NOT NULL,
  user_id uuid NOT NULL,
  email text NOT NULL,
  expires_at timestamptz NOT NULL
);
GRANT ALL ON public.hme_sso_links TO service_role;
ALTER TABLE public.hme_sso_links ENABLE ROW LEVEL SECURITY;
COMMENT ON TABLE public.hme_sso_links IS 'Short-lived verified HME tickets awaiting proof of existing local account ownership; server access only.';