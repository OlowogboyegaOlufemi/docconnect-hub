import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.0';
import { corsHeaders, jsonResponse, checkRateLimit, getAuthUser } from '../_shared/utils.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  try {
    const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
    const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const ANON_KEY = Deno.env.get('SUPABASE_PUBLISHABLE_KEY') ?? Deno.env.get('SUPABASE_ANON_KEY')!;

    const userId = await getAuthUser(req, SUPABASE_URL, ANON_KEY);
    if (!userId) return jsonResponse({ error: 'Unauthorized' }, 401);

    const admin = createClient(SUPABASE_URL, SERVICE_KEY);
    const ok = await checkRateLimit(admin, userId, 'generate-signed-url', 30, 60);
    if (!ok) return jsonResponse({ error: 'Too many requests' }, 429);

    const { data: profile } = await admin.from('profiles').select('verification_status').eq('id', userId).single();
    if (profile?.verification_status !== 'verified') return jsonResponse({ error: 'Not verified' }, 403);

    const { journal_id } = await req.json();
    if (!journal_id) return jsonResponse({ error: 'journal_id required' }, 400);

    const { data: journal } = await admin.from('journals').select('pdf_path, status').eq('id', journal_id).single();
    if (!journal || journal.status !== 'published') return jsonResponse({ error: 'Journal not available' }, 404);
    if (!journal.pdf_path) return jsonResponse({ error: 'PDF not yet available for this paper' }, 404);

    const minThreshold = new Date(Date.now() + 30 * 60 * 1000).toISOString();
    const { data: cached } = await admin.from('signed_url_cache').select('signed_url, expires_at').eq('journal_id', journal_id).eq('doctor_id', userId).gt('expires_at', minThreshold).maybeSingle();

    if (cached) {
      await admin.from('journals').update({ read_count: (await admin.from('journals').select('read_count').eq('id', journal_id).single()).data?.read_count + 1 || 1 }).eq('id', journal_id);
      return jsonResponse({ url: cached.signed_url });
    }

    const { data: signed, error } = await admin.storage.from('journals-pdfs').createSignedUrl(journal.pdf_path, 14400);
    if (error || !signed) return jsonResponse({ error: 'Could not generate URL' }, 500);

    const expiresAt = new Date(Date.now() + 4 * 60 * 60 * 1000).toISOString();
    await admin.from('signed_url_cache').upsert({ journal_id, doctor_id: userId, signed_url: signed.signedUrl, expires_at: expiresAt }, { onConflict: 'journal_id,doctor_id' });

    const { data: cur } = await admin.from('journals').select('read_count').eq('id', journal_id).single();
    await admin.from('journals').update({ read_count: (cur?.read_count ?? 0) + 1 }).eq('id', journal_id);

    return jsonResponse({ url: signed.signedUrl });
  } catch (err) {
    console.error(err);
    return jsonResponse({ error: 'Internal error' }, 500);
  }
});
