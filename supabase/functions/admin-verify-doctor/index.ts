import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.0';
import { corsHeaders, jsonResponse, checkRateLimit, getAuthUser } from '../_shared/utils.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  try {
    const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
    const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const ANON_KEY = Deno.env.get('SUPABASE_PUBLISHABLE_KEY') ?? Deno.env.get('SUPABASE_ANON_KEY')!;

    const adminId = await getAuthUser(req, SUPABASE_URL, ANON_KEY);
    if (!adminId) return jsonResponse({ error: 'Unauthorized' }, 401);

    const admin = createClient(SUPABASE_URL, SERVICE_KEY);
    const { data: adminProfile } = await admin.from('profiles').select('role').eq('id', adminId).single();
    if (adminProfile?.role !== 'admin') return jsonResponse({ error: 'Forbidden' }, 403);

    const ok = await checkRateLimit(admin, adminId, 'admin-verify-doctor', 100, 60);
    if (!ok) return jsonResponse({ error: 'Too many requests' }, 429);

    const { doctor_id, action, note } = await req.json();
    if (!doctor_id || !['approve', 'reject'].includes(action)) return jsonResponse({ error: 'Invalid input' }, 400);
    if (action === 'reject' && (!note || note.trim().length < 1)) return jsonResponse({ error: 'Note required for rejection' }, 400);

    const { data: queue } = await admin.from('verification_queue').select('mdcn_number').eq('doctor_id', doctor_id).maybeSingle();

    if (action === 'approve') {
      await admin.from('profiles').update({ verification_status: 'verified' }).eq('id', doctor_id);
      await admin.from('verification_queue').update({ status: 'approved', reviewed_at: new Date().toISOString(), reviewed_by: adminId }).eq('doctor_id', doctor_id);
      await admin.from('notifications').insert({ doctor_id, type: 'system', title: 'Licence Verified — Welcome to MedLink NG', body: 'Your MDCN licence has been verified. You now have full access to all platform features.' });
      await admin.from('audit_log').insert({ actor_id: adminId, action: 'VERIFY_DOCTOR', target_table: 'profiles', target_id: doctor_id, metadata: { mdcn_number: queue?.mdcn_number } });
    } else {
      await admin.from('profiles').update({ verification_status: 'rejected', verification_note: note }).eq('id', doctor_id);
      await admin.from('verification_queue').update({ status: 'rejected', note, reviewed_at: new Date().toISOString(), reviewed_by: adminId }).eq('doctor_id', doctor_id);
      await admin.from('notifications').insert({ doctor_id, type: 'system', title: 'Verification Unsuccessful', body: note });
      await admin.from('audit_log').insert({ actor_id: adminId, action: 'REJECT_DOCTOR', target_table: 'profiles', target_id: doctor_id, metadata: { reason: note } });
    }

    return jsonResponse({ success: true });
  } catch (err) {
    console.error(err);
    return jsonResponse({ error: 'Internal error' }, 500);
  }
});
