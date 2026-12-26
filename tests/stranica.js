// Проверки внутри страницы (test-mock.html, поддельная база с образцом данных). Запускает proverki.js:
// вставляет этот текст в открытую страницу и ждёт строки «OK …» / «FAIL …».
(async()=>{
const out=[];const ok=(n,c,x)=>out.push((c?"OK  ":"FAIL ")+n+(c?"":" :: "+JSON.stringify(x)));
const W=ms=>new Promise(r=>setTimeout(r,ms));const $=s=>document.querySelector(s);const $$=s=>[...document.querySelectorAll(s)];
const txt=()=>$("#main").innerText;
const type=(el,v)=>{el.value=v;el.dispatchEvent(new Event("input",{bubbles:true}))};
const key=(el,k)=>el.dispatchEvent(new KeyboardEvent("keydown",{key:k,bubbles:true,cancelable:true}));
const askBtn=async(l,wait=900)=>{await W(wait);const b=$$(".ask .btn").find(b=>b.textContent===l);if(b)b.click();await W(600)};
const id=n=>"00000000-0000-4000-8000-"+String(n).padStart(12,"0");
const nav=async h=>{location.hash=h;await W(150)};
const back=()=>document.dispatchEvent(new Event("visibilitychange"));
const item=n=>__db.w_items.find(i=>i.name===n);
const open=async n=>{$$("[data-item]").find(b=>b.innerText.includes(n)).click();await W(100)};
window.addEventListener("error",e=>out.push("FAIL js "+e.message));
window.addEventListener("unhandledrejection",e=>out.push("FAIL rej "+(e.reason&&e.reason.message)));
try{
await W(500);
ok("загрузилось",txt().includes("Дача"),txt());
ok("счётчик видим",!$("#cntCheck").classList.contains("off"));
// общий список недостающего: зарядки нет только в Синей сумке, в рюкзаке лишняя — не считается
await nav("t=check");let sh=($("#short")||{}).innerText||"";
ok("общий список — что и где",/Не хватает всего\s*1/.test(sh)&&/Зарядка для телефона\s*Синяя сумка\s*1/.test(sh),sh);
const r0=__db.w_rules.length;__db.w_rules.push({id:id(202),user_id:"u1",name:"Фонарик",words:["фонар"],need:2,ord:1});back();await W(200);sh=($("#short")||{}).innerText||"";
ok("общий список — во всех сумках, больше — выше",/Фонарик\s*во всех сумках, по 2\s*6[\s\S]*Зарядка/.test(sh),sh);
let copied=null;Object.defineProperty(navigator,"clipboard",{value:{writeText:t=>{copied=t;return Promise.resolve()}},configurable:true});
$("#copyShort").click();await W(50);ok("📋 копирует список",copied==="Фонарик — 6\nЗарядка для телефона — 1"&&/скопирован/.test($(".toast").innerText),copied);
__db.w_rules.length=r0;back();await W(200);await nav("");
// пусто у места
await nav("p="+id(2));ok("место с вложенной пустой сумкой",/Шкаф в коридоре[\s\S]*пусто · 1 место внутри/.test(txt()),txt());
__db.w_items.push({id:id(150),user_id:"u1",place_id:id(7),name:"Шарф",qty:1,note:null,check_on:null});
back();await W(200);
ok("вещь глубже — не пусто",/Шкаф в коридоре[\s\S]*1 вещь · 1 место внутри/.test(txt()),txt());
// быстрая строка
await nav("p="+id(3));ok("пометка тревожная",/тревожная/.test($(".ptitle").innerText),$(".ptitle").innerText);
const n0=__db.w_items.length;
for(const v of ["×5","x5","5 шт","  х 5"]){type($("#quickName"),v);$("#quick").requestSubmit();await W(50)}
ok("×5 без названия не создаётся",__db.w_items.length===n0,__db.w_items.length);
type($("#quickName"),"Кабель ×9999999");$("#quick").requestSubmit();await W(50);
ok("больше предела — нет",__db.w_items.length===n0&&$("#quickName").value==="Кабель ×9999999");
type($("#quickName"),"Недописан");$("#quickName").focus();$("#quickName").setSelectionRange(3,3);
back();await W(200);
ok("черновик после обновления",$("#quickName").value==="Недописан"&&document.activeElement===$("#quickName")&&$("#quickName").selectionStart===3,[$("#quickName").value,$("#quickName").selectionStart]);
type($("#q"),"мышка");await W(50);type($("#q"),"");await W(50);ok("черновик после поиска",$("#quickName").value==="Недописан");
await nav("p="+id(4));ok("у другого места пусто",$("#quickName").value==="");
await nav("p="+id(3));ok("вернулась — на месте",$("#quickName").value==="Недописан");
type($("#quickName"),"Мех 3");$("#quick").requestSubmit();await W(100);ok("Мех 3 — название",!!item("Мех 3")&&item("Мех 3").qty===1);
type($("#quickName"),"Ручка x2");$("#quick").requestSubmit();await W(100);ok("Ручка x2",item("Ручка")&&item("Ручка").qty===2);
type($("#quickName"),"Скрепка*4");$("#quick").requestSubmit();await W(100);ok("Скрепка*4",item("Скрепка")&&item("Скрепка").qty===4);
type($("#quickName"),"Лист 7 шт");$("#quick").requestSubmit();await W(100);ok("Лист 7 шт",item("Лист")&&item("Лист").qty===7&&$("#quickName").value==="");
// поиск
const s=async q=>{type($("#q"),q);await W(50);return txt()};
let t=await s("телефон зарядк");ok("порядок слов",/Зарядка для телефона/.test(t),t);
ok("подсветка двух слов",$$("mark").some(m=>/телефон/i.test(m.textContent))&&$$("mark").some(m=>/зарядк/i.test(m.textContent)));
t=await s("ТУШЕНКА");ok("ё и заметка подсвечены",$$(".meta mark").some(m=>m.textContent==="тушёнка"),t);
t=await s("шкаф");ok("только места — без «не нашлось»",/Шкаф в коридоре/.test(t)&&!/не нашлось/.test(t),t);
t=await s("кроватью");ok("заметка места",$$(".meta mark").some(m=>m.textContent==="кроватью"),t);
t=await s("<b>zzz");ok("ничего",/Ничего не нашлось: «<b>zzz»/.test(t),t);
await s("");
// вещь: вопрос, Enter, пустое имя, предел
await open("Провод HDMI");key(document.body,"Escape");await W(100);ok("без правок Esc закрывает сразу",!$("#modalRoot .modal"));await W(500);
await open("Провод HDMI");type($("#iNote"),"новое");key(document.body,"Escape");await W(100);ok("вопрос",/Сохранить изменения/.test($(".ask").innerText));
$$(".ask .btn")[0].click();await W(50);ok("сразу не принимается",!!$(".ask"));
await askBtn("Остаться");ok("осталась",$("#iNote")&&$("#iNote").value==="новое");
$(".ov").click();await W(50);ok("мимо — вопрос",!!$(".ask"));await askBtn("Сохранить");ok("сохранила",!$(".modal")&&item("Провод HDMI").note==="новое");
await open("Провод HDMI");type($("#iNote"),"zzz");$("[data-close]").click();await askBtn("Не сохранять");ok("не сохранять",!$(".modal")&&item("Провод HDMI").note==="новое");
await open("Провод HDMI");type($("#iName"),"  ");$("#iSave").click();await W(50);ok("пустое имя — объяснение",$("#iName")&&$("#iName").validationMessage==="Впиши название",$("#iName")&&$("#iName").validationMessage);
type($("#iName"),"Провод HDMI");type($("#iQty"),"9999999");$("#iSave").click();await W(50);ok("предел в окне",!!$("#iSave"));
type($("#iQty"),"3");key($("#iNote"),"Enter");await W(50);ok("Enter в заметке не сохраняет",!!$("#iSave"));
key($("#iQty"),"Enter");await W(600);ok("Enter сохраняет",!$(".modal")&&item("Провод HDMI").qty===3);
// Назад
const hash=location.hash;await open("Провод HDMI");history.back();await W(300);ok("Назад закрывает окно",!$(".modal")&&location.hash===hash,location.hash);
await open("Провод HDMI");type($("#iNote"),"qqq");history.back();await W(300);ok("Назад с набранным — вопрос",!!$(".ask")&&location.hash===hash);
history.back();await W(300);ok("Назад на вопросе — остаться",!$(".ask")&&$("#iNote").value==="qqq"&&location.hash===hash);
key(document.body,"Escape");await askBtn("Не сохранять");ok("закрыто",!$(".modal")&&location.hash===hash&&!history.state,history.state);
// удаление вещи
await open("Скрепка");$("#iDel").click();await W(20);$$(".ask .btn")[1].click();await W(20);ok("двойной щелчок не удаляет",!!$(".ask")&&!!item("Скрепка"));
await askBtn("Удалить");ok("удалена",!item("Скрепка")&&!$(".modal"));
// правило
await nav("t=check");$("#addRule").click();await W(150);const h0=$(".modal").offsetHeight;ok("фокус в правиле",document.activeElement.id==="rName");
type($("#rName"),"Провод HDMI для монитора");ok("слова подставились",$("#rWords").value==="провод hdmi монитор",$("#rWords").value);
type($("#rWords"),"а");ok("высота не меняется",$(".modal").offsetHeight===h0,[h0,$(".modal").offsetHeight]);
type($("#rWords"),"провод usb");ok("пробел — все сразу",/ничего/.test($("#rPrev").innerText),$("#rPrev").innerText);
type($("#rWords"),"hdmi провод, шарф");ok("запятая — варианты",/Провод HDMI/.test($("#rPrev").innerText)&&/Шарф/.test($("#rPrev").innerText));
type($("#rName"),"Другое");ok("свои слова не затираются",$("#rWords").value==="hdmi провод, шарф");
key($("#rName"),"Enter");await W(600);ok("правило сохранено",__db.w_rules.some(r=>r.name==="Другое"&&r.words.length===2));
// ×0
item("Зарядка для телефона").qty=0;back();await W(200);
ok("×0 не «есть»",!/×0/.test(txt())&&/нет ни одной/.test(txt()),txt());
ok("лишнее осталось",/2 вместо 1 — лишние переложить/.test(txt()),txt());
// место: двойник
await nav("p="+id(1));$("#addPlace").click();await W(100);type($("#pName"),"тревожный  Рюкзак");$("#pSave").click();await W(100);
ok("двойник — вопрос",/уже есть/.test(($(".ask")||{}).innerText||""));
await askBtn("Остаться");ok("осталось окно",!!$("#pName"));
type($("#pName"),"Новая коробка");$("#pSave").click();await W(900);ok("создано и перешли",/Новая коробка/.test($(".ptitle").innerText)&&!$(".modal"),txt());
await nav("p="+id(7));$("#editPlace").click();await W(100);ok("список: место — путь",$$("#pParent option").some(o=>o.textContent==="Шкаф в коридоре — Квартира в городе"),$$("#pParent option").map(o=>o.textContent));
$$(".emojis button")[0].click();key(document.body,"Escape");await W(50);ok("значок — тоже правка",!!$(".ask"));await askBtn("Не сохранять");
// удаление места
await nav("p="+id(1));$("#editPlace").click();await W(100);$("#pDel").click();await W(50);const at=$(".ask").innerText;
ok("куда переедут",/мест[ао]? переедут на верхний уровень/.test(at)&&/1 вещь переедет в «Без места»/.test(at),at);
await askBtn("Удалить");await W(300);
ok("место удалено, всё переехало",!__db.w_places.some(p=>p.id===id(1))&&__db.w_places.find(p=>p.id===id(3)).parent_id===null&&__db.w_items.find(i=>i.id===id(108)).place_id===null);
await nav("p="+id(7));$("#editPlace").click();await W(100);$("#pDel").click();await W(50);ok("внутрь родителя",/1 вещь переедет в «Шкаф в коридоре»/.test($(".ask").innerText),$(".ask").innerText);
await askBtn("Остаться");key(document.body,"Escape");await W(600);
// нет связи: всё сохраняется на устройстве и уходит, когда связь вернулась
const net=async on=>{window.__offline=!on;window.dispatchEvent(new Event(on?"online":"offline"));await W(400)};
const chip=()=>($("#net-chip")||{}).textContent||"";
await nav("p="+id(4));const box=()=>JSON.stringify([...document.querySelectorAll("header,#main,#quick")].map(e=>e.getBoundingClientRect().top));const b0=box(),t0=txt();
await net(false);ok("нет связи — список на месте, ничего не сдвинулось",txt()===t0&&box()===b0,[b0,box()]);ok("пометка",chip()==="Нет связи",chip());
type($("#quickName"),"Спички");$("#quick").requestSubmit();await W(300);
ok("без связи вещь добавилась",$("#quickName").value===""&&/Спички/.test(txt())&&!item("Спички")&&/отправлю позже: 1/.test(chip()),[txt(),chip()]);
ok("сообщение — сохранено здесь",/Сохранено здесь/.test($(".toast").innerText),$(".toast").innerText);
await open("Консервы");type($("#iNote"),"горошек");$("#iSave").click();await W(700);
ok("правка без связи — на экране",!$(".modal")&&/горошек/.test(txt())&&item("Консервы").note==="тушёнка",txt());
$("#editPlace").click();await W(100);$("#pDel").click();await askBtn("Удалить");
ok("место удалилось на экране, в базе ещё есть",!/Консервы/.test(txt())&&__db.w_places.some(p=>p.id===id(4)),txt());
await net(true);await W(500);
ok("связь вернулась — всё в базе",!chip()&&!__db.w_places.some(p=>p.id===id(4))&&item("Консервы").note==="горошек"&&item("Консервы").place_id===null&&__db.w_items.filter(i=>i.name==="Спички").length===1,[chip(),item("Консервы")]);
await nav("p=none");await net(false);await open("Консервы");$("#iDel").click();await askBtn("Удалить");ok("без связи вещь удалилась на экране",!/Консервы/.test(txt())&&!!item("Консервы"));
await net(true);await W(300);ok("и в базе — со связью",!item("Консервы"));
// база отказала при связи — как раньше: экран прежний, окно с набранным открыто снова
await nav("p="+id(3));NET.refuse="any";const u0=crypto.randomUUID;crypto.randomUUID=()=>{const x=u0.call(crypto);if(NET.refuse==="any")NET.refuse=x;return x};
type($("#quickName"),"Отказ");$("#quick").requestSubmit();await W(500);crypto.randomUUID=u0;NET.refuse=null;
ok("отказ базы — текст вернулся, причина видна",$("#quickName").value==="Отказ"&&!item("Отказ")&&/Не удалось сохранить: нарочно/.test($(".toast").innerText)&&!chip(),[$("#quickName").value,$(".toast").innerText]);type($("#quickName"),"");
await open("Провод HDMI");const n1=item("Провод HDMI").note;type($("#iNote"),"набранное");NET.refuse="update";$("#iSave").click();await W(700);
ok("отказ базы — окно вернулось с набранным, на экране прежнее",$("#iNote")&&$("#iNote").value==="набранное"&&item("Провод HDMI").note===n1&&!/набранное/.test(txt()),txt());
NET.refuse=null;$("#iSave").click();await W(700);ok("сохранилось со второго раза",!$(".modal")&&item("Провод HDMI").note==="набранное");
// справка и настройки
$("#help").click();await W(100);const hh=$(".modal").offsetHeight;$$(".help details").forEach(d=>d.open=true);await W(50);
ok("справка не растёт",$(".modal").offsetHeight===hh,[hh,$(".modal").offsetHeight]);$(".modal [data-close]").click();await W(600);
$("#gear").click();await W(100);ok("📁 со словами",/Выбрать файл/.test($("#imp").innerText));$(".modal [data-close]").click();await W(600);ok("всё закрыто",!$(".modal")&&!history.state);
// напоминание о неотправленном: разрешение — только по кнопке, окно не прыгает
let perm='default';window.__asked=0;Object.defineProperty(Notification,'permission',{get:()=>perm,configurable:true});Notification.requestPermission=async()=>{__asked++;return perm='granted'};
$("#gear").click();await W(100);const gh=$(".modal").offsetHeight,as0=__asked;$("#tellOn").click();await W(100);
ok("⚙: напоминать о неотправленном — только по кнопке",as0===0&&__asked===1&&$("#tell").innerText.trim()==="✓ Включено"&&$(".modal").offsetHeight===gh,[as0,__asked,$("#tell").innerText,gh,$(".modal").offsetHeight]);
$(".modal [data-close]").click();await W(600);
// темы: ⚙ → кружки; тема сразу на экране, в памяти устройства и в аккаунте
$("#gear").click();await W(100);const th=$$(".thm button"),bgc=()=>getComputedStyle(document.body).backgroundColor,bg0=bgc();
ok("темы: 4 кружка, выбрана родная",th.length===4&&th[0].getAttribute("aria-pressed")==="true"&&$(".thm-name").innerText==="Кофейная",th.length);
th[3].click();await W(50);
ok("темы: ночь на экране",bgc()==="rgb(34, 26, 61)"&&th[3].getAttribute("aria-pressed")==="true"&&th[0].getAttribute("aria-pressed")==="false"&&$(".thm-name").innerText==="Фиолетовая ночь"&&$('meta[name="theme-color"]').content==="#4b3a8a",[bgc(),$(".thm-name").innerText]);
ok("темы: в аккаунте и на устройстве",__user.user_metadata.gde_theme==="night"&&localStorage.getItem("theme:gde_theme")==="night",__user.user_metadata);
window.__offline=true;th[1].click();await W(150);
ok("темы: без связи — тема на экране и сообщение",bgc()==="rgb(244, 241, 234)"&&/Не удалось сохранить тему/.test(($(".toast")||{}).innerText),bgc());await net(true);
th[0].click();await W(50);
ok("темы: родная вернулась",bgc()===bg0&&__user.user_metadata.gde_theme==="own"&&!document.documentElement.style.getPropertyValue("--bg")&&$('meta[name="theme-color"]').content==="#9a5b2a",bgc());
Themes.fromUser({user_metadata:{gde_theme:"blue"}});ok("темы: выбранная на другом устройстве приходит из аккаунта",Themes.current()==="blue"&&localStorage.getItem("theme:gde_theme")==="blue"&&$(".thm-name").innerText==="Синяя");
const O=["Кофейная","linear-gradient(135deg,#9a5b2a 50%,#2a1d12 50%)"],cv=v=>document.documentElement.style.getPropertyValue("--"+v);
Themes.init({key:"gde_theme",own:O,alias:{need:"warn","need-bg":"warn-bg"}});Themes.apply("blue");const al1=[cv("need"),cv("need-bg")];Themes.apply("own");
ok("темы: свои имена цветов другого приложения (alias)",al1.join()==="#d9822b,#fde9d9"&&!cv("need")&&!cv("bg"),al1);Themes.init({key:"gde_theme",own:O});
Themes.apply("own");localStorage.setItem("theme:gde_theme","own");__user.user_metadata={};
$(".modal [data-close]").click();await W(600);
// больше 1000 вещей: база отдаёт по 1000 за раз (заглушка режет так же), загрузка — порциями
for(let i=0;i<2500;i++)__db.w_items.push({id:"10000000-0000-4000-8000-"+String(i).padStart(12,"0"),user_id:"u1",place_id:null,name:"Вещь "+i,qty:1,note:null,check_on:null});
const total=__db.w_items.length;await nav("");back();await W(800);
ok("больше 1000 вещей — видны все",new RegExp("Без места\\n"+(total-__db.w_items.filter(i=>i.place_id).length)+" вещ").test(txt()),txt().slice(0,300));
}catch(e){out.push("FAIL EXC "+e.stack)}
return out.join("\n");
})()
