// Проверка базы «Где что лежит» без интернета (002_offline.sql): время правок и памятки в «Задачах» при повторной отправке.
// Настоящей базы не касается: Postgres в памяти, SQL — по журналу «1. Общее\База\Запущено.txt» + 002.
// Запуск: node tests/baza.mjs      Ответ: 0 — всё прошло, 1 — ошибка.
import { buildSchema, readJournal } from '../../1. Общее/База/local.mjs';

const mine = 'Где что лежит\\supabase\\002_offline.sql', U = '00000000-0000-0000-0000-0000000000aa';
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
t('вещь со сроком — одна памятка', m.length === 1 && m[0].title === 'Заменить: Вода — Рюкзак' && m[0].p === '2027-01-15', m);
await q(`update memos set plan = '2027-01-20' where item_id = $1`, [id(10)]);
await send(10, 'Вода', id(1), '2027-01-15');
m = await memos(10);
t('та же вещь отправлена снова — памятка одна, отложенный день не сбит', m.length === 1 && m[0].p === '2027-01-20', m);
t('время новой вещи — когда добавили, а не когда дошла', (await item(10)).u.toISOString() === '2026-12-20T10:00:00.000Z', await item(10));

const edit = (k, set, at) => q(`update w_items set ${set}, updated_at = $2 where id = $1`, [id(k), at]);
await edit(10, `place_id = '${id(2)}'`, '2026-12-21T10:00:00Z');
await edit(10, `place_id = '${id(2)}'`, '2026-12-21T10:00:00Z');
m = await memos(10);
t('перенос отправлен дважды — памятка одна, с новым местом', m.length === 1 && m[0].title === 'Заменить: Вода — Шкаф' && m[0].p === '2027-01-20', m);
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

console.log(bad ? `\nПЛОХО: ${bad} из ${n}` : `\nВсё хорошо: ${n} из ${n}`);
process.exit(bad ? 1 : 0);
