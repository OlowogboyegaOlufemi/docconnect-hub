import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.0';
import { corsHeaders, jsonResponse, getAuthUser } from '../_shared/utils.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  try {
    const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
    const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const ANON_KEY = Deno.env.get('SUPABASE_PUBLISHABLE_KEY') ?? Deno.env.get('SUPABASE_ANON_KEY')!;
    const PAYSTACK_SECRET = Deno.env.get('PAYSTACK_SECRET_KEY')!;

    const adminId = await getAuthUser(req, SUPABASE_URL, ANON_KEY);
    if (!adminId) return jsonResponse({ error: 'Unauthorized' }, 401);

    const admin = createClient(SUPABASE_URL, SERVICE_KEY);
    const { data: adminProfile } = await admin.from('profiles').select('role').eq('id', adminId).single();
    if (adminProfile?.role !== 'admin') return jsonResponse({ error: 'Forbidden' }, 403);

    const { event_id, cancellation_reason } = await req.json();
    if (!event_id || !cancellation_reason || cancellation_reason.trim().length < 20) return jsonResponse({ error: 'Reason must be at least 20 characters' }, 400);

    const { data: event } = await admin.from('events').select('title').eq('id', event_id).single();
    if (!event) return jsonResponse({ error: 'Event not found' }, 404);

    await admin.from('events').update({ status: 'cancelled', cancellation_reason }).eq('id', event_id);

    const { data: regs } = await admin.from('registrations').select('*').eq('event_id', event_id).eq('payment_status', 'successful');

    let refundsInitiated = 0;
    for (const reg of regs ?? []) {
      if (reg.payment_reference && (reg.amount_paid ?? 0) > 0) {
        try {
          await fetch('https://api.paystack.co/refund', {
            method: 'POST',
            headers: { Authorization: `Bearer ${PAYSTACK_SECRET}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({ transaction: reg.payment_reference, merchant_note: `Event cancelled: ${cancellation_reason}` }),
          });
          await admin.from('transactions').update({ status: 'refunded' }).eq('paystack_reference', reg.payment_reference);
          refundsInitiated++;
        } catch (e) {
          console.error('Refund failed for', reg.id, e);
        }
      }
      await admin.from('registrations').update({ payment_status: 'refunded', refund_status: 'initiated', refund_reason: cancellation_reason }).eq('id', reg.id);
      await admin.from('notifications').insert({ doctor_id: reg.doctor_id, type: 'event', title: 'Event Cancelled — Refund Initiated', body: `${event.title} has been cancelled. Reason: ${cancellation_reason}. A full refund of ₦${(reg.amount_paid ?? 0).toLocaleString()} has been initiated and will arrive in 5–10 business days.` });
    }

    await admin.from('audit_log').insert({ actor_id: adminId, action: 'CANCEL_EVENT', target_table: 'events', target_id: event_id, metadata: { reason: cancellation_reason, refunds_initiated: refundsInitiated } });

    return jsonResponse({ success: true, refunds_initiated: refundsInitiated });
  } catch (err) {
    console.error(err);
    return jsonResponse({ error: 'Internal error' }, 500);
  }
});
