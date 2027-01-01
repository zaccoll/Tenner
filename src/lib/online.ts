// The only file that talks to a server. If Supabase isn't set up, `online` is false and the app hides racing.
import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as WebBrowser from 'expo-web-browser';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { useEffect, useState } from 'react';
import type { scores, ShopSale } from './engine';
import { SUPABASE_KEY, SUPABASE_URL } from './config';
import { DEALS, PICKS, type Deal, type Pick } from './content';

export const online = !!SUPABASE_URL && !!SUPABASE_KEY;
let client: SupabaseClient | null = null;
const db = () => (client ??= createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { storage: AsyncStorage, persistSession: true, autoRefreshToken: true, detectSessionInUrl: false } }));

export type Racer = { user_id: string; name: string; pot: number; step: number; sold: number; updated_at: string };
export type Race = { code: string; name: string; me: string; racers: Racer[] };

/** No email or password: each phone gets its own private account the first time it races. */
async function signIn() {
  const s = await db().auth.getSession();
  if (s.data.session) return s.data.session.user.id;
  const r = await db().auth.signInAnonymously();
  if (r.error || !r.data.user) throw r.error ?? new Error('sign in');
  return r.data.user.id;
}
const must = <T>(r: { data: T; error: { message: string } | null }) => { if (r.error) throw new Error(r.error.message); return r.data; };

export async function myRace(): Promise<Race | null> {
  if (!(await db().auth.getSession()).data.session) return null;
  const me = await signIn(), races = must(await db().from('races').select('id, code, name').limit(1)) as { id: string; code: string; name: string }[];
  if (!races[0]) return null;
  const racers = must(await db().from('racers').select('user_id, name, pot, step, sold, updated_at').eq('race_id', races[0].id).order('pot', { ascending: false })) as Racer[];
  return { code: races[0].code, name: races[0].name, me, racers: racers.map((r) => ({ ...r, pot: Number(r.pot) })) };
}
export async function startRace(raceName: string, myName: string) { await signIn(); must(await db().rpc('start_race', { race_name: raceName, my_name: myName })); }
export async function joinRace(code: string, myName: string) { await signIn(); must(await db().rpc('join_race', { join_code: code, my_name: myName })); }

/** The switches saved on the server. See live.ts. */
export const askLive = async () => must(await db().from('app_settings').select('key, value')) as { key: string; value: string }[];
async function ebay<R>(action: string, more: object = {}): Promise<R> {
  const r = await db().functions.invoke('ebay', { body: { action, ...more } });
  if (!r.error) return r.data as R;
  throw new Error((r.error as { context?: Response }).context?.status === 409 ? 'reconnect' : 'ebay');
}
/** null means eBay isn't connected yet. */
export type EbayList = { sales: ShopSale[]; buys: ShopSale[] };
export async function ebayList(): Promise<EbayList | null> {
  if (!(await db().auth.getSession()).data.session) return null;
  const r = await ebay<{ linked: boolean } & Partial<EbayList>>('sales');
  return r.linked ? { sales: r.sales ?? [], buys: r.buys ?? [] } : null;
}
/** Asks the server to confirm prices with eBay. Only the pairing is sent, never a price. Returns the sales that passed. */
export async function checkFlips(flips: { sale: string; buy?: string }[]): Promise<string[] | null> {
  if (!(await db().auth.getSession()).data.session) return null;
  return (await ebay<{ checked?: string[] }>('check', { flips })).checked ?? null;
}
/** Opens eBay's own sign-in page. The app never sees the password. */
export async function connectEbay(): Promise<boolean> {
  await signIn();
  const { url } = await ebay<{ url: string }>('start'), r = await WebBrowser.openAuthSessionAsync(url, 'tenner://ebay');
  if (r.type !== 'success') return false;
  const q = new URL(r.url).searchParams, code = q.get('code'), state = q.get('state');
  if (!code || !state) return false;
  await ebay('finish', { code, state });
  return true;
}
export const disconnectEbay = () => ebay('unlink');

export async function leaveRace() { must(await db().rpc('leave_race')); }
export async function deleteOnline() {
  if (!(await db().auth.getSession()).data.session) return;
  must(await db().rpc('delete_me'));
  await db().auth.signOut({ scope: 'local' });
}
export async function sendScore(p: ReturnType<typeof scores>) {
  if (!(await db().auth.getSession()).data.session) return;
  const r = await Promise.all([db().rpc('send_score', { new_pot: p.pot, new_step: p.step, new_sold: p.sold }), db().rpc('send_scores', { s: p })]);
  r.forEach(must);
}

export type Profile = { name: string; code: string; everyone: boolean; hidden: boolean };
export type Friend = { user_id: string; name: string; state: 'friend' | 'asked' | 'wants' };
export type SortBy = 'profit' | 'sold' | 'takings';
export type BoardRow = { rank: number; user_id: string; name: string; me: boolean; profit: number; sold: number; takings: number; step: number };
const call = async <T,>(fn: string, args?: object) => must(await db().rpc(fn, args)) as T;
export async function myProfile(): Promise<Profile | null> { return (await db().auth.getSession()).data.session ? (await call<Profile[]>('my_profile'))[0] ?? null : null; }
export async function saveProfile(name: string, everyone: boolean) { await signIn(); await call('save_profile', { my_name: name, show_everyone: everyone }); }
export const myFriends = () => call<Friend[]>('my_friends');
export const addFriend = (code: string) => call<string>('add_friend', { friend_code: code });
export const acceptFriend = (who: string) => call('accept_friend', { who });
export const removeFriend = (who: string) => call('remove_friend', { who });
export const blockUser = (who: string) => call('block_user', { who });
export const reportUser = (who: string, why: string) => call('report_user', { who, why });
export async function board(scope: 'friends' | 'everyone', by: SortBy, month: boolean, checked: boolean): Promise<BoardRow[]> { return (await call<BoardRow[]>(checked ? 'checked_board' : 'leaderboard', { scope, sort_by: by, this_month: month })).map((r) => ({ ...r, rank: Number(r.rank), profit: Number(r.profit), takings: Number(r.takings) })); }

const CACHE = 'tenner.lists.v1';
type Lists = { deals: Deal[]; picks: Pick[] };
/** Sale links and picks. Uses the online lists if they're set up, then the last ones seen, then the built-in ones. */
export function useLists(): Lists {
  const [l, setL] = useState<Lists>({ deals: DEALS, picks: PICKS });
  useEffect(() => {
    if (!online) return;
    let stop = false;
    (async () => {
      const old = await AsyncStorage.getItem(CACHE).catch(() => null);
      if (old && !stop) try { setL(JSON.parse(old)); } catch { /* use the built-in lists */ }
      const [d, p] = await Promise.all([db().from('deals').select('id, name, note, url, ad, checked_at, ends_at').order('position'), db().from('picks').select('id, name, note, pay, sell').order('created_at', { ascending: false })]);
      if (d.error || p.error || stop) return;
      const next = { deals: (d.data as Deal[]).filter((x) => !x.ends_at || new Date(x.ends_at) > new Date()), picks: (p.data as Pick[]).map((x) => ({ ...x, pay: Number(x.pay), sell: Number(x.sell) })) };
      setL(next); AsyncStorage.setItem(CACHE, JSON.stringify(next)).catch(() => {});
    })().catch(() => {});
    return () => { stop = true; };
  }, []);
  return l;
}
