-- Service-only, atomic dispatch budgets. No patient clinical data is stored here.
BEGIN;
CREATE TABLE IF NOT EXISTS public.sms_dispatch_limits (
  clinic_id uuid NOT NULL,
  recipient text NOT NULL,
  bucket timestamptz NOT NULL,
  actor_id text NOT NULL,
  dispatch_count integer NOT NULL DEFAULT 0 CHECK (dispatch_count >= 0),
  PRIMARY KEY (clinic_id, recipient, bucket, actor_id)
);
ALTER TABLE public.sms_dispatch_limits ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.sms_dispatch_limits FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.claim_sms_dispatch(
  p_clinic_id uuid, p_recipient text, p_actor_id text
) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE v_now timestamptz := clock_timestamp();
BEGIN
  IF p_clinic_id IS NULL OR p_recipient !~ '^09[0-9]{9}$' OR
     p_actor_id IS NULL OR length(p_actor_id) > 128 THEN
    RETURN false;
  END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(p_clinic_id::text, 0));
  IF (SELECT COALESCE(sum(dispatch_count), 0) FROM public.sms_dispatch_limits
      WHERE clinic_id = p_clinic_id AND bucket >= date_trunc('day', v_now)) >= 1000 OR
     (SELECT COALESCE(sum(dispatch_count), 0) FROM public.sms_dispatch_limits
      WHERE clinic_id = p_clinic_id AND recipient = p_recipient AND bucket > v_now - interval '10 minutes') >= 5 OR
     (SELECT COALESCE(sum(dispatch_count), 0) FROM public.sms_dispatch_limits
      WHERE clinic_id = p_clinic_id AND actor_id = p_actor_id AND bucket > v_now - interval '1 minute') >= 20 THEN
    RETURN false;
  END IF;
  INSERT INTO public.sms_dispatch_limits (clinic_id, recipient, bucket, actor_id, dispatch_count)
  VALUES (p_clinic_id, p_recipient, date_trunc('minute', v_now), p_actor_id, 1)
  ON CONFLICT (clinic_id, recipient, bucket, actor_id)
  DO UPDATE SET dispatch_count = sms_dispatch_limits.dispatch_count + 1;
  DELETE FROM public.sms_dispatch_limits WHERE clinic_id = p_clinic_id AND bucket < v_now - interval '2 days';
  RETURN true;
END;
$$;
REVOKE ALL ON FUNCTION public.claim_sms_dispatch(uuid, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_sms_dispatch(uuid, text, text) TO service_role;
COMMIT;
