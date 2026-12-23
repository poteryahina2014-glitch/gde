// Проверка базы «Где что лежит» без интернета (002, 003): время правок, памятки в «Задачах» при повторной отправке, напоминание заранее и пачки.
// Настоящей базы не касается: Postgres в памяти, SQL — по журналу «1. Общее\База\Запущено.txt» + 003.
// Запуск: node tests/baza.mjs      Ответ: 0 — всё прошло, 1 — ошибка.
import { buildSchema, readJournal } from '../../1. Общее/База/local.mjs';

const mine = 'Где что лежит\\supabase\\003_srok.sql', U = '00000000-0000-0000-0000-0000000000aa';
const db = await buildSchema([...readJournal().filter(f => f !== mine), mine, mine]); // дважды: повторный запуск не ломает
await db.exec(`insert into auth.users(id, email) values ('${U}', 'a@a');
  select set_config('request.jwt.claims', '{"sub":"${U}"}', false); set role authenticated;`);
const q = async (s, p) => (await db.query(s, p)).rows;
let bad = 0, n = 0;
const t = (name, ok, got) => { n++; if (!ok) bad++; console.log((ok ? 'ok   ' : 'ПЛОХО ') + name + (ok ? '' : ' — получилось: ' + JSON.stringify(got))); };
const id = k => '00000000-0000-4000-8000-' + String(k).padStart(12, '0');
const send = (k, name, place, on, at = '2026-12-20T10:00:00Z') => q(`insert into w_items(id, name, place_id, check_on, created_at) values ($1, $2, $3, $4, $5) on conflict (id) do nothing`, [id(k), name, place, on, at]);
const item = async k => (await q(`select name, place_id, check_on::text c, updated_at u from w_items where id = $1`, [id(k)]))[0];
const memos = k => q(`select title, plan::text p from memos where item_id = $1`, [id(k)]);

await q(`insert into w_places(id, name) values ($1, 'Рюкзак'), ($2, 'Шкаф')`, [id(1), id(2)]);
await send(10, 'Вода', id(1), '2027-01-15');
let m = await memos(10);
t('вещь со сроком — одна памятка', m.length === 1 && m[0].title === 'Заменить: Вода — Рюкзак, срок 15.01.2027' && m[0].p === '2027-01-15', m);
await q(`update memos set plan = '2027-01-20' where item_id = $1`, [id(10)]);
await send(10, 'Вода', id(1), '2027-01-15');
m = await memos(10);
t('та же вещь отправлена снова — памятка одна, отложенный день не сбит', m.length === 1 && m[0].p === '2027-01-20', m);
t('время новой вещи — когда добавили, а не когда дошла', (await item(10)).u.toISOString() === '2026-12-20T10:00:00.000Z', await item(10));

const edit = (k, set, at) => q(`update w_items set ${set}, updated_at = $2 where id = $1`, [id(k), at]);
await edit(10, `place_id = '${id(2)}'`, '2026-12-21T10:00:00Z');
await edit(10, `place_id = '${id(2)}'`, '2026-12-21T10:00:00Z');
m = await memos(10);
t('перенос отправлен дважды — памятка одна, с новым местом', m.length === 1 && m[0].title === 'Заменить: Вода — Шкаф, срок 15.01.2027' && m[0].p === '2027-01-20', m);
t('отложенная правка — со своим временем', (await item(10)).u.toISOString() === '2026-12-21T10:00:00.000Z', await item(10));
await edit(10, `check_on = '2027-02-01'`, '2026-12-21T11:00:00Z');
await edit(10, `check_on = '2027-02-01'`, '2026-12-21T11:00:00Z');
m = await memos(10);
t('новый срок отправлен дважды — памятка одна', m.length === 1 && m[0].p === '2027-02-01', m);
await edit(10, `note = 'x'`, '2999-01-01T00:00:00Z');
t('время из будущего обрезается', (await item(10)).u.getTime() <= Date.now() + 1000, await item(10));
await edit(10, `note = 'y'`, '2026-12-01T00:00:00Z');
t('старая правка другого поля не делает запись старее', Date.now() - (await item(10)).u.getTime() < 60000, await item(10));
await q(`insert into w_items(id, name) values ($1, 'Сразу')`, [id(11)]);
t('вещь со связью — время сейчас', Date.now() - (await item(11)).u.getTime() < 60000, await item(11));
await send(12, 'Спички', null, null);
await q(`update w_items set name = 'Спички 2' where id = $1`, [id(12)]);
t('обычная правка — сейчас', Date.now() - (await item(12)).u.getTime() < 60000, await item(12));

const memo = (await q(`select id from memos where item_id = $1`, [id(10)]))[0].id;
await q(`select memo_done($1, '2027-02-01', null, '2028-02-01')`, [memo]);
t('✓ в «Задачах» — новый срок у вещи и время правки сейчас', (await item(10)).c === '2028-02-01' && Date.now() - (await item(10)).u.getTime() < 60000, await item(10));
await q(`delete from memos where item_id = $1`, [id(10)]);
await send(10, 'Вода', id(1), '2027-01-15');
t('памятку удалили, вещь отправлена снова — памятка не вернулась', (await memos(10)).length === 0 && (await item(10)).c === null, await item(10));

await q(`update w_places set name = 'Рюкзак 2', updated_at = '2026-12-21T10:00:00Z' where id = $1`, [id(1)]);
await q(`insert into w_rules(id, name) values ($1, 'Вода')`, [id(20)]);
await q(`update w_rules set need = 2 where id = $1`, [id(20)]);
const pl = (await q(`select updated_at u from w_places where id = $1`, [id(1)]))[0], ru = (await q(`select updated_at u from w_rules where id = $1`, [id(20)]))[0];
t('места и правила — тоже со временем правки', pl.u?.toISOString() === '2026-12-21T10:00:00.000Z' && Date.now() - ru.u?.getTime() < 60000, [pl, ru]);
await q(`delete from w_places where id = $1`, [id(2)]);
t('место удалили — вещь осталась без места', (await item(10)).place_id === null, await item(10));

// напоминание заранее, виды, пачки
const one = async (s, p) => (await q(s, p))[0];
for (const [on, l, r] of [['2027-10-16', '2m', '2027-08-16'], ['2027-03-31', '1m', '2027-02-28'], ['2028-03-31', '1m', '2028-02-29'], ['2027-01-31', '2m', '2026-11-30'], ['2027-01-05', '1w', '2026-12-29'], ['2027-01-05', '2w', '2026-12-22'], ['2027-01-05', '0', '2027-01-05'], ['2027-08-31', '6m', '2027-02-28']])
  t(`день напоминания ${on} за ${l}`, (await one(`select w_remind($1, $2)::text d`, [on, l])).d === r, on);
await q(`insert into w_kinds(code, lead) values ('food', '2m'), ('med', '1m')`);
const full = async k => one(`select check_on::text c, packs, qty, kind, lead from w_items where id = $1`, [id(k)]);
const P = (...a) => JSON.stringify(a);
await q(`insert into w_items(id, name, place_id, qty, kind, packs) values ($1, 'Кофе', $2, 3, 'food', $3)`, [id(30), id(1), P({ n: 1, on: '2028-05-18' }, { n: 1, on: '2027-10-16' }, { n: 1, on: '2028-06-08' })]);
m = await memos(30);
t('пачки — одна памятка, за 2 месяца до ближайшей', m.length === 1 && m[0].p === '2027-08-16' && m[0].title === 'Заменить: Кофе — Рюкзак 2, срок 16.10.2027' && (await full(30)).c === '2027-10-16', [m, await full(30)]);
await q(`update memos set plan = '2027-08-23' where item_id = $1`, [id(30)]);
await q(`update w_items set note = 'x', name = 'Кофе молотый' where id = $1`, [id(30)]);
m = await memos(30); t('отложила в «Задачах», потом поменяла название — день не сбит', m[0].p === '2027-08-23' && /Кофе молотый/.test(m[0].title), m);
await q(`update w_kinds set lead = '1m' where code = 'food'`);
m = await memos(30); t('у вида другое «напомнить» — отложенная памятка на месте', m[0].p === '2027-08-23', m);
const mid = async k => (await one(`select id from memos where item_id = $1`, [id(k)])).id;
const mk = await mid(30);
await q(`select memo_done($1, '2027-08-20', null, null)`, [mk]);
m = await memos(30); let f = await full(30);
t('✓ без нового срока — пачка ушла, та же памятка перешла на следующую', await mid(30) === mk && m[0].p === '2028-04-18' && f.qty === 2 && f.packs.length === 2 && f.c === '2028-05-18', [m, f]);
await q(`select memo_done($1, '2028-04-20', 'купила', '2029-01-10')`, [mk]);
m = await memos(30); f = await full(30);
t('✓ с новым сроком — он вместо ближайшего, памятка про следующую', m[0].p === '2028-05-08' && f.qty === 2 && f.c === '2028-06-08' && f.packs[1].on === '2029-01-10', [m, f]);
t('история замен цела', (await q(`select 1 from memo_log where memo_id = $1`, [mk])).length === 2);
await q(`update w_items set check_on = '2028-07-01' where id = $1`, [id(30)]);
f = await full(30); t('старая версия приложения поменяла дату — она у ближайшей пачки', f.c === '2028-07-01' && f.packs[0].on === '2028-07-01' && f.packs.length === 2, f);
await q(`delete from memos where item_id = $1`, [id(30)]);
f = await full(30); t('памятку удалили — сроки сняты, вещь осталась', f.c === null && f.packs === null && f.qty === 2, f);
await q(`insert into w_items(id, name, kind, packs) values ($1, 'Шампунь', 'care', $2)`, [id(31), P({ m: 1, on: '2028-12-01' })]);
m = await memos(31); t('только месяц — в названии месяц; вида нет в таблице — в день срока', m[0].title === 'Заменить: Шампунь, срок 12.2028' && m[0].p === '2028-12-01', m);
await q(`update w_items set lead = '3m' where id = $1`, [id(31)]);
m = await memos(31); t('своё «напомнить» у вещи', m[0].p === '2028-09-01', m);
await q(`update w_items set packs = null where id = $1`, [id(31)]);
m = await memos(31); t('сняли «месяц» — дата осталась, название с днём', m[0].title === 'Заменить: Шампунь, срок 01.12.2028' && m[0].p === '2028-09-01', m);
await q(`select memo_done($1, '2028-09-01', null, '2028-12-01')`, [await mid(31)]);
await q(`update memos set plan = '2028-10-01' where item_id = $1`, [id(31)]);
await q(`select memo_done($1, '2028-09-01', null, '2028-12-01')`, [await mid(31)]);
m = await memos(31); t('✓ с тем же сроком — день снова по правилу', m[0].p === '2028-09-01', m);
await q(`insert into w_items(id, name, kind, check_on) values ($1, 'Спазмалгон', 'med', '2027-02-01'), ($2, 'Йод', 'med', '2027-03-01')`, [id(32), id(33)]);
await q(`update w_items set lead = '2w' where id = $1`, [id(33)]);
await q(`update w_kinds set lead = '3m' where code = 'med'`);
t('у вида другое «напомнить» — памятка переехала, а со своим «напомнить» — нет', (await memos(32))[0].p === '2026-11-01' && (await memos(33))[0].p === '2027-02-15', [await memos(32), await memos(33)]);
await q(`update w_items set check_on = null, packs = null where id = $1`, [id(32)]);
t('срок сняли — памятки нет', (await memos(32)).length === 0);
await q(`select memo_done($1, '2027-02-15', null, null)`, [await mid(33)]);
t('✓ одной даты без нового срока — как раньше: дата снята, памятки нет', (await memos(33)).length === 0 && (await full(33)).c === null, await full(33));
await q(`insert into memos(id, title, unit) values ($1, 'Врач', 'month')`, [id(90)]);
await q(`select memo_done($1, '2027-01-01', null, '2027-07-01')`, [id(90)]);
t('обычная памятка (врач) — как раньше', (await one(`select plan::text p from memos where id = $1`, [id(90)])).p === '2027-07-01');

console.log(bad ? `\nПЛОХО: ${bad} из ${n}` : `\nВсё хорошо: ${n} из ${n}`);
process.exit(bad ? 1 : 0);
