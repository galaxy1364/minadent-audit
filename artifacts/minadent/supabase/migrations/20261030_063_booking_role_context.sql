-- Honor SET ROLE when privileged maintenance sessions test anonymous policies.
BEGIN;
CREATE OR REPLACE FUNCTION minadent_private.guard_public_booking() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE stamp timestamptz:=clock_timestamp(); day_start timestamptz;
BEGIN
  IF current_setting('role',true) IN ('postgres','supabase_admin','service_role') OR
    (current_setting('role',true)='none' AND session_user IN ('postgres','supabase_admin')) OR (SELECT auth.uid()) IS NOT NULL THEN RETURN NEW; END IF;
  IF NOT EXISTS(SELECT 1 FROM minadent_private.public_booking_clinics WHERE clinic_id=NEW.clinic_id AND enabled) THEN
    RAISE EXCEPTION 'Public booking is not enabled for this clinic' USING ERRCODE='42501';
  END IF;
  NEW.full_name:=btrim(NEW.full_name);
  NEW.phone:=regexp_replace(translate(NEW.phone,'۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩','01234567890123456789'),'[[:space:]-]','','g');
  NEW.phone:=regexp_replace(NEW.phone,'^(\+98|0098)','0');
  IF NEW.full_name IS NULL OR char_length(NEW.full_name) NOT BETWEEN 2 AND 120 OR NEW.phone IS NULL OR NEW.phone !~ '^09[0-9]{9}$'
    OR char_length(coalesce(NEW.reason,''))>500 OR char_length(coalesce(NEW.preferred_time,''))>10 THEN
    RAISE EXCEPTION 'Invalid public booking fields' USING ERRCODE='22023';
  END IF;
  -- Anonymous callers cannot forge staff approval, conversion or internal notes.
  NEW.status:='pending'; NEW.converted_appointment_id:=NULL; NEW.notes:=NULL;
  PERFORM pg_advisory_xact_lock(hashtextextended('public-booking:'||NEW.clinic_id::text,0));
  day_start:=date_trunc('day',stamp AT TIME ZONE 'Asia/Tehran') AT TIME ZONE 'Asia/Tehran';
  IF (SELECT coalesce(sum(request_count),0) FROM minadent_private.booking_budgets WHERE clinic_id=NEW.clinic_id AND recipient=NEW.phone AND bucket>stamp-interval '1 hour')>=3
    OR (SELECT coalesce(sum(request_count),0) FROM minadent_private.booking_budgets WHERE clinic_id=NEW.clinic_id AND bucket>=day_start)>=1000 THEN
    RAISE EXCEPTION 'Public booking request limit reached' USING ERRCODE='P0001';
  END IF;
  INSERT INTO minadent_private.booking_budgets(clinic_id,recipient,bucket,request_count)
  VALUES(NEW.clinic_id,NEW.phone,date_trunc('minute',stamp),1)
  ON CONFLICT(clinic_id,recipient,bucket) DO UPDATE SET request_count=booking_budgets.request_count+1;
  DELETE FROM minadent_private.booking_budgets WHERE clinic_id=NEW.clinic_id AND bucket<stamp-interval '2 days';
  RETURN NEW;
END;
$$;
COMMIT;
