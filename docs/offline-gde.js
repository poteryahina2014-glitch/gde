// Работа без интернета: что особенного у «Где что лежит». Отметок с номером нет: памятки в «Задачах» делает сама база. Общий механизм — offline.js (общий файл, здесь не менять).
// uid, say и reload добавляет app.js. Время правки в базе — supabase/002_offline.sql.
const OFF_GDE = {
  store: 'gde-offline', url: CONFIG.url, key: CONFIG.key,          // хранилище своё: все приложения на одном адресе
  tables: ['w_places', 'w_items', 'w_rules', 'w_kinds'],                      // на них накладывается очередь
  queue: { w_places: ['insert', 'update', 'delete'], w_items: ['insert', 'update', 'delete'], w_rules: ['insert', 'update', 'delete'], w_kinds: ['insert', 'update'] },
  byId: ['w_places', 'w_items', 'w_rules', 'w_kinds'],                        // правки — построчно, со сравнением
  links: ['parent_id', 'place_id'],                                // вещь ждёт, пока отправится её место
  defaults: { w_places: { kit: false, ord: 0 }, w_items: { qty: 1 }, w_rules: { words: [], need: 1, ord: 0 } },
  touch: (table, was, row) => row,
  // место удалили — вещи и места из него остаются без места (в базе: on delete set null)
  drop(t, table, ids) {
    const gone = new Set(ids);
    t[table] = t[table].filter(r => !gone.has(r.id));
    if (table !== 'w_places') return;
    for (const r of t.w_places) if (gone.has(r.parent_id)) r.parent_id = null;
    for (const r of t.w_items) if (gone.has(r.place_id)) r.place_id = null;
  },
};
