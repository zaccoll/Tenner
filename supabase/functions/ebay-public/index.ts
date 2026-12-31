// eBay calls this itself, so it has no login. It does three things:
// 1. sends people back to the app after they agree, 2. answers eBay's ownership check, 3. deletes data when an eBay account closes.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { challenge, isFromEbay } from '../_shared/ebay.ts';
const env = (k: string) => { const v = Deno.env.get(k); if (!v) throw new Error(`${k} is not set`); return v; };

Deno.serve(async (req) => {
  const q = new URL(req.url).searchParams;
  if (req.method === 'GET') {
    const c = q.get('challenge_code');
    if (c) return Response.json({ challengeResponse: challenge(c, env('EBAY_VERIFICATION_TOKEN'), env('EBAY_ENDPOINT')) });
    const back = new URLSearchParams();
    if (q.get('code') && q.get('state')) { back.set('code', q.get('code')!); back.set('state', q.get('state')!); } else back.set('error', '1');
    return new Response(null, { status: 302, headers: { Location: `tenner://ebay?${back}` } });
  }
  if (req.method !== 'POST') return new Response(null, { status: 404 });
  const body = await req.text(), e = { id: env('EBAY_CLIENT_ID'), secret: env('EBAY_CLIENT_SECRET'), ruName: env('EBAY_RUNAME'), sandbox: Deno.env.get('EBAY_SANDBOX') === 'true' };
  if (!(await isFromEbay(e, body, req.headers.get('x-ebay-signature')))) return new Response(null, { status: 412 });
  const m = JSON.parse(body), who = m.notification?.data?.userId;
  if (m.metadata?.topic === 'MARKETPLACE_ACCOUNT_DELETION' && who) {
    const { error } = await createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY')).from('ebay_links').delete().eq('ebay_user', who);
    if (error) return new Response(null, { status: 500 }); // eBay will send it again
  }
  return new Response(null, { status: 200 });
});
