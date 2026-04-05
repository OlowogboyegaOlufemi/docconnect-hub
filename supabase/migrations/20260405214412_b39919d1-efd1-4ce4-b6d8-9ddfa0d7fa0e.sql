
CREATE OR REPLACE FUNCTION public.decrement_spots(p_event_id uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE rows_updated integer;
BEGIN
  UPDATE public.events SET spots_remaining = spots_remaining - 1
  WHERE id = p_event_id AND spots_remaining > 0 AND status = 'published';
  GET DIAGNOSTICS rows_updated = ROW_COUNT;
  RETURN rows_updated > 0;
END;
$$;
