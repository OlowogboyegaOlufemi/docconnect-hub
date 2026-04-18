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
    const ok = await checkRateLimit(admin, userId, 'file-dispute', 3, 60 * 24);
    if (!ok) return jsonResponse({ error: "You've reached the dispute limit. Try again later." }, 429);

    const { transaction_id, description } = await req.json();
    if (!transaction_id || !description || description.trim().length < 20) return jsonResponse({ error: 'Description must be at least 20 characters' }, 400);

    const { data: profile } = await admin.from('profiles').select('verification_status').eq('id', userId).single();
    if (profile?.verification_status !== 'verified') return jsonResponse({ error: 'Not verified' }, 403);

    const { data: tx } = await admin.from('transactions').select('*').eq('id', transaction_id).eq('doctor_id', userId).maybeSingle();
    if (!tx) return jsonResponse({ error: 'Transaction not found' }, 404);

    const { data: existing } = await admin.from('payment_disputes').select('id').eq('transaction_id', transaction_id).in('status', ['open', 'investigating']).maybeSingle();
    if (existing) return jsonResponse({ error: 'A dispute for this transaction is already open' });

    let registration_id: string | null = null;
    if (tx.transaction_type === 'event' && tx.paystack_reference) {
      const { data: reg } = await admin.from('registrations').select('id').eq('payment_reference', tx.paystack_reference).maybeSingle();
      registration_id = reg?.id ?? null;
    }

    const { data: dispute } = await admin.from('payment_disputes').insert({ doctor_id: userId, transaction_id, registration_id, description, status: 'open' }).select().single();

    await admin.from('notifications').insert({ doctor_id: userId, type: 'payment', title: 'Dispute Filed', body: 'Your dispute has been received. Our team will review it within 2 business days and contact you by email.' });
    await admin.from('audit_log').insert({ actor_id: userId, action: 'DISPUTE_FILED', target_table: 'payment_disputes', target_id: dispute?.id });

    return jsonResponse({ success: true });
  } catch (err) {
    console.error(err);
    return jsonResponse({ error: 'Internal error' }, 500);
  }
});
