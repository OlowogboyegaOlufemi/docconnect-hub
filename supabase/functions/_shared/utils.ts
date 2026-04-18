// Shared utilities for edge functions
export const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

export function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

export async function checkRateLimit(
  supabaseAdmin: any,
  userId: string,
  functionName: string,
  maxRequests: number,
  windowMinutes: number,
): Promise<boolean> {
  const identifier = `${functionName}:${userId}`;
  const windowMs = windowMinutes * 60 * 1000;
  const now = new Date();

  const { data: existing } = await supabaseAdmin
    .from('rate_limits')
    .select('*')
    .eq('identifier', identifier)
    .maybeSingle();

  if (!existing) {
    await supabaseAdmin.from('rate_limits').insert({
      identifier,
      request_count: 1,
      window_start: now.toISOString(),
    });
    return true;
  }

  const windowStart = new Date(existing.window_start).getTime();
  if (now.getTime() - windowStart > windowMs) {
    await supabaseAdmin
      .from('rate_limits')
      .update({ request_count: 1, window_start: now.toISOString() })
      .eq('identifier', identifier);
    return true;
  }

  if (existing.request_count >= maxRequests) return false;

  await supabaseAdmin
    .from('rate_limits')
    .update({ request_count: existing.request_count + 1 })
    .eq('identifier', identifier);
  return true;
}

export function generateReference(): string {
  return `MLK-${Date.now()}-${crypto.randomUUID().slice(0, 6).toUpperCase()}`;
}

export async function getAuthUser(req: Request, supabaseUrl: string, anonKey: string) {
  const authHeader = req.headers.get('Authorization');
  if (!authHeader?.startsWith('Bearer ')) return null;
  const token = authHeader.replace('Bearer ', '');
  const { createClient } = await import('https://esm.sh/@supabase/supabase-js@2.45.0');
  const client = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authHeader } },
  });
  const { data, error } = await client.auth.getClaims(token);
  if (error || !data?.claims) return null;
  return data.claims.sub as string;
}
