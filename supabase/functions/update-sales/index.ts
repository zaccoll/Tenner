// Runs by itself every morning (the timer is set in supabase/migrations) and refreshes the Sales tab.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { awinDeals, checkShop, inBatches, type NewDeal, type Shop } from '../_shared/sales.ts';
const env = (k: string) => { const v = Deno.env.get(k); if (!v) throw new Error(`${k} is not set`); return v; };

Deno.serve(async (req) => {
  const db = createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'), { auth: { persistSession: false } }), report: Record<string, unknown> = {};
  // Only the timer knows this password. The database makes it up by itself.
  const pass = Deno.env.get('CRON_SECRET') || (await db.from('server_keys').select('value').eq('name', 'cron').maybeSingle()).data?.value;
  if (!pass || req.headers.get('x-cron-secret') !== pass) return new Response(null, { status: 401 });

  const { data: shops, error } = await db.from('shops').select('id, name, url').eq('enabled', true).order('checked_at', { nullsFirst: true }).limit(80);
  if (error) return Response.json({ error: error.message }, { status: 500 });
  const results = await inBatches(shops as Shop[], 8, async (s) => ({ s, r: await checkShop(s) }));
  for (const { s, r } of results) await db.from('shops').update({ status: r.status, checked_at: new Date().toISOString() }).eq('id', s.id);
  // One odd day with no answers at all looks like a fault, so yesterday's list stays.
  const heard = results.filter((x) => ['sale', 'no sale'].includes(x.r.status));
  if (heard.length) {
    const rows: NewDeal[] = results.filter((x) => x.r.status === 'sale').map(({ s, r }) => ({ name: s.name, note: r.note!, url: s.url, ad: false, ends_at: null }));
    const put = await db.rpc('replace_deals', { from_source: 'shop', rows });
    report.shops = put.error?.message ?? `${rows.length} with a sale on, ${results.length} checked`;
  } else report.shops = 'no shop answered, list left alone';

  const id = Deno.env.get('AWIN_PUBLISHER_ID'), key = Deno.env.get('AWIN_TOKEN');
  if (id && key) try { const rows = await awinDeals(id, key), put = await db.rpc('replace_deals', { from_source: 'awin', rows }); report.awin = put.error?.message ?? `${rows.length} offers`; } catch (e) { report.awin = (e as Error).message; }
  console.log(JSON.stringify(report));
  return Response.json(report);
});
