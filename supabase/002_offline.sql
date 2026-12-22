-- Работа без интернета (карточка «Работа без интернета», 22.12.2026). Имеющиеся данные не меняет: у мест и правил — новый
-- пустой столбец updated_at. Приложение работает и без этого файла. Можно запускать повторно.
-- Зачем: при споре «телефон без связи / ПК» побеждает более новая правка, а для этого база должна знать, когда правили.
-- Время отложенной правки приходит с устройства в самом поле updated_at; из будущего — обрезается до «сейчас».
-- Памятки в «Задачах» по-прежнему делает триггер w_item_memo (030_memo_items.sql): повторная отправка той же вещи
-- (insert … on conflict do nothing) его не запускает, второй памятки не будет.
-- Запустили 030_memo_items.sql ещё раз — запустить и этот файл: там старый w_item_touch, он затирает время правки.

alter table w_places add column if not exists updated_at timestamptz;
alter table w_rules add column if not exists updated_at timestamptz;

create or replace function w_touch() returns trigger language plpgsql set search_path = public as $$
declare v timestamptz;
begin
  if new.updated_at is distinct from old.updated_at then v := new.updated_at; end if;
  if (to_jsonb(new) - 'updated_at') is distinct from (to_jsonb(old) - 'updated_at') then
    new.updated_at := greatest(old.updated_at, least(coalesce(v, now()), now()));
  else
    new.updated_at := old.updated_at;
  end if;
  return new;
end $$;

-- Новая вещь, добавленная без связи: время правки — когда добавили, а не когда дошла до базы.
-- Иначе удаление, сделанное там же следом, выглядело бы старше самой вещи, и она осталась бы.
create or replace function w_item_new() returns trigger language plpgsql set search_path = public as $$
begin
  if new.updated_at = now() then new.updated_at := least(new.created_at, now()); end if;
  return new;
end $$;

drop trigger if exists w_item_touch on w_items;
drop trigger if exists w_touch on w_items;
drop trigger if exists w_touch on w_places;
drop trigger if exists w_touch on w_rules;
create trigger w_touch before update on w_items for each row execute function w_touch();
create trigger w_touch before update on w_places for each row execute function w_touch();
create trigger w_touch before update on w_rules for each row execute function w_touch();
drop trigger if exists w_item_new on w_items;
create trigger w_item_new before insert on w_items for each row execute function w_item_new();
