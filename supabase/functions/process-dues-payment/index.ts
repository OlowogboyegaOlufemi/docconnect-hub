import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.0';
import { corsHeaders, jsonResponse, checkRateLimit, generateReference, getAuthUser } from '../_shared/utils.ts';

const DUES: Record<string, { amount: number; label: string }> = {
  nma_annual: { amount: 25000, label: 'NMA Annual Dues' },
  mdcn_fee: { amount: 15000, label: 'MDCN Annual Practising Fee' },
  state_chapter: { amount: 5000, label: 'State Chapter Dues' },
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  try {
    const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
    const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const ANON_KEY = Deno.env.get('SUPABASE_PUBLISHABLE_KEY') ?? Deno.env.get('SUPABASE_ANON_KEY')!;
    const PAYSTACK_SECRET = Deno.env.get('PAYSTACK_SECRET_KEY')!;
    const FRONTEND_URL = Deno.env.get('FRONTEND_URL') ?? '';

    const userId = await getAuthUser(req, SUPABASE_URL, ANON_KEY);
    if (!userId) return jsonResponse({ error: 'Unauthorized' }, 401);

    const admin = createClient(SUPABASE_URL, SERVICE_KEY);
    const ok = await checkRateLimit(admin, userId, 'process-dues-payment', 5, 60);
    if (!ok) return jsonResponse({ error: 'Too many requests' }, 429);

    const { dues_type } = await req.json();
    const config = DUES[dues_type];
    if (!config) return jsonResponse({ error: 'Invalid dues type' }, 400);

    const { data: profile } = await admin.from('profiles').select('email, state, verification_status').eq('id', userId).single();
    if (!profile || profile.verification_status !== 'verified') return jsonResponse({ error: 'Not verified' }, 403);

    const year = new Date().getFullYear();
    const description = dues_type === 'state_chapter'
      ? `${profile.state || 'State'} Chapter Dues ${year}`
      : `${config.label} ${year}`;

    const { data: existing } = await admin.from('transactions').select('id').eq('doctor_id', userId).eq('transaction_type', 'dues').eq('status', 'successful').like('description', `%${year}%`).ilike('description', `%${config.label.split(' ')[0]}%`);
    if (existing && existing.length > 0) return jsonResponse({ error: 'Already paid for this year' });

    const ref = generateReference();
    await admin.from('transactions').insert({ doctor_id: userId, description, transaction_type: 'dues', amount: config.amount, status: 'pending', paystack_reference: ref });

    const psRes = await fetch('https://api.paystack.co/transaction/initialize', {
      method: 'POST',
      headers: { Authorization: `Bearer ${PAYSTACK_SECRET}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: profile.email,
        amount: config.amount * 100,
        reference: ref,
        metadata: { dues_type, doctor_id: userId, transaction_type: 'dues' },
        callback_url: `${FRONTEND_URL}/payments`,
      }),
    });
    const psData = await psRes.json();
    if (!psData?.status) return jsonResponse({ error: 'Payment initialization failed' }, 500);

    return jsonResponse({ authorization_url: psData.data.authorization_url, reference: ref });
  } catch (err) {
    console.error(err);
    return jsonResponse({ error: 'Internal error' }, 500);
  }
});
