CREATE OR REPLACE FUNCTION public.assign_first_admin()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  RETURN NEW;
END;
$$;
COMMENT ON FUNCTION public.assign_first_admin() IS 'DEPRECATED: automatic administrator bootstrap disabled; existing administrator assignments preserved.';
CREATE OR REPLACE FUNCTION public.record_api_upload_usage(_key_id uuid, _bytes bigint)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF _bytes < 0 THEN RAISE EXCEPTION 'Invalid byte count'; END IF;
  UPDATE public.api_keys SET upload_count = upload_count + 1, bytes_uploaded = bytes_uploaded + _bytes, last_used_at = now() WHERE id = _key_id;
END;
$$;
REVOKE ALL ON FUNCTION public.record_api_upload_usage(uuid,bigint) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_api_upload_usage(uuid,bigint) TO service_role;