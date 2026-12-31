// Finds out which shops have a sale on. No server code in here, so it can be tested.
type Fetch = typeof fetch;
export type NewDeal = { name: string; note: string; url: string; ad: boolean; ends_at: string | null };
export type Shop = { id: string; name: string; url: string };
export const BOT = 'TennerSalesBot';

/** The biggest "up to 60% off" style claim a shopper would see on the page. */
export function saleIn(html: string): string | null {
  const text = html.replace(/<(script|style|noscript|template|svg)\b[\s\S]*?<\/\1>/gi, ' ').replace(/<!--[\s\S]*?-->/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;|&#160;/g, ' ').replace(/&percnt;|&#37;/g, '%').replace(/\s+/g, ' ');
  // Newsletter and student offers aren't sales, so they're skipped.
  const claims = [...text.matchAll(/(up to|save up to)\s*(\d{2})\s*(?:%|per ?cent)(?:\s*off)?/gi)].filter((m) => !/student|newsletter|sign up|first order|subscribe/i.test(text.slice(Math.max(0, m.index! - 60), m.index! + 80))).map((m) => Number(m[2])).filter((n) => n >= 10 && n <= 90);
  return claims.length ? `Up to ${Math.max(...claims)}% off` : null;
}
/** Follows the shop's robots.txt, the file that says what automatic visitors may open. */
export function mayVisit(robots: string, path: string) {
  let mine: string[] = [], everyone: string[] = [], agents: string[] = [], fresh = true, named = false;
  for (const line of robots.split(/\r?\n/)) {
    const m = line.replace(/#.*/, '').match(/^\s*(user-agent|allow|disallow)\s*:\s*(.*?)\s*$/i);
    if (!m) continue;
    const k = m[1].toLowerCase();
    if (k === 'user-agent') { if (!fresh) agents = []; agents.push(m[2].toLowerCase()); fresh = true; if (agents.includes(BOT.toLowerCase())) named = true; continue; }
    fresh = false;
    if (!m[2]) continue;
    const rule = `${k === 'allow' ? '+' : '-'}${m[2]}`;
    if (agents.includes(BOT.toLowerCase())) mine.push(rule); else if (agents.includes('*')) everyone.push(rule);
  }
  let best = { len: -1, ok: true };
  for (const r of named ? mine : everyone) {
    const p = r.slice(1), re = new RegExp('^' + p.replace(/[.+?^{}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\$$/, '$').replace(/\$(?!$)/g, '\\$'));
    if (re.test(path) && (p.length > best.len || (p.length === best.len && r[0] === '+'))) best = { len: p.length, ok: r[0] === '+' };
  }
  return best.ok;
}
const get = (url: string, f: Fetch) => f(url, { headers: { 'User-Agent': `${BOT}/1.0`, 'Accept-Language': 'en-GB', Accept: 'text/html,text/plain' }, signal: AbortSignal.timeout(12000) });

export async function checkShop(s: Shop, f: Fetch = fetch): Promise<{ status: 'sale' | 'no sale' | 'not allowed' | 'blocked' | 'error'; note?: string }> {
  try {
    const u = new URL(s.url), r = await get(`${u.origin}/robots.txt`, f);
    // If the shop won't show its rules because of a server fault, stay away.
    if (r.status >= 500) return { status: 'error' };
    if (r.ok && !mayVisit(await r.text(), u.pathname + u.search)) return { status: 'not allowed' };
    const page = await get(s.url, f);
    if ([401, 403, 429, 503].includes(page.status)) return { status: 'blocked' };
    if (!page.ok) return { status: 'error' };
    const note = saleIn((await page.text()).slice(0, 3_000_000));
    return note ? { status: 'sale', note } : { status: 'no sale' };
  } catch { return { status: 'error' }; }
}

/** Live UK offers from shops you've joined on Awin. These links pay commission, so they're marked as ads. */
export async function awinDeals(publisher: string, key: string, f: Fetch = fetch, now = new Date()): Promise<NewDeal[]> {
  const best = new Map<string, NewDeal & { pct: number }>();
  for (let page = 1; page <= 10; page++) {
    const r = await f(`https://api.awin.com/publisher/${publisher}/promotions`, { method: 'POST', headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ filters: { membership: 'joined', regionCodes: ['GB'], status: 'active', type: 'promotion' }, pagination: { page, pageSize: 200 } }) });
    if (!r.ok) throw new Error(`awin ${r.status}`);
    const j = await r.json(), list = Array.isArray(j) ? j : j.data ?? j.promotions ?? [];
    for (const p of list) {
      const name = String(p.advertiser?.name ?? '').replace(/\s*\(?\b(UK|GB)\b\)?$/i, '').trim(), title = String(p.title ?? '').trim(), url = String(p.urlTracking ?? '');
      if (!name || !title || !url.startsWith('https://') || p.advertiser?.joined === false || (p.endDate && new Date(p.endDate + (/Z$/.test(p.endDate) ? '' : 'Z')) < now)) continue;
      const pct = Number(title.match(/(\d{2})\s*%/)?.[1] ?? 0), old = best.get(name);
      if (!old || pct > old.pct) best.set(name, { name, note: title.slice(0, 90), url, ad: true, ends_at: p.endDate ? new Date(p.endDate + (/Z$/.test(p.endDate) ? '' : 'Z')).toISOString() : null, pct });
    }
    if (list.length < 200) break;
  }
  return [...best.values()].sort((a, b) => b.pct - a.pct).slice(0, 60).map(({ pct: _, ...d }) => d);
}
export async function inBatches<A, B>(list: A[], size: number, job: (a: A) => Promise<B>) { const out: B[] = []; for (let i = 0; i < list.length; i += size) out.push(...await Promise.all(list.slice(i, i + size).map(job))); return out; }
