// Turns the server's switches into something the app can trust. Anything odd is ignored.
export type Live = { ebay: boolean; revenueCat: string; privacy: string };
export function readSettings(rows: unknown, built: Live): Live {
  const m = new Map((Array.isArray(rows) ? rows : []).map((r) => [String(r?.key), String(r?.value ?? '')])), rc = m.get('revenuecat_ios_key') ?? '', p = m.get('privacy_url') ?? '';
  return { ebay: built.ebay || m.get('ebay_on') === 'true', revenueCat: built.revenueCat || (/^appl_\w+$/.test(rc) ? rc : ''), privacy: built.privacy || (/^https:\/\/\S+$/.test(p) ? p : '') };
}
