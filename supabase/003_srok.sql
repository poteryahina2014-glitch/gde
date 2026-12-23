-- Напоминание заранее, виды вещей и пачки с разными сроками (карточка ^i20261212-01, 23.12.2026). Можно запускать повторно.
-- Имеющиеся вещи не меняет: новые столбцы пустые. У памяток о сроках в конце названия появится сам срок; день — прежний,
-- пока у вещи не указан вид или своё «Напомнить».
-- Нужны 001, 002 и «Task meneger\supabase\030_memo_items.sql». Запустили 030 ещё раз — запустить 002 и этот файл: здесь новее
-- w_item_memo, w_place_memo и memo_done. День напоминания так же считает docs/vidy.js.

alter table w_items add column if not exists kind text;    -- вид: food, med, care… (список — docs/vidy.js); пусто — «Остальное»
alter table w_items add column if not exists lead text;    -- за сколько напомнить; пусто — как у вида
alter table w_items add column if not exists packs jsonb;  -- [{"on":"2027-10-16","n":1,"m":1}]: срок, сколько штук, m — известен только месяц; check_on — ближайший
alter table w_items drop constraint if exists w_items_lead_check;
alter table w_items add constraint w_items_lead_check check (lead in ('0', '1w', '2w', '1m', '2m', '3m', '6m'));
alter table w_items drop constraint if exists w_items_packs_check;
alter table w_items add constraint w_items_packs_check check (packs is null or jsonb_typeof(packs) = 'array');

-- «напомнить» по умолчанию у каждого вида
create table if not exists w_kinds (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  code text not null,
  lead text not null default '0' check (lead in ('0', '1w', '2w', '1m', '2m', '3m', '6m')),
  created_at timestamptz not null default now(),
  updated_at timestamptz,
  unique (user_id, code)
);
alter table w_kinds enable row level security;
drop policy if exists own on w_kinds;
create policy own on w_kinds for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update, delete on w_kinds to authenticated;
revoke all on w_kinds from anon;
do $$ begin
  alter publication supabase_realtime add table w_kinds;
exception when duplicate_object then null;
end $$;
drop trigger if exists w_touch on w_kinds;
create trigger w_touch before update on w_kinds for each row execute function w_touch();

insert into w_kinds (user_id, code, lead)
select u.user_id, k.code, k.lead
from (select distinct user_id from w_places) u
cross join (values ('food', '2m'), ('med', '1m'), ('care', '1m'), ('home', '0'), ('tech', '0'), ('wear', '0'), ('doc', '0'), ('other', '0')) k(code, lead)
on conflict (user_id, code) do nothing;

create or replace function w_remind(p_on date, p_lead text) returns date
language sql immutable set search_path = public as $$
  select case p_lead when '1w' then p_on - 7 when '2w' then p_on - 14
    when '1m' then (p_on - interval '1 month')::date when '2m' then (p_on - interval '2 months')::date
    when '3m' then (p_on - interval '3 months')::date when '6m' then (p_on - interval '6 months')::date else p_on end
$$;
create or replace function w_lead(p_user uuid, p_kind text, p_lead text) returns text
language sql stable set search_path = public as $$
  select coalesce(p_lead, (select lead from w_kinds where user_id = p_user and code = coalesce(p_kind, 'other')), '0')
$$;
create or replace function w_packs_sort(p jsonb) returns jsonb
language sql immutable set search_path = public as $$
  select jsonb_agg(x order by x->>'on') from jsonb_array_elements(p) x
$$;
-- «Заменить: Кофе — НЗ, срок 16.10.2027» (или «срок 12.2028»). Начало «Заменить: » убирает memo.js «Задач»
create or replace function w_item_title(p_name text, p_place uuid, p_on date, p_packs jsonb) returns text
language sql stable set search_path = public as $$
  select w_memo_title(p_name, p_place) || ', срок ' || to_char(p_on, case when p_packs->0 ? 'm' then 'MM.YYYY' else 'DD.MM.YYYY' end)
$$;
revoke all on function w_remind(date, text), w_lead(uuid, text, text), w_packs_sort(jsonb), w_item_title(text, uuid, date, jsonb) from public, anon;
grant execute on function w_remind(date, text), w_lead(uuid, text, text), w_packs_sort(jsonb), w_item_title(text, uuid, date, jsonb) to authenticated;

-- Пачки и ближайший срок — всегда заодно, кто бы ни менял: новое приложение (пачки), старая версия из кэша или «Задачи» (check_on).
-- Имя раньше w_touch по алфавиту: время правки ставится после.
create or replace function w_item_packs() returns trigger
language plpgsql set search_path = public as $$
declare p jsonb := new.packs;
begin
  if p = '[]'::jsonb then p := null; end if;
  if tg_op = 'UPDATE' and p is not distinct from old.packs then
    if new.check_on is distinct from old.check_on and p is not null then   -- поменяли только дату: она у ближайшей пачки
      if new.check_on is null or jsonb_array_length(p) = 1 then p := null;
      else p := jsonb_set(p, '{0}', ((p->0) - 'm') || jsonb_build_object('on', new.check_on)); end if;
    end if;
  elsif tg_op = 'UPDATE' and p is null and new.check_on is not distinct from old.check_on then
    if jsonb_array_length(old.packs) > 1 then new.check_on := null; end if;  -- у одной пачки сняли только «месяц» — дата остаётся
  end if;
  if p is not null then
    p := w_packs_sort(p);
    new.check_on := (p->0->>'on')::date;
  end if;
  new.packs := p;
  return new;
end $$;
drop trigger if exists w_item_packs on w_items;
create trigger w_item_packs before insert or update on w_items for each row execute function w_item_packs();

-- Срок у вещи → памятка в день напоминания. День меняется, только когда поменялся срок или «за сколько»; иначе отложенный
-- в «Задачах» день не возвращается.
create or replace function w_item_memo() returns trigger
language plpgsql set search_path = public as $$
declare d date := w_remind(new.check_on, w_lead(new.user_id, new.kind, new.lead)); t text;
begin
  if new.check_on is null then
    delete from memos where item_id = new.id;
    return null;
  end if;
  t := w_item_title(new.name, new.place_id, new.check_on, new.packs);
  if tg_op = 'INSERT' or new.check_on is distinct from old.check_on
    or d is distinct from w_remind(old.check_on, w_lead(old.user_id, old.kind, old.lead)) then
    insert into memos (user_id, title, grp, unit, plan, item_id)
    values (new.user_id, t, 'spoiled', 'week', d, new.id)
    on conflict (item_id) do update set title = excluded.title, plan = excluded.plan;
  else
    update memos set title = t where item_id = new.id and title is distinct from t;
  end if;
  return null;
end $$;

create or replace function w_place_memo() returns trigger
language plpgsql set search_path = public as $$
begin
  update memos m set title = w_item_title(i.name, i.place_id, i.check_on, i.packs)
  from w_items i
  where m.item_id = i.id and i.check_on is not null and i.place_id in (
    with recursive sub as (
      select new.id as id, 0 as lvl
      union all
      select p.id, sub.lvl + 1 from w_places p join sub on p.parent_id = sub.id where sub.lvl < 20
    ) select id from sub);
  return null;
end $$;

-- У вида поменяли «напомнить» — переезжают памятки его вещей, кроме тех, где своё «Напомнить» или день отложен в «Задачах»
create or replace function w_kind_memo() returns trigger
language plpgsql set search_path = public as $$
declare was text := '0';
begin
  if tg_op = 'UPDATE' then was := old.lead; end if;
  update memos m set plan = w_remind(i.check_on, new.lead)
  from w_items i
  where m.item_id = i.id and i.user_id = new.user_id and coalesce(i.kind, 'other') = new.code and i.lead is null
    and i.check_on is not null and m.plan = w_remind(i.check_on, was);
  return null;
end $$;
drop trigger if exists w_kind_memo on w_kinds;
create trigger w_kind_memo after insert or update of lead on w_kinds for each row execute function w_kind_memo();

-- ✓ в «Задачах». Пачек несколько — отметка про ближайшую: новый срок встаёт вместо её срока; без срока она уходит вместе
-- со своими штуками, и памятка переходит на следующую. Одна дата — как раньше.
create or replace function memo_done(p_id uuid, p_on date, p_said text, p_next date)
returns void language plpgsql security invoker set search_path = public as $$
declare it uuid; pk jsonb;
begin
  update memos set plan = case when item_id is null then p_next else plan end, booked_task = null where id = p_id returning item_id into it;
  if not found then raise exception 'памятки нет'; end if;
  insert into memo_log (memo_id, done_on, said) values (p_id, p_on, nullif(trim(p_said), ''));
  if it is null then return; end if;
  select packs into pk from w_items where id = it;
  if jsonb_array_length(coalesce(pk, '[]'::jsonb)) > 1 and p_next is null then
    update w_items set packs = pk - 0, qty = greatest(qty - coalesce((pk->0->>'n')::int, 1), 0) where id = it;
  else
    update w_items set check_on = p_next where id = it;
  end if;
  -- срок мог совпасть с прежним, тогда триггер промолчал, а день у памятки — ещё старый или отложенный
  update memos m set plan = w_remind(i.check_on, w_lead(i.user_id, i.kind, i.lead)) from w_items i
  where m.item_id = it and i.id = it and i.check_on is not null;
end $$;
revoke all on function memo_done(uuid, date, text, date) from public, anon;
grant execute on function memo_done(uuid, date, text, date) to authenticated;

-- имеющиеся памятки: срок в название, день не трогаем
update memos m set title = w_item_title(i.name, i.place_id, i.check_on, i.packs)
from w_items i where m.item_id = i.id and i.check_on is not null;
