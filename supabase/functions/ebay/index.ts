// Called by the app with the person's own login. Actions: start, finish, sales, check, status, unlink.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { checkClaims, consentUrl, freshToken, lock, recentBuys, recentSales, swapCode, unlock, whoIs, type EbayEnv } from '../_shared/ebay.ts';
const env = (k: string) => { const v = Deno.env.get(k); if (!v) throw new Error(`${k} is not set`); return v; };
const say = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method !== 'POST') return say({ error: 'not found' }, 404);
  try {
    const admin = createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'), { auth: { persistSession: false } });
    const jwt = req.headers.get('Authorization')?.replace(/^Bearer /, '') ?? '', { data: { user } } = await admin.auth.getUser(jwt);
    if (!user) return say({ error: 'sign in first' }, 401);
    const e: EbayEnv = { id: env('EBAY_CLIENT_ID'), secret: env('EBAY_CLIENT_SECRET'), ruName: env('EBAY_RUNAME'), sandbox: Deno.env.get('EBAY_SANDBOX') === 'true' };
    const { action, code, state, flips } = await req.json(), key = env('EBAY_TOKEN_KEY');

    if (action === 'start') {
      const s = crypto.randomUUID() + crypto.randomUUID();
      const { error } = await admin.from('ebay_states').upsert({ user_id: user.id, state: s, expires_at: new Date(Date.now() + 15 * 60e3).toISOString() });
      if (error) throw error;
      return say({ url: consentUrl(e, s) });
    }
    if (action === 'finish') {
      // The state must belong to this person, so nobody can be tricked into linking their eBay to someone else.
      const { data } = await admin.from('ebay_states').delete().eq('user_id', user.id).eq('state', String(state)).gt('expires_at', new Date().toISOString()).select();
      if (!data?.length) return say({ error: 'try again' }, 400);
      const t = await swapCode(e, String(code));
      if (!t.refresh_token) throw new Error('no refresh token');
      const who = await whoIs(e, t.access_token);
      // They've just proved this eBay account is theirs, so it moves here from any older sign-up. That also stops one account scoring twice.
      const moved = await admin.from('ebay_links').delete().eq('ebay_user', who).neq('user_id', user.id);
      if (moved.error) throw moved.error;
      const before = await admin.from('ebay_links').select('ebay_user').eq('user_id', user.id).maybeSingle();
      if (before.data && before.data.ebay_user !== who) await admin.from('ebay_links').delete().eq('user_id', user.id);
      const { error } = await admin.from('ebay_links').upsert({ user_id: user.id, ebay_user: who, token: await lock(t.refresh_token, key) });
      if (error) throw error;
      return say({ linked: true });
    }
    if (action === 'unlink') { const { error } = await admin.from('ebay_links').delete().eq('user_id', user.id); if (error) throw error; return say({ linked: false }); }
    const { data: link, error } = await admin.from('ebay_links').select('token').eq('user_id', user.id).maybeSingle();
    if (error) throw error;
    if (action === 'status' || !link) return say({ linked: !!link });
    if (action !== 'sales' && action !== 'check') return say({ error: 'not found' }, 404);
    const access = await freshToken(e, await unlock(link.token, key)), sales = await recentSales(e, access);
    // If the older service for purchases fails, sales still work.
    const bought = await recentBuys(e, access).catch((x) => { console.error('ebay buys', (x as Error).message); return null; }), buys = bought ?? [];
    if (action === 'sales') return say({ linked: true, sales, buys });

    const { data: old, error: oops } = await admin.from('checked_flips').select('sale_ref, buy_ref, sold_on').eq('user_id', user.id);
    if (oops) throw oops;
    // Refunded and cancelled sales drop out of eBay's list, so they come off the board.
    const live = new Set(sales.map((s) => s.ref)), edge = new Date(Date.now() - 87 * 864e5).toISOString().slice(0, 10), gone = old.filter((o) => o.sold_on > edge && !live.has(o.sale_ref)).map((o) => o.sale_ref);
    if (gone.length) { const d = await admin.from('checked_flips').delete().eq('user_id', user.id).in('sale_ref', gone); if (d.error) throw d.error; }
    // A pairing is fixed once it's made, so nobody can swap in a cheaper buy later.
    const fixed = new Map(old.map((o) => [o.sale_ref, o.buy_ref])), taken = new Set(old.map((o) => o.buy_ref));
    for (const row of checkClaims(Array.isArray(flips) ? flips : [], sales, buys)) {
      if (row.buy_ref && taken.has(row.buy_ref)) { row.buy_ref = null; row.cost = null; }
      if (fixed.has(row.sale_ref) && (fixed.get(row.sale_ref) || !row.buy_ref)) continue;
      const w = await admin.from('checked_flips').upsert({ ...row, user_id: user.id });
      if (w.error) console.error('checked', w.error.message);
    }
    const { data: now } = await admin.from('checked_flips').select('sale_ref').eq('user_id', user.id);
    return say({ linked: true, checked: (now ?? []).map((x) => x.sale_ref) });
  } catch (x) {
    if ((x as Error).message === 'reconnect') return say({ error: 'reconnect' }, 409);
    console.error('ebay', (x as Error).message);
    return say({ error: 'something went wrong' }, 500);
  }
});
