import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.0';
import { corsHeaders, jsonResponse, checkRateLimit, generateReference, getAuthUser } from '../_shared/utils.ts';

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
    const ok = await checkRateLimit(admin, userId, 'register-event', 10, 60);
    if (!ok) return jsonResponse({ error: 'Too many requests. Please try again later.' }, 429);

    const { event_id } = await req.json();
    if (!event_id) return jsonResponse({ error: 'event_id required' }, 400);

    const { data: profile } = await admin.from('profiles').select('email, full_name, verification_status').eq('id', userId).single();
    if (!profile || profile.verification_status !== 'verified') return jsonResponse({ error: 'Not verified' }, 403);

    const { data: event } = await admin.from('events').select('*').eq('id', event_id).single();
    if (!event || event.status !== 'published') return jsonResponse({ error: 'Event not available' }, 404);
    if (new Date(event.start_date) < new Date()) return jsonResponse({ error: 'Event already started' }, 400);

    const { data: existing } = await admin.from('registrations').select('*').eq('doctor_id', userId).eq('event_id', event_id).maybeSingle();
    if (existing?.payment_status === 'successful') return jsonResponse({ error: 'Already registered' });

    if (event.spots_remaining !== null && event.spots_remaining <= 0) return jsonResponse({ error: 'Event is full' }, 400);

    const ref = generateReference();

    if (event.fee === 0) {
      await admin.from('registrations').insert({ doctor_id: userId, event_id, payment_status: 'successful', payment_reference: ref, amount_paid: 0 });
      await admin.rpc('decrement_spots', { p_event_id: event_id });
      await admin.from('transactions').insert({ doctor_id: userId, description: `Free registration: ${event.title}`, transaction_type: 'event', amount: 0, status: 'successful', paystack_reference: ref, related_id: event_id });
      await admin.from('notifications').insert({ doctor_id: userId, type: 'event', title: 'Registration Confirmed', body: `You are registered for ${event.title}.` });
      await admin.from('audit_log').insert({ actor_id: userId, action: 'FREE_REGISTRATION', target_table: 'events', target_id: event_id });
      return jsonResponse({ success: true });
    }

    if (existing?.payment_status === 'pending' && existing.payment_reference) {
      const psRes = await fetch(`https://api.paystack.co/transaction/verify/${existing.payment_reference}`, {
        headers: { Authorization: `Bearer ${PAYSTACK_SECRET}` },
      });
      const psData = await psRes.json();
      if (psData?.data?.authorization_url) return jsonResponse({ authorization_url: psData.data.authorization_url, reference: existing.payment_reference });
    }

    await admin.from('registrations').insert({ doctor_id: userId, event_id, payment_status: 'pending', payment_reference: ref });
    await admin.from('transactions').insert({ doctor_id: userId, description: `Event: ${event.title}`, transaction_type: 'event', amount: event.fee, status: 'pending', paystack_reference: ref, related_id: event_id });

    const psRes = await fetch('https://api.paystack.co/transaction/initialize', {
      method: 'POST',
      headers: { Authorization: `Bearer ${PAYSTACK_SECRET}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: profile.email,
        amount: event.fee * 100,
        reference: ref,
        metadata: { event_id, doctor_id: userId, transaction_type: 'event', event_title: event.title },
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
