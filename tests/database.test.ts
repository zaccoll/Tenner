// Runs the real SQL in a throwaway Postgres to prove people can only see and change what they should.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
const A = '00000000-0000-0000-0000-00000000000a', B = '00000000-0000-0000-0000-00000000000b', C = '00000000-0000-0000-0000-00000000000c';
test('racing is private and can’t be tampered with', async () => {
  const db = new PGlite();
  await db.exec(`create role anon; create role authenticated; create role service_role; create schema auth; create table auth.users(id uuid primary key); insert into auth.users values ('${A}'),('${B}'),('${C}');
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('app.uid', true), '')::uuid $$; grant usage on schema auth, public to anon, authenticated; alter default privileges in schema public grant all on tables to anon, authenticated;`);
  for (const f of readdirSync('supabase/migrations').sort()) await db.exec(readFileSync(`supabase/migrations/${f}`, 'utf8'));
  const as = async (role: string, id: string, sql: string) => { await db.exec(`reset role; select set_config('app.uid','${id}',false); set role ${role};`); try { return (await db.query<any>(sql)).rows; } finally { await db.exec('reset role'); } };
  const code = (await as('authenticated', A, `select start_race('Mates','Zac') c`))[0].c;
  assert.match(code, /^[A-HJKMNP-Z2-9]{8}$/);
  assert.equal((await as('authenticated', B, 'select * from racers')).length, 0);
  await as('authenticated', B, `select join_race(' ${code.toLowerCase()} ','Sam')`);
  assert.equal((await as('authenticated', B, 'select * from racers')).length, 2);
  assert.equal((await as('authenticated', C, 'select * from races')).length, 0);
  await as('authenticated', B, 'select send_score(55.5, 2, 4)');
  assert.deepEqual((await as('authenticated', A, 'select name, pot::float pot from racers order by pot desc')), [{ name: 'Sam', pot: 55.5 }, { name: 'Zac', pot: 10 }]);
  for (const q of [`update racers set pot = 999`, `delete from racers`, `insert into picks(name) values ('x')`, `delete from deals`]) await assert.rejects(as('authenticated', B, q), /permission denied/);
  await assert.rejects(as('anon', '', `select start_race('x','y')`), /permission denied/);
  await assert.rejects(as('authenticated', C, `select join_race('WRONG','x')`), /no such race/);
  await assert.rejects(as('authenticated', A, `select start_race('x','y')`), /already racing/);
  assert.equal((await as('anon', '', 'select * from picks')).length, 0);
  // Friends and the leaderboard
  const say = async (id: string, q: string) => (await as('authenticated', id, q))[0]?.r;
  const board = async (id: string, scope: string, by = 'profit', month = false) => (await as('authenticated', id, `select name, rank::int, me from leaderboard('${scope}','${by}',${month})`)).map((x) => `${x.rank}${x.name}${x.me ? '*' : ''}`).join(' ');
  const ca = await say(A, `select save_profile('Zac', false) r`), cb = await say(B, `select save_profile('Sam', true) r`); await say(C, `select save_profile('Cat', true) r`);
  assert.equal(await say(A, `select save_profile('Zac', false) r`), ca);
  for (const n of ['x', 'Sh it head', 'www.spam', '<b>hi', 'Tenner Admin']) await assert.rejects(say(C, `select save_profile('${n}', true) r`), /bad name/);
  const m = new Date().toISOString().slice(0, 7), score = (p: number, n: number, mp: number, mo = m) => `select send_scores('{"pot":20,"step":1,"profit":${p},"sold":${n},"takings":${p * 2},"month":"${mo}","m_profit":${mp},"m_sold":1,"m_takings":5}') r`;
  await say(A, score(50, 2, 5)); await say(B, score(30, 9, 30)); await say(C, score(90, 1, 90, '2020-01'));
  assert.equal(await board(A, 'friends'), '1Zac*'); assert.equal(await board(A, 'everyone'), '1Cat 2Zac* 3Sam');
  assert.equal(await board(B, 'everyone'), '1Cat 2Sam*'); // Zac chose not to be public
  assert.equal(await say(A, `select add_friend('${cb.toLowerCase()}') r`), 'Sam');
  assert.equal(await board(A, 'friends'), '1Zac*'); assert.equal((await as('authenticated', B, 'select state from my_friends()'))[0].state, 'wants');
  await say(A, `select accept_friend('${B}') r`); assert.equal(await board(A, 'friends'), '1Zac*'); // you can't accept your own request
  await say(B, `select accept_friend('${A}') r`);
  assert.equal(await board(A, 'friends'), '1Zac* 2Sam'); assert.equal(await board(A, 'friends', 'sold'), '1Sam 2Zac*'); assert.equal(await board(A, 'friends', 'profit', true), '1Sam 2Zac*');
  assert.equal(await board(B, 'everyone', 'profit', true), '1Sam*'); // an old month counts as nothing this month
  await assert.rejects(say(A, `select add_friend('${ca}') r`), /that is you/); await assert.rejects(say(A, `select add_friend('NOPE') r`), /no such code/);
  // eBay checked: typed scores count for nothing here
  const ck = async (id: string, by = 'takings', month = false) => (await as('authenticated', id, `select name, rank::int, me from checked_board('everyone','${by}',${month})`)).map((x) => `${x.rank}${x.name}${x.me ? '*' : ''}`).join(' ');
  assert.equal(await ck(B), '1Sam*');
  await db.exec(`insert into ebay_links values ('${C}','e3','t'),('${A}','e9','t'); insert into checked_flips values ('x1','${C}',now()::date,40,1,'y1',10),('x2','${C}','2020-01-01',500,0,null,null),('x3','${A}',now()::date,900,0,null,null)`);
  assert.equal(await ck(B), '1Cat 2Sam*'); assert.equal((await as('authenticated', C, `select profit::float p from checked_board('everyone','profit',true)`))[0].p, 29);
  await assert.rejects(db.exec(`insert into checked_flips values ('x1','${A}',now()::date,40,1,null,null)`), /duplicate/); await assert.rejects(db.exec(`insert into ebay_links values ('${B}','e3','t')`), /duplicate/);
  await assert.rejects(as('authenticated', B, `insert into checked_flips values ('z','${B}',now()::date,1,0,null,null)`), /permission denied/);
  await db.exec(`delete from ebay_links where ebay_user in ('e3','e9')`); assert.equal((await db.query('select * from checked_flips')).rows.length, 0);
  await say(B, `select report_user('${C}', 'rude') r`); assert.equal(await board(B, 'everyone'), '1Sam*'); assert.equal(await board(C, 'everyone'), '1Cat*'); await assert.rejects(say(C, `select add_friend('${cb}') r`), /no such code/);
  await say(B, `select block_user('${A}') r`); assert.equal(await board(A, 'friends'), '1Zac*');
  for (const q of ['select * from profiles', 'select * from friends', 'select * from blocks', 'select * from reports', `update profiles set profit = 9`]) await assert.rejects(as('authenticated', B, q), /permission denied/);
  await assert.rejects(as('anon', '', `select * from leaderboard('everyone','profit',false)`), /permission denied/);

  for (const q of ['select * from ebay_links', 'select * from ebay_states', 'select * from shops', `select replace_deals('shop','[]')`]) await assert.rejects(as('authenticated', B, q), /permission denied/);
  await db.exec(`insert into deals(name,url) values ('Mine','https://a.test'); insert into ebay_links values ('${B}','e1','t')`);
  const row = JSON.stringify([{ name: 'END.', note: 'Up to 60% off', url: 'https://e.test', ad: false, ends_at: null }]);
  for (let k = 0; k < 2; k++) await as('service_role', '', `select replace_deals('shop','${row}')`);
  assert.deepEqual((await as('anon', '', 'select name from deals order by position')).map((x) => x.name), ['Mine', 'END.']);
  await as('authenticated', B, 'select delete_me()'); assert.equal((await db.query('select * from ebay_links')).rows.length, 0); await as('authenticated', A, 'select leave_race()');
  assert.deepEqual((await db.query<any>(`select (select count(*)::int from races) r, (select count(*)::int from auth.users) u`)).rows[0], { r: 0, u: 2 }); assert.equal((await db.query('select * from profiles')).rows.length, 2);
});

test('the daily update sets itself up, and its password stays on the server', async () => {
  const db = new PGlite(), no = (role: string, sql: string) => assert.rejects(async () => { await db.exec(`set role ${role}`); try { await db.query(sql); } finally { await db.exec('reset role'); } }, /permission denied|row-level/);
  await db.exec(`create role anon; create role authenticated; create role service_role; create schema auth; create table auth.users(id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$ select null::uuid $$; grant usage on schema auth, public to anon, authenticated; alter default privileges in schema public grant all on tables to anon, authenticated;
    create schema net; create table net.calls(url text, headers jsonb); create function net.http_post(url text, headers jsonb, body jsonb, timeout_milliseconds int) returns bigint language sql as $$ insert into net.calls values (url, headers) returning 1::bigint $$;`);
  for (const f of readdirSync('supabase/migrations').sort()) await db.exec(readFileSync(`supabase/migrations/${f}`, 'utf8'));
  const calls = async () => (await db.query<any>('select * from net.calls')).rows, pass = (await db.query<any>(`select value from server_keys`)).rows[0].value;
  assert.match(pass, /^[0-9a-f]{64}$/);
  await db.query('select run_sales_update(true)'); assert.equal((await calls()).length, 1); assert.equal((await calls())[0].headers['x-cron-secret'], pass);
  await db.exec('update shops set checked_at = now()'); await db.query('select run_sales_update(true)'); assert.equal((await calls()).length, 1);
  await db.query('select run_sales_update()'); assert.equal((await calls()).length, 2);
  for (const r of ['anon', 'authenticated']) { await no(r, 'select * from server_keys'); await no(r, 'select run_sales_update()'); await no(r, `update app_settings set value = 'true'`); }
  await db.exec('set role anon'); assert.equal((await db.query('select * from app_settings')).rows.length, 3); await db.exec('reset role');
});
