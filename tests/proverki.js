// Проверки «Где что лежит» — перед каждой выкладкой (красное — не выкладывать).
// Невидимый Chrome (или Edge) открывает docs/test-mock.html — настоящая страница с поддельной базой в памяти, без входа.
// Сначала stranica.js (проверки внутри страницы), потом настоящие щелчки и клавиши через DevTools — на телефоне 375 и ПК 1200.
// Запуск:  node tests/proverki.js        Ответ: 0 — всё прошло, 1 — есть FAIL, 2 — не запустилось или не уложилось в 6 минут.
// Снимки экрана — во временной папке, путь — в конце вывода.
const http=require("http"),fs=require("fs"),path=require("path"),os=require("os"),{spawn}=require("child_process");
const docs=path.join(__dirname,"..","docs"),sp=fs.mkdtempSync(path.join(os.tmpdir(),"gde-proverki-"));
let fails=0;
if(!fs.existsSync(path.join(docs,"test-mock.html"))){console.log("Нет docs/test-mock.html (заглушка не в git) — проверки не запустить");process.exit(2)}
const BR=["C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe","C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe"].find(f=>fs.existsSync(f));
if(!BR){console.log("Нет ни Chrome, ни Edge");process.exit(2)}
let ch=null;
const stop=setTimeout(()=>{console.log("FAIL не уложилось в 6 минут");if(ch)ch.kill();process.exit(2)},360000);
const T={".html":"text/html",".js":"text/javascript",".css":"text/css",".json":"application/json",".png":"image/png"};
const srv=http.createServer((q,r)=>{const f=path.join(docs,decodeURIComponent(q.url.split("?")[0]));fs.readFile(f,(e,d)=>{if(e){r.writeHead(404);r.end();return}r.writeHead(200,{"Content-Type":T[path.extname(f)]||"text/plain","Cache-Control":"no-store"});r.end(d)})});
const W=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
await new Promise(r=>srv.listen(0,"127.0.0.1",r));const port=srv.address().port;
const prof=fs.mkdtempSync(path.join(sp,"p"));
ch=spawn(BR,["--headless=new","--disable-gpu","--no-first-run","--remote-debugging-port=0","--user-data-dir="+prof,"about:blank"],{stdio:"ignore"});
let dp;for(let i=0;i<60&&!dp;i++){await W(200);try{dp=fs.readFileSync(path.join(prof,"DevToolsActivePort"),"utf8").split("\n")[0]}catch(e){}}
const list=await(await fetch(`http://127.0.0.1:${dp}/json`)).json();
const ws=new WebSocket(list.find(x=>x.type==="page").webSocketDebuggerUrl);await new Promise(r=>ws.onopen=r);
let n=0;const wait={};const errs=[];
ws.onmessage=m=>{const d=JSON.parse(m.data);if(d.id){wait[d.id](d.result||d.error);delete wait[d.id]}else if(d.method==="Runtime.exceptionThrown")errs.push(d.params.exceptionDetails.exception.description)};
const C=(method,params={})=>new Promise(r=>{const id=++n;wait[id]=r;ws.send(JSON.stringify({id,method,params}))});
const J=async e=>(await C("Runtime.evaluate",{expression:e,awaitPromise:true,returnByValue:true})).result.value;
await C("Runtime.enable");await C("Page.enable");
const size=(w,h,mob)=>C("Emulation.setDeviceMetricsOverride",{width:w,height:h,deviceScaleFactor:1,mobile:!!mob});
const dark=v=>C("Emulation.setEmulatedMedia",{features:[{name:"prefers-color-scheme",value:v?"dark":"light"}]});
const at=async sel=>J(`(()=>{const e=${sel.startsWith("(")?sel:`document.querySelector(${JSON.stringify(sel)})`};if(!e)return null;e.scrollIntoView({block:"nearest"});const r=e.getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]})()`);
const tap=async(x,y,cnt=1)=>{await C("Input.dispatchMouseEvent",{type:"mousePressed",x,y,button:"left",clickCount:cnt});await C("Input.dispatchMouseEvent",{type:"mouseReleased",x,y,button:"left",clickCount:cnt})};
const click=async(sel,times=1,gap=120)=>{const p=await at(sel);if(!p){console.log("нет элемента",sel);return}for(let i=1;i<=times;i++){await tap(p[0],p[1],i);if(i<times)await W(gap)}await W(450)};
const type=async t=>{await C("Input.insertText",{text:t});await W(50)};
const key=async k=>{const o={key:k,code:k,windowsVirtualKeyCode:k==="Enter"?13:27,text:k==="Enter"?"\r":undefined};await C("Input.dispatchKeyEvent",{type:"keyDown",...o});await C("Input.dispatchKeyEvent",{type:"keyUp",...o});await W(450)};
const shot=async f=>{const r=await C("Page.captureScreenshot",{format:"png"});fs.writeFileSync(path.join(sp,f+".png"),Buffer.from(r.data,"base64"))};
const ok=(n,c,x)=>{if(!c)fails++;console.log((c?"OK   ":"FAIL ")+n+(c?"":" "+JSON.stringify(x)))};
const txtBtn=(root,t)=>`([...document.querySelectorAll(${JSON.stringify(root)})].find(b=>b.innerText.includes(${JSON.stringify(t)})))`;
const load=async h=>{await C("Page.navigate",{url:"about:blank"});await W(200);await C("Page.navigate",{url:`http://127.0.0.1:${port}/test-mock.html#${h||""}`});await W(1300)};
const has=n=>J(`__db.w_items.some(i=>i.name===${JSON.stringify(n)})`);
const P=k=>"p=00000000-0000-4000-8000-"+String(k).padStart(12,"0");
// без интернета: закрыть и открыть, потерянный ответ, спор двух устройств
async function bezSeti(){
  console.log("== без интернета");
  const net=async on=>{await J(`__offline=${!on};dispatchEvent(new Event("${on?"online":"offline"}"))`);await W(700)};
  const reopen=async()=>{await J(`NET.login=false;mockKeep()`);await C("Page.reload");await W(1300)};   // вход истёк
  const chip=()=>J(`(document.querySelector("#net-chip")||{}).textContent||""`),txt=()=>J(`document.querySelector("#main").innerText`);
  const put=async n=>{await click("#quickName");await type(n);await key("Enter")};
  const rows=n=>J(`__db.w_items.filter(i=>i.name===${JSON.stringify(n)})`);
  const move=async(n,to)=>{await click(txtBtn("[data-item]",n));await J(`document.querySelector("#iPlace").value="${to}"`);await click("#iSave")};
  const I=k=>"00000000-0000-4000-8000-"+String(k).padStart(12,"0");
  await size(375,760,true);await load(P(3));await net(false);
  await put("Фонарик ×2");await move("Мышка",I(5));await click(txtBtn("[data-item]","HDMI"));await J(`document.querySelector("#iDate").value="2027-03-01"`);await click("#iSave");
  await click("#editPlace");await J(`document.querySelector("#pName").value="Сумка без связи"`);await click("#pSave");
  ok("без связи: добавила, переложила, срок, переименовала место",/отправлю позже: 4/.test(await chip())&&/Фонарик/.test(await txt())&&!/Мышка/.test(await txt()),[await chip(),await txt()]);
  await reopen();
  ok("закрыла и открыла (вход истёк): не выкинуло, всё на месте",await J(`!document.querySelector("#login")&&document.querySelector("h1").innerText==="Сумка без связи"`)&&/Фонарик[\s\S]*×2/.test(await txt())&&/01.03.2027/.test(await txt())&&/отправлю позже: 4/.test(await chip()),[await txt(),await chip()]);
  await move("Фонарик",I(4));ok("правка ещё не отправленной",/отправлю позже: 5/.test(await chip())&&!/Фонарик/.test(await txt()),await chip());
  await J(`NET.lose=1;__offline=false`);await J(`OFF.sync()`);ok("ответ потерялся — вещь в базе, но ещё «нет связи»",(await rows("Фонарик")).length===1&&/отправлю позже: 5/.test(await chip()),await chip());
  await net(true);let f=await rows("Фонарик");
  ok("отправлено снова — вещь одна, на новом месте",f.length===1&&f[0].qty===2&&f[0].place_id===I(4)&&!await chip(),[f,await chip()]);
  ok("остальное тоже в базе",await J(`__db.w_items.find(i=>i.name==="Мышка запасная").place_id==="${I(5)}"&&__db.w_items.find(i=>i.name==="Провод HDMI").check_on==="2027-03-01"&&__db.w_places.find(p=>p.id==="${I(3)}").name==="Сумка без связи"`));
  // потерянный ответ при связи; две отправки сразу
  await load(P(3));await J(`NET.lose=1`);await put("Свеча");ok("ответ потерялся при связи — вещь на экране",/Свеча/.test(await txt())&&/отправлю позже: 1/.test(await chip()),await chip());
  await J(`Promise.all([OFF.wake(),OFF.sync(),OFF.wake()])`);await W(500);ok("в базе одна",(await rows("Свеча")).length===1&&!await chip());
  // добавила и удалила без связи; новое место с вещью внутри
  await net(false);await put("Лишняя");await click(txtBtn("[data-item]","Лишняя"));await click("#iDel");await W(600);await click(txtBtn(".ask .btn","Удалить"));
  await click("#addPlace");await type("Карман");await click("#pSave");await W(400);await put("Ключ");
  await net(true);ok("добавленная и удалённая без связи не осталась",(await rows("Лишняя")).length===0);
  ok("новое место и вещь в нём",await J(`(()=>{const p=__db.w_places.filter(p=>p.name==="Карман"),i=__db.w_items.filter(i=>i.name==="Ключ");return p.length===1&&i.length===1&&i[0].place_id===p[0].id&&p[0].parent_id==="${I(3)}"})()`));
  // спор: пока телефон без связи, то же меняли на ПК
  await load(P(4));await net(false);
  for(const [n,v] of [["Консервы","тут"],["Вода","тут"]]){await click(txtBtn("[data-item]",n));await J(`document.querySelector("#iNote").value="${v}"`);await click("#iSave")}
  await click(txtBtn("[data-item]","Зарядка"));await J(`document.querySelector("#iQty").value="9"`);await click("#iSave");
  await J(`(()=>{const f=n=>__db.w_items.find(i=>i.id===n),later=new Date(Date.now()+6e4).toISOString(),before=new Date(Date.now()-36e5).toISOString();
    Object.assign(f("${I(105)}"),{note:"с ПК",updated_at:later});Object.assign(f("${I(106)}"),{note:"с ПК",updated_at:before});Object.assign(f("${I(104)}"),{note:"новая с ПК",updated_at:before});})()`);
  await net(true);const g=await J(`Object.fromEntries(__db.w_items.map(i=>[i.id,i]))`);
  ok("спор: новее на ПК — остаётся ПК",g[I(105)].note==="с ПК",g[I(105)]);ok("спор: новее здесь — остаётся здешнее",g[I(106)].note==="тут",g[I(106)]);
  ok("спор: разные поля — целы обе правки",g[I(104)].qty===9&&g[I(104)].note==="новая с ПК",g[I(104)]);
  ok("после спора на экране то же, что в базе",/с ПК/.test(await txt())&&/новая с ПК/.test(await txt()),await txt());
  // удалили там и тут
  await load(P(4));await net(false);await click(txtBtn("[data-item]","Консервы"));await click("#iDel");await W(600);await click(txtBtn(".ask .btn","Удалить"));
  await click(txtBtn("[data-item]","Вода"));await J(`document.querySelector("#iQty").value="7"`);await click("#iSave");await put("В исчезнувшее");
  await J(`(()=>{Object.assign(__db.w_items.find(i=>i.id==="${I(105)}"),{note:"нужны",updated_at:new Date(Date.now()+6e4).toISOString()});__db.w_items=__db.w_items.filter(i=>i.id!=="${I(106)}");__db.w_places=__db.w_places.filter(p=>p.id!=="${I(4)}")})()`);
  await net(true);ok("удалила здесь, потом правили на ПК — вещь осталась",(await rows("Консервы")).length===1);ok("удалённая на ПК не вернулась",(await rows("Вода 0,5 л")).length===0);
  const lost=await rows("В исчезнувшее");ok("место удалили на ПК — вещь не пропала, она «Без места»",lost.length===1&&lost[0].place_id===null,lost);
  // места вложили друг в друга с двух устройств
  await J(`(()=>{const p=i=>__db.w_places.find(x=>x.id===i);p("${I(6)}").parent_id="${I(7)}";document.dispatchEvent(new Event("visibilitychange"));location.hash=""})()`);await W(500);
  ok("кольцо из мест не прячет их",/Шкаф в коридоре|Синяя сумка/.test(await txt()),await txt());
  // изменения с другого устройства приходят, пока есть неотправленное
  await load(P(3));await net(false);await click(txtBtn("[data-item]","HDMI"));await J(`document.querySelector("#iNote").value="моё"`);await click("#iSave");
  await J(`__live.w_items({eventType:"UPDATE",new:{...__db.w_items.find(i=>i.id==="${I(102)}"),qty:5}})`);await W(200);ok("чужое изменение не затирает неотправленное",/моё/.test(await txt()),await txt());
  // честные отказы
  await click("#gear");await click("#out");ok("выйти без связи нельзя — сказано",/выйти можно только с интернетом/.test(await J(`document.querySelector(".toast").innerText`)));await key("Escape");
  await J(`(()=>{const d=new DataTransfer();d.items.add(new File(['{"items":[{"name":"Из файла"}]}'],"a.json"));const f=document.querySelector("#import-file");f.files=d.files;f.dispatchEvent(new Event("change"))})()`);await W(500);
  ok("файл без связи не грузится — сказано",/только с интернетом/.test(await J(`document.querySelector(".toast").innerText`))&&!/Из файла/.test(await txt()));
  // база отказала отложенной записи — она не пропадает
  await put("Упрямая");await J(`(async()=>{const r=await OFF.overlay();NET.refuse=r.w_items.find(i=>i.name==="Упрямая").id})()`);await net(true);
  ok("отказ базы — пометка, вещь на экране",/Не отправлено: 1/.test(await chip())&&/Упрямая/.test(await txt()),await chip());
  await J(`NET.refuse=null`);await click("#net-chip");await W(500);ok("нажала на пометку — ушло",!await chip()&&(await rows("Упрямая")).length===1,await chip());
  // первый раз без связи
  await J(`new Promise(r=>{const d=indexedDB.open("gde-offline");d.onsuccess=()=>{const t=d.result.transaction(["q","snap"],"readwrite");t.objectStore("q").clear();t.objectStore("snap").clear();t.oncomplete=()=>{d.result.close();r()}}})`);
  await J(`__offline=true`);await reopen();ok("первый раз без связи — честно",/Первый раз нужен интернет/.test(await txt()),await txt());
  await J(`localStorage.removeItem("sb-mock-auth-token")`);
}
// проверки внутри страницы
await size(1200,850,false);await load();
const res=await J(fs.readFileSync(path.join(__dirname,"stranica.js"),"utf8"));
if(!res){ok("проверки страницы вернули ответ",false,"пусто")}
else for(const l of res.split("\n")){if(l.startsWith("FAIL"))fails++;console.log(l)}
// темы: текст читается в каждой (4.5 — обычный текст, 3.5 — жирные пометки цветом акцента на его светлом фоне)
const CON=`(()=>{const x=document.createElement("canvas").getContext("2d"),g=v=>{x.fillStyle="#000";x.fillStyle=getComputedStyle(document.documentElement).getPropertyValue("--"+v).trim();return x.fillStyle};
const L=h=>{const c=[1,3,5].map(i=>parseInt(h.substr(i,2),16)/255).map(v=>v<=.03928?v/12.92:((v+.055)/1.055)**2.4);return .2126*c[0]+.7152*c[1]+.0722*c[2]};
const R=(a,b)=>{const p=L(g(a)),q=L(g(b));return (Math.max(p,q)+.05)/(Math.min(p,q)+.05)};
const P=[["ink","bg",4.5],["ink","surface",4.5],["muted","surface",4.5],["muted","bg",4.5],["accent","bg",4.5],["accent","surface",4.5],["accent-ink","accent",4.5],["warn-ink","warn-bg",4.5],["ok","ok-bg",4.5],["danger","danger-bg",4.5],["danger","surface",4.5],["accent","accent-soft",3.5]];
return P.filter(([a,b,m])=>R(a,b)<m).map(([a,b])=>a+"/"+b+" "+R(a,b).toFixed(2))})()`;
for(const [k,dk] of [["own",false],["own",true],["sage",false],["blue",false],["night",false]]){
  await dark(dk);await load();await J(`Themes.apply("${k}")`);const bad=await J(CON);ok(`тема ${k}${dk?" (ночью)":""}: текст читается`,bad&&!bad.length,bad);
}
await dark(false);await J(`localStorage.setItem("theme:gde_theme","night")`);await load();
ok("тема держится после перезагрузки",await J(`Themes.current()==="night"&&getComputedStyle(document.body).backgroundColor==="rgb(34, 26, 61)"`));
await size(375,760,true);await load();await click("#gear");await shot("m-theme-night");await J(`localStorage.setItem("theme:gde_theme","own")`);await size(1200,850,false);
for(const [w,h,m,tag] of [[375,760,true,"m"],[1200,850,false,"d"]]){
  await size(w,h,m);await dark(false);console.log("== "+w);
  await load(P(3));
  // настоящий двойной и тройной щелчок по корзине
  await click(txtBtn("[data-item]","Мышка"));await click("#iDel",3,150);ok("тройной щелчок по 🗑 не удаляет",await has("Мышка запасная"));
  await J(`document.querySelector(".ask")&&document.querySelectorAll(".ask .btn")[0].click()`);await W(500);
  ok("окно вещи на месте",await J(`!!document.querySelector("#iName")`));
  await key("Escape");
  // двойной щелчок по вещи не открывает/не закрывает лишнего
  await click(txtBtn("[data-item]","Мышка"),2);ok("двойной щелчок по строке — окно открыто",await J(`!!document.querySelector("#iName")`));
  // набор и Enter
  await click("#iNote");await type(" ещё");await click("#iName");await key("Enter");
  ok("Enter сохранил",await J(`__db.w_items.find(i=>i.name==="Мышка запасная").note.includes("ещё")`));
  ok("после Enter окно закрыто",await J(`!document.querySelector(".modal")`));
  // пустое название
  await click(txtBtn("[data-item]","Мышка"));await J(`document.querySelector("#iName").value=""`);await click("#iSave");await shot(tag+"-empty");
  await key("Escape");await shot(tag+"-ask");
  const aw=await J(`(()=>{const m=document.querySelector(".ask .modal");return [m.scrollWidth<=m.clientWidth,[...m.querySelectorAll(".btn")].every(b=>b.scrollWidth<=b.clientWidth+1),m.getBoundingClientRect().right<=innerWidth]})()`);ok("вопрос помещается",aw&&aw.every(Boolean),aw);
  await W(800);await click(txtBtn(".ask .btn","Не сохранять"),2);ok("двойной щелчок «Не сохранять» ничего не открыл",await J(`!document.querySelector(".modal")`));
  // удаление места
  await load(P(1));await click("#editPlace");await shot(tag+"-place");const ph=await J(`document.querySelector(".modal").offsetHeight`);
  await click("#pDel");await shot(tag+"-delplace");ok("окно под вопросом не выросло",ph===await J(`document.querySelector("#modalRoot .modal").offsetHeight`));
  const col=await J(`(()=>{const c=getComputedStyle(document.querySelector(".btn.del"));return [c.color,c.backgroundColor]})()`);console.log("цвета:",col);
  await click(txtBtn(".ask .btn","Остаться"));await key("Escape");
  // правило
  await load("t=check");const tabs0=await J(`[...document.querySelectorAll(".tabs button")].map(b=>b.getBoundingClientRect().left)`);
  await shot(tag+"-check");await click("#addRule");await type("Провод HDMI");const rh=await J(`document.querySelector(".modal").offsetHeight`);await shot(tag+"-rule");
  // подставленные слова: первый щелчок выделяет их целиком — набранное заменяет, а не склеивается; второй — дописывает
  await click("#rWords");await type("hdmi");ok("подставленные слова заменились набранным",await J(`document.querySelector("#rWords").value`)==="hdmi",await J(`document.querySelector("#rWords").value`));
  await click("#rWords");await type(" кабель");ok("второй щелчок — дописывается",await J(`document.querySelector("#rWords").value`)==="hdmi кабель",await J(`document.querySelector("#rWords").value`));
  await J(`(()=>{const e=document.querySelector("#rWords");e.value="а";e.dispatchEvent(new Event("input"))})()`);ok("окно правила не растёт",rh===await J(`document.querySelector(".modal").offsetHeight`));
  ok("окно правила помещается",await J(`(()=>{const m=document.querySelector(".modal");return m.scrollHeight<=m.clientHeight+1})()`),await J(`[document.querySelector(".modal").scrollHeight,document.querySelector(".modal").clientHeight]`));
  await key("Escape");await W(500);await click(txtBtn(".ask .btn","Не сохранять"));
  await J(`(()=>{__db.w_places.forEach(p=>p.kit=false);__db.w_items.forEach(i=>i.check_on=null);document.dispatchEvent(new Event("visibilitychange"))})()`);await W(300);
  const tabs1=await J(`[...document.querySelectorAll(".tabs button")].map(b=>b.getBoundingClientRect().left)`);ok("вкладки не сдвинулись без счётчиков",JSON.stringify(tabs0)===JSON.stringify(tabs1),[tabs0,tabs1]);
  // справка
  await click("#help");const hh=await J(`document.querySelector(".modal").offsetHeight`);await shot(tag+"-help0");await J(`document.querySelectorAll(".help details").forEach(d=>d.open=true)`);ok("справка не растёт",hh===await J(`document.querySelector(".modal").offsetHeight`));await shot(tag+"-help1");await key("Escape");
  await load(P(4));await shot(tag+"-kit");
  await click("#q");await type("телефон зарядк");await shot(tag+"-search");
  await load(P(3));await J(`__offline=true;dispatchEvent(new Event("offline"))`);await W(300);await shot(tag+"-offline");
  ok("пометка «Нет связи» в экране и не шире его",await J(`(()=>{const r=document.querySelector("#net-chip").getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&r.bottom<=innerHeight&&document.documentElement.scrollWidth<=innerWidth})()`));
  await load(P(1));await J(`document.querySelector("#editPlace")`);
  await dark(true);await load(P(1));await click("#editPlace");await click("#pDel");await shot(tag+"-dark");await dark(false);
}
// вид на компьютере: колонка слева вместо вкладок, на телефоне её нет
await size(1280,800,false);await load();
ok("ПК: колонка слева видна, вкладки в шапке скрыты",await J(`getComputedStyle(document.querySelector("#side")).display!=="none"&&getComputedStyle(document.querySelector(".tabs")).display==="none"`));
ok("ПК: основная часть шире телефонной",await J(`document.querySelector("#main").getBoundingClientRect().width>800`),await J(`document.querySelector("#main").getBoundingClientRect().width`));
await click(txtBtn("#side .si","Проверка"));ok("ПК: «Проверка» из колонки",await J(`location.hash==="#t=check"&&!!document.querySelector(".kits")`));
await click(txtBtn("#side .pl","Квартира"));ok("ПК: место из колонки",await J(`document.querySelector("h1").innerText==="Квартира в городе"&&document.querySelector("#side .pl[aria-pressed=true]").innerText.includes("Квартира")`));
await click(txtBtn("[data-go]","Шкаф"));ok("ПК: вглубь — в колонке подсвечено верхнее место",await J(`document.querySelector("#side .pl[aria-pressed=true]").innerText.includes("Квартира")`));
ok("ПК: ничего не вылезает вбок",await J(`document.documentElement.scrollWidth<=innerWidth`));
await shot("d-pc-places");await load("t=check");await shot("d-pc-check");
await size(375,760,true);await load();ok("телефон: колонки нет, вкладки есть",await J(`getComputedStyle(document.querySelector("#side")).display==="none"&&getComputedStyle(document.querySelector(".tabs")).display!=="none"`));
// Назад настоящее
await size(375,760,true);await load();await click(txtBtn("[data-go]","Дача"));await click(txtBtn("[data-go]","Тревожный"));await click(txtBtn("[data-item]","Консервы"));
const hist=async()=>{const h=await C("Page.getNavigationHistory");return h.currentIndex};const i0=await hist();
await key("Escape");const i1=await hist();ok("закрыла окно — лишней записи «Назад» нет",i1===i0-1,[i0,i1]);
await click("#editPlace");await C("Runtime.evaluate",{expression:"history.back()",userGesture:true});await W(500);ok("Назад закрыл окно",await J(`!document.querySelector(".modal")&&location.hash.endsWith("4")`));
await C("Runtime.evaluate",{expression:"history.back()",userGesture:true});await W(500);ok("ещё Назад — уровень выше",await J(`document.querySelector("h1").innerText==="Дача"`));
await click("#addPlace");await type("Ящик");await click("#pSave");await W(600);ok("новое место открылось",await J(`document.querySelector("h1").innerText==="Ящик"`));
await C("Runtime.evaluate",{expression:"history.back()",userGesture:true});await W(500);ok("Назад из нового места — Дача",await J(`document.querySelector("h1").innerText==="Дача"&&!document.querySelector(".modal")`));
await bezSeti();
ok("нет ошибок JS",!errs.length,errs);
console.log(`\n${fails?"КРАСНОЕ: "+fails+" не прошло":"Всё прошло"}. Снимки: ${sp}`);
clearTimeout(stop);ws.close();ch.kill();srv.close();process.exit(fails?1:0);
})().catch(e=>{console.log("FAIL проверки не запустились:",e);if(ch)ch.kill();process.exit(2)});
