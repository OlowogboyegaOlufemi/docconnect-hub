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
    const ok = await checkRateLimit(admin, userId, 'increment-read-count', 60, 60);
    if (!ok) return jsonResponse({ error: 'Too many requests' }, 429);

    const { journal_id } = await req.json();
    if (!journal_id) return jsonResponse({ error: 'journal_id required' }, 400);

    const { data: cur } = await admin.from('journals').select('read_count, status').eq('id', journal_id).single();
    if (!cur || cur.status !== 'published') return jsonResponse({ error: 'Not found' }, 404);

    await admin.from('journals').update({ read_count: (cur.read_count ?? 0) + 1 }).eq('id', journal_id);
    return jsonResponse({ success: true });
  } catch (err) {
    console.error(err);
    return jsonResponse({ error: 'Internal error' }, 500);
  }
});
