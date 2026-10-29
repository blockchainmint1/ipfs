ALTER TABLE public.api_keys ADD COLUMN access_mode text NOT NULL DEFAULT 'upload';
ALTER TABLE public.api_keys ADD CONSTRAINT api_keys_access_mode_check CHECK (access_mode IN ('download', 'upload'));
ALTER TABLE public.api_keys ALTER COLUMN access_mode SET DEFAULT 'download';
COMMENT ON COLUMN public.api_keys.access_mode IS 'download: gateway reads only; upload: gateway reads plus upload and pin. Existing keys retain upload access until an admin changes them.';