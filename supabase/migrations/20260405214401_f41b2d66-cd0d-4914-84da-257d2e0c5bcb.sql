
-- ========== PROFILES (must be first) ==========
CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text NOT NULL,
  email text UNIQUE NOT NULL,
  mdcn_number text UNIQUE,
  specialty text,
  hospital text,
  city text,
  state text,
  years_experience integer,
  role text NOT NULL DEFAULT 'doctor',
  verification_status text NOT NULL DEFAULT 'pending',
  verification_note text,
  notification_preferences jsonb NOT NULL DEFAULT '{"journal_specialty": true, "events_city": true, "payments": true, "announcements": true}'::jsonb,
  profile_views integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- Helper functions (after profiles exists)
CREATE OR REPLACE FUNCTION public.is_admin(_user_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (SELECT 1 FROM public.profiles WHERE id = _user_id AND role = 'admin');
$$;

CREATE OR REPLACE FUNCTION public.is_verified(_user_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (SELECT 1 FROM public.profiles WHERE id = _user_id AND verification_status = 'verified');
$$;

CREATE OR REPLACE FUNCTION public.is_organiser(_user_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (SELECT 1 FROM public.profiles WHERE id = _user_id AND role = 'organiser');
$$;

-- Profiles RLS
CREATE POLICY "Anyone authenticated can view profiles"
  ON public.profiles FOR SELECT TO authenticated USING (true);
CREATE POLICY "Users can insert own profile"
  ON public.profiles FOR INSERT TO authenticated WITH CHECK (auth.uid() = id);
CREATE POLICY "Users can update own profile"
  ON public.profiles FOR UPDATE TO authenticated
  USING (auth.uid() = id OR public.is_admin(auth.uid()));

-- ========== JOURNALS ==========
CREATE TABLE public.journals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  author_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title text NOT NULL, abstract text NOT NULL, specialty text NOT NULL,
  pdf_path text, is_peer_reviewed boolean NOT NULL DEFAULT false,
  status text NOT NULL DEFAULT 'published', read_count integer NOT NULL DEFAULT 0,
  fts tsvector GENERATED ALWAYS AS (
    to_tsvector('simple', coalesce(title,'') || ' ' || coalesce(abstract,'') || ' ' || coalesce(specialty,''))
  ) STORED,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX journals_fts_idx ON public.journals USING gin(fts);
ALTER TABLE public.journals ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Verified doctors can view journals" ON public.journals FOR SELECT TO authenticated USING (public.is_verified(auth.uid()));
CREATE POLICY "Verified doctors can insert journals" ON public.journals FOR INSERT TO authenticated WITH CHECK (public.is_verified(auth.uid()) AND author_id = auth.uid());
CREATE POLICY "Authors and admins can update journals" ON public.journals FOR UPDATE TO authenticated USING (author_id = auth.uid() OR public.is_admin(auth.uid()));
CREATE POLICY "Authors and admins can delete journals" ON public.journals FOR DELETE TO authenticated USING (author_id = auth.uid() OR public.is_admin(auth.uid()));

-- ========== JOURNAL SAVES ==========
CREATE TABLE public.journal_saves (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  doctor_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  journal_id uuid NOT NULL REFERENCES public.journals(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (doctor_id, journal_id)
);
ALTER TABLE public.journal_saves ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users manage own saves" ON public.journal_saves FOR ALL TO authenticated USING (doctor_id = auth.uid()) WITH CHECK (doctor_id = auth.uid());

-- ========== EVENTS ==========
CREATE TABLE public.events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_by uuid REFERENCES public.profiles(id),
  title text NOT NULL, organiser text NOT NULL, description text,
  specialty text NOT NULL, event_type text NOT NULL,
  location text, city text, is_virtual boolean NOT NULL DEFAULT false,
  start_date timestamptz NOT NULL, end_date timestamptz,
  fee integer NOT NULL DEFAULT 0, total_spots integer, spots_remaining integer,
  status text NOT NULL DEFAULT 'published', cancellation_reason text,
  created_at timestamptz NOT NULL DEFAULT now(),
  fts tsvector GENERATED ALWAYS AS (
    to_tsvector('simple', coalesce(title,'') || ' ' || coalesce(description,'') || ' ' || coalesce(organiser,'') || ' ' || coalesce(city,''))
  ) STORED
);
CREATE INDEX events_fts_idx ON public.events USING gin(fts);
ALTER TABLE public.events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Authenticated users can view events" ON public.events FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins and organisers can create events" ON public.events FOR INSERT TO authenticated WITH CHECK (public.is_admin(auth.uid()) OR public.is_organiser(auth.uid()));
CREATE POLICY "Creators and admins can update events" ON public.events FOR UPDATE TO authenticated USING (created_by = auth.uid() OR public.is_admin(auth.uid()));

-- ========== REGISTRATIONS ==========
CREATE TABLE public.registrations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  doctor_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  event_id uuid NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  payment_status text NOT NULL DEFAULT 'pending',
  payment_reference text UNIQUE, amount_paid integer,
  refund_reason text, refund_status text, refunded_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (doctor_id, event_id)
);
ALTER TABLE public.registrations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users see own registrations" ON public.registrations FOR SELECT TO authenticated USING (doctor_id = auth.uid() OR public.is_admin(auth.uid()));
CREATE POLICY "Service role inserts registrations" ON public.registrations FOR INSERT TO service_role WITH CHECK (true);
CREATE POLICY "Service role updates registrations" ON public.registrations FOR UPDATE TO service_role USING (true);

-- ========== TRANSACTIONS ==========
CREATE TABLE public.transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  doctor_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  description text NOT NULL, transaction_type text NOT NULL,
  amount integer NOT NULL, status text NOT NULL DEFAULT 'pending',
  paystack_reference text UNIQUE, related_id uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users see own transactions" ON public.transactions FOR SELECT TO authenticated USING (doctor_id = auth.uid() OR public.is_admin(auth.uid()));
CREATE POLICY "Service role inserts transactions" ON public.transactions FOR INSERT TO service_role WITH CHECK (true);
CREATE POLICY "Service role updates transactions" ON public.transactions FOR UPDATE TO service_role USING (true);

-- ========== NOTIFICATIONS ==========
CREATE TABLE public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  doctor_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  type text NOT NULL, title text NOT NULL, body text NOT NULL,
  is_read boolean NOT NULL DEFAULT false, action_url text,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users see own notifications" ON public.notifications FOR SELECT TO authenticated USING (doctor_id = auth.uid());
CREATE POLICY "Service role inserts notifications" ON public.notifications FOR INSERT TO service_role WITH CHECK (true);
CREATE POLICY "Users mark own notifications read" ON public.notifications FOR UPDATE TO authenticated USING (doctor_id = auth.uid());

-- ========== VERIFICATION QUEUE ==========
CREATE TABLE public.verification_queue (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  doctor_id uuid NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  mdcn_number text NOT NULL, full_name text NOT NULL,
  hospital text, city text,
  submitted_at timestamptz NOT NULL DEFAULT now(),
  reviewed_at timestamptz, reviewed_by uuid REFERENCES public.profiles(id),
  status text NOT NULL DEFAULT 'pending', note text
);
ALTER TABLE public.verification_queue ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users see own verification" ON public.verification_queue FOR SELECT TO authenticated USING (doctor_id = auth.uid() OR public.is_admin(auth.uid()));
CREATE POLICY "Users submit own verification" ON public.verification_queue FOR INSERT TO authenticated WITH CHECK (doctor_id = auth.uid());
CREATE POLICY "Admins update verification" ON public.verification_queue FOR UPDATE TO authenticated USING (public.is_admin(auth.uid()));

-- ========== PAYMENT DISPUTES ==========
CREATE TABLE public.payment_disputes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  doctor_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  transaction_id uuid REFERENCES public.transactions(id),
  registration_id uuid REFERENCES public.registrations(id),
  description text NOT NULL, status text NOT NULL DEFAULT 'open',
  resolution_note text, resolved_by uuid REFERENCES public.profiles(id),
  resolved_at timestamptz, created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.payment_disputes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users see own disputes" ON public.payment_disputes FOR SELECT TO authenticated USING (doctor_id = auth.uid() OR public.is_admin(auth.uid()));
CREATE POLICY "Verified users can file disputes" ON public.payment_disputes FOR INSERT TO authenticated WITH CHECK (doctor_id = auth.uid() AND public.is_verified(auth.uid()));
CREATE POLICY "Admins update disputes" ON public.payment_disputes FOR UPDATE TO authenticated USING (public.is_admin(auth.uid()));

-- ========== AUDIT LOG ==========
CREATE TABLE public.audit_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid REFERENCES public.profiles(id),
  action text NOT NULL, target_table text, target_id uuid,
  metadata jsonb, created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.audit_log ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins view audit log" ON public.audit_log FOR SELECT TO authenticated USING (public.is_admin(auth.uid()));
CREATE POLICY "Service role inserts audit log" ON public.audit_log FOR INSERT TO service_role WITH CHECK (true);

-- ========== SIGNED URL CACHE ==========
CREATE TABLE public.signed_url_cache (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  journal_id uuid REFERENCES public.journals(id) ON DELETE CASCADE,
  doctor_id uuid REFERENCES public.profiles(id) ON DELETE CASCADE,
  signed_url text NOT NULL, expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (journal_id, doctor_id)
);
ALTER TABLE public.signed_url_cache ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users see own cached urls" ON public.signed_url_cache FOR SELECT TO authenticated USING (doctor_id = auth.uid());
CREATE POLICY "Service role manages cache" ON public.signed_url_cache FOR ALL TO service_role USING (true) WITH CHECK (true);

-- ========== RATE LIMITS ==========
CREATE TABLE public.rate_limits (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  identifier text NOT NULL UNIQUE,
  request_count integer NOT NULL DEFAULT 1,
  window_start timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.rate_limits ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Service role manages rate limits" ON public.rate_limits FOR ALL TO service_role USING (true) WITH CHECK (true);

-- ========== POSTGRES FUNCTIONS ==========
CREATE OR REPLACE FUNCTION public.decrement_spots(p_event_id uuid)
RETURNS boolean LANGUAGE plpgsql AS $$
DECLARE rows_updated integer;
BEGIN
  UPDATE public.events SET spots_remaining = spots_remaining - 1
  WHERE id = p_event_id AND spots_remaining > 0 AND status = 'published';
  GET DIAGNOSTICS rows_updated = ROW_COUNT;
  RETURN rows_updated > 0;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_unread_count(p_doctor_id uuid)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE cnt integer;
BEGIN
  SELECT COUNT(*)::integer INTO cnt FROM public.notifications WHERE doctor_id = p_doctor_id AND is_read = false;
  RETURN cnt;
END;
$$;

CREATE OR REPLACE FUNCTION public.mark_all_notifications_read(p_doctor_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  UPDATE public.notifications SET is_read = true WHERE doctor_id = p_doctor_id AND is_read = false;
END;
$$;

-- ========== STORAGE BUCKETS ==========
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('journals-pdfs', 'journals-pdfs', false, 26214400, ARRAY['application/pdf']);

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('avatars', 'avatars', true, 2097152, ARRAY['image/jpeg', 'image/png', 'image/webp']);

CREATE POLICY "Verified doctors upload own PDFs" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'journals-pdfs' AND public.is_verified(auth.uid()) AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY "Service role reads journal PDFs" ON storage.objects FOR SELECT TO service_role USING (bucket_id = 'journals-pdfs');
CREATE POLICY "Public avatar read" ON storage.objects FOR SELECT USING (bucket_id = 'avatars');
CREATE POLICY "Users upload own avatar" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'avatars' AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY "Users update own avatar" ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'avatars' AND (storage.foldername(name))[1] = auth.uid()::text);

-- ========== TRIGGER: Auto-create profile on signup ==========
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, email)
  VALUES (NEW.id, COALESCE(NEW.raw_user_meta_data->>'full_name', ''), NEW.email);
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
