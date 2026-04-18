import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.0';
import { createHmac } from 'node:crypto';

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 });

  try {
    const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
    const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const PAYSTACK_SECRET = Deno.env.get('PAYSTACK_SECRET_KEY')!;

    const rawBody = await req.text();
    const signature = req.headers.get('x-paystack-signature');
    const expectedHash = createHmac('sha512', PAYSTACK_SECRET).update(rawBody).digest('hex');
    if (signature !== expectedHash) return new Response('Unauthorized', { status: 401 });

    const event = JSON.parse(rawBody);
    const admin = createClient(SUPABASE_URL, SERVICE_KEY);
    const reference = event?.data?.reference;
    if (!reference) return new Response('ok', { status: 200 });

    const { data: tx } = await admin.from('transactions').select('*').eq('paystack_reference', reference).maybeSingle();
    if (!tx) return new Response('ok', { status: 200 });

    if (event.event === 'charge.success') {
      if (tx.status === 'successful') return new Response('ok', { status: 200 });
      await admin.from('transactions').update({ status: 'successful' }).eq('id', tx.id);
      await admin.from('audit_log').insert({ action: 'PAYMENT_CONFIRMED', target_table: 'transactions', target_id: tx.id });

      if (tx.transaction_type === 'event') {
        const { data: reg } = await admin.from('registrations').select('*').eq('payment_reference', reference).maybeSingle();
        if (reg) {
          const { data: hasSpot } = await admin.rpc('decrement_spots', { p_event_id: tx.related_id });
          const { data: ev } = await admin.from('events').select('title').eq('id', tx.related_id).single();
          if (!hasSpot) {
            await admin.from('registrations').update({ payment_status: 'failed', refund_status: 'initiated', refund_reason: 'No spots remaining' }).eq('id', reg.id);
            await admin.from('transactions').update({ status: 'refunded' }).eq('id', tx.id);
            await fetch('https://api.paystack.co/refund', {
              method: 'POST',
              headers: { Authorization: `Bearer ${PAYSTACK_SECRET}`, 'Content-Type': 'application/json' },
              body: JSON.stringify({ transaction: reference, merchant_note: 'Event full — automatic refund' }),
            });
            await admin.from('notifications').insert({ doctor_id: tx.doctor_id, type: 'payment', title: 'Registration Failed — Refund Initiated', body: `Unfortunately the last spot was taken. A full refund of ₦${tx.amount.toLocaleString()} has been initiated and will arrive in 5–10 business days.` });
            await admin.from('audit_log').insert({ action: 'REFUND_INITIATED', target_table: 'transactions', target_id: tx.id, metadata: { reason: 'no_spots' } });
          } else {
            await admin.from('registrations').update({ payment_status: 'successful', amount_paid: tx.amount }).eq('id', reg.id);
            await admin.from('notifications').insert({ doctor_id: tx.doctor_id, type: 'payment', title: 'Registration Confirmed', body: `You are registered for ${ev?.title || 'the event'}. See you there.` });
          }
        }
      } else if (tx.transaction_type === 'dues') {
        await admin.from('notifications').insert({ doctor_id: tx.doctor_id, type: 'payment', title: 'Dues Payment Confirmed', body: `Your payment of ₦${tx.amount.toLocaleString()} has been received.` });
      }
    } else if (event.event === 'charge.failed') {
      await admin.from('transactions').update({ status: 'failed' }).eq('id', tx.id);
      await admin.from('registrations').update({ payment_status: 'failed' }).eq('payment_reference', reference);
      await admin.from('notifications').insert({ doctor_id: tx.doctor_id, type: 'payment', title: 'Payment Failed', body: 'Your payment was not successful. Please try again or file a dispute if you were charged.' });
      await admin.from('audit_log').insert({ action: 'PAYMENT_FAILED', target_table: 'transactions', target_id: tx.id });
    } else if (event.event === 'refund.processed') {
      await admin.from('transactions').update({ status: 'refunded' }).eq('id', tx.id);
      await admin.from('registrations').update({ refund_status: 'completed', refunded_at: new Date().toISOString() }).eq('payment_reference', reference);
      await admin.from('notifications').insert({ doctor_id: tx.doctor_id, type: 'payment', title: 'Refund Completed', body: `Your refund of ₦${tx.amount.toLocaleString()} has been processed and should appear in your account shortly.` });
      await admin.from('audit_log').insert({ action: 'REFUND_COMPLETED', target_table: 'transactions', target_id: tx.id });
    }

    return new Response('ok', { status: 200 });
  } catch (err) {
    console.error('Webhook error:', err);
    return new Response('ok', { status: 200 });
  }
});
