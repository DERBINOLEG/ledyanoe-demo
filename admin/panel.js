(function(){
  "use strict";
  const $=s=>document.querySelector(s), view=$("#view"), dialog=$("#dialog");
  const {read,write,img,load,orders,calls,date}=Demo;
  const esc=v=>String(v??"").replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;").replaceAll("'","&#39;");
  const money=n=>n?Number(n).toLocaleString("ru-RU")+" ₽":"По расчёту";
  const day=d=>new Date(d+"T12:00:00").toLocaleDateString("ru-RU",{day:"numeric",month:"short"});
  const statuses={new:"Новая",contacted:"Связались",confirmed:"Подтверждена",preparing:"Готовится",done:"Выполнена",cancelled:"Отменена"};
  const pages={dashboard:"Главная",orders:"Заказы",calls:"Обратные звонки",products:"Каталог",flavors:"Начинки",exclusive:"Эксклюзив",reviews:"Отзывы",settings:"Главная и контакты",media:"Медиа"};
  const group={"base-products":"Базовые торты",portfolio:"Портфолио",flavors:"Начинки",reviews:"Отзывы"};
  const topics={girls:"Для девочек",boys:"Для мальчиков",teens:"Для подростков",adults:"Взрослым",mult:"Мультфильмы"};
  const sizes={under8:"До 8", "9to15":"9–15","16to25":"16–25",over25:"Более 25"};
  const shapes={round:"Круглый",heart:"Сердце",cloud:"Облако"};
  const db={};
  let page,timer;
  const preview="../index.html?preview=1";
  function toast(msg){const el=$("#toast");el.textContent=msg;el.hidden=false;clearTimeout(timer);timer=setTimeout(()=>el.hidden=true,3200)}
  function put(key,val){
    try{write(key,val);return true}catch{
      alert("Не удалось сохранить изменения. Проверьте свободное место и доступ к хранилищу браузера.");return false
    }
  }
  const opts=(choices,val)=>Object.entries(choices).map(([k,label])=>`<option value="${esc(k)}" ${String(val)===k?"selected":""}>${esc(label)}</option>`).join("");
  const input=(key,label,val="",type="text",extra="",wide=false)=>`<label class="${wide?"full":""}">${label}<input name="${key}" type="${type}" value="${esc(val)}" ${extra}></label>`;
  const area=(key,label,val,extra="")=>`<label class="full">${label}<textarea maxlength="1500" name="${key}" ${extra}>${esc(val)}</textarea></label>`;
  const select=(key,label,choices,val)=>`<label>${label}<select name="${key}">${opts(choices,val)}</select></label>`;
  const check=(key,label,yes,value="1")=>`<label><input name="${key}" type="checkbox" value="${value}" ${yes?"checked":""}>${label}</label>`;
  const tags=(key,label,values,row)=>`<fieldset class="full"><legend>${label}</legend><div class="checks">${Object.entries(values).map(([k,v])=>check(key,v,row[key]?.includes(k),k)).join("")}</div></fieldset>`;
  function modal(title,body,save,remove,btn="Сохранить"){
    dialog.innerHTML=`<form autocomplete="off"><div class="line modal-head"><h2>${esc(title)}</h2><button aria-label="Закрыть" type="button" data-close>×</button></div><div class="modal-body">${body}</div>
    <div class="modal-foot">${remove?'<button type="button" class="danger" id="remove">Удалить</button>':""}<button type="button" data-close>Отмена</button><button type="submit" class="primary">${btn}</button></div></form>`;
    const form=dialog.querySelector("form");
    form.onsubmit=e=>{e.preventDefault();if(save(new FormData(form))!==false)dialog.close()};
    dialog.querySelectorAll("[data-close]").forEach(b=>b.onclick=()=>dialog.close());
    if(remove)$("#remove").onclick=()=>{if(confirm("Удалить запись из вашей демоверсии?")&&remove()!==false)dialog.close()};
    dialog.showModal();dialog.scrollTop=0;return form;
  }
  const nav=$("#nav");
  function menu(on){nav.classList.toggle("open",on);$("#menu").setAttribute("aria-expanded",String(on))}
  $("#menu").onclick=()=>menu(!nav.classList.contains("open"));
  nav.onclick=()=>menu(false);
  nav.innerHTML=Object.entries(pages).map(([key,title])=>
    (key==="products"||key==="settings"?'<div class="sep"></div>':"")+`<a href="#${key}">${title}</a>`).join("")+
    `<div class="sep"></div><a href="editor.html#home">Редактор главной</a><a href="editor.html#catalog">Редактор каталога</a>`;
  $("#reset").onclick=()=>modal("Сбросить демо?","<p>Все тестовые заказы, фотографии и изменения в этом браузере будут удалены. Вернутся исходные примеры.</p>",()=>{Demo.reset();location.href="#dashboard";location.reload()},null,"Сбросить");
  function orderRow(o){
    return `<button class="card row" data-order="${o.id}"><span class="item"><b>№${o.id} · ${esc(o.name)}</b><small>${esc(o.cake)}</small></span><span class="item schedule"><b>${day(o.day)} · ${esc(o.time)}</b><small>${esc(o.occasion)} · ${esc(o.guests)} чел.</small></span><strong>${money(o.price)}</strong><span class="status ${esc(o.status)}">${statuses[o.status]}</span><span class="arrow">›</span></button>`
  }
  function editOrder(id){
    const o=orders().find(x=>x.id===id);
    modal("Заказ №"+id,`<div class="summary"><b>${esc(o.name)} · +7 (000) 000-00-00</b><p>${esc(o.occasion)} · ${esc(o.guests)} чел.<br>Доставка ${day(o.day)} в ${esc(o.time)}</p><b>${esc(o.cake)} · ${money(o.price)}</b><p>${esc(o.detail)}</p></div>
      ${select("status","Статус заказа",statuses,o.status)}${area("note","Внутренняя заметка",o.note)}`,fd=>{
      if(!put("orders",orders().map(x=>x.id===id?{...x,status:fd.get("status"),note:fd.get("note")}:x)))return false;
      refresh();toast("Заказ сохранён");
    });
  }
  function callRow(x){
    return `<button data-call="${x.id}" class="row card"><span class="item"><b>${esc(x.name)}</b><small>+7 (000) 000-00-00 · ${day(x.day)}</small></span><span class="status ${x.done?"done":"new"}">${x.done?"Перезвонили":"Ждёт звонка"}</span><span class="arrow">›</span></button>`;
  }
  function dashboard(){
    const all=orders(),pending=calls().filter(x=>!x.done);
    const stats=[["orders",all.filter(o=>o.status==="new").length,"Новые заявки"],["orders",all.filter(o=>o.day===date()&&o.status!=="cancelled").length,"Доставки сегодня"],["products",db.portfolio.filter(x=>!x.hidden).length,"Работы на сайте"],["calls",pending.length,"Ждут звонка"]];
    view.innerHTML=`<div class="grid stats">${stats.map(([key,n,label])=>`<a class="card stat" href="#${key}"><span>${label}</span><b>${n}</b></a>`).join("")}</div>
      <div class="line section"><h2>Последние заявки</h2><button id="test">+ Тестовая заявка</button></div>
      <div class="stack">${all.slice(0,5).map(orderRow).join("")}</div>
      <div class="line section"><h2>Обратные звонки</h2><a href="#calls">Все звонки →</a></div>
      <div class="stack">${calls().slice(0,2).map(callRow).join("")}</div>
      <div class="line section"><h2>Витрина</h2><a href="#products">В каталог →</a></div>
      <div class="grid cards">${db["base-products"].slice(0,3).map(x=>`<button class="card" data-edit="base-products:${x.id}"><span><img alt="" loading="lazy" src="${esc(img(x.image))}"><b>${esc(x.title)} · ${money(x.price)}</b></span></button>`).join("")}</div>`;
    bindTest();
  }
  function bindTest(){
    $("#test").onclick=()=>{try{const id=Demo.addTest();render();toast("Создана тестовая заявка №"+id)}catch{toast("Не удалось добавить заявку")}};
  }
  function orderList(){
    view.innerHTML=`<div class="tools"><input type="search" aria-label="Поиск заказов" id="query" placeholder="Номер, имя, торт или заметка"><select id="filter" aria-label="Статус">${opts({"":"Все статусы",...statuses},"")}</select><button id="test">+ Тестовая заявка</button></div><div class="stack" id="list"></div>`;
    bindTest();bindSearch();
  }
  function bindSearch(){
    $("#query").oninput=refresh;
    if($("#filter"))$("#filter").onchange=refresh;
    refresh();
  }
  function refresh(){
    if(!$("#list")){render();return}
    const q=$("#query").value.trim().toLowerCase(), f=$("#filter")?.value;
    let rows=[];
    if(page==="orders"){
      rows=orders().filter(o=>(!f||o.status===f)&&[o.id,o.name,o.note,o.cake,o.detail].join(" ").toLowerCase().includes(q)).map(orderRow);
    }else{
      const keys=page==="products"?["base-products","portfolio"]:page==="exclusive"?["portfolio"]:[page];
      for(const key of keys){
        if(f&&f!==key)continue;
        let xs=db[key].filter(x=>[x.title,x.client_name,x.description,x.text,x.id].join(" ").toLowerCase().includes(q));
        if(page==="exclusive")xs.sort((a,b)=>(a.exclusive_priority||99)-(b.exclusive_priority||99));
        for(const x of xs){
          const price=key==="base-products"||key==="portfolio"?money(x.price):key==="reviews"?"★ "+x.rating:"";
          const caption=page==="exclusive"?(x.exclusive_priority?"Витрина · "+x.exclusive_priority:"Без приоритета"):key==="flavors"?x.velour:key==="reviews"?x.occasion:group[key];
          rows.push(`<button class="row card" data-edit="${key}:${x.id}">${x.image?`<img class="thumb" loading="lazy" src="${esc(img(x.image))}" alt="">`:""}<span class="item"><b>${esc(x.title||x.client_name)}</b><small>${esc(caption)}${x.hidden?" · Скрыто":""}</small></span><strong>${esc(price)}</strong><span class="arrow">›</span></button>`);
        }
      }
    }
    $("#list").innerHTML=rows.join("")||'<p class="card muted">Ничего не найдено</p>';
    if($("#count"))$("#count").textContent=rows.length+" записей";
  }
  function library(){
    const key=page==="products"||page==="exclusive"?"portfolio":page;
    const label={portfolio:"Добавить работу",flavors:"Добавить начинку",reviews:"Добавить отзыв"}[key];
    view.innerHTML=`${page==="exclusive"?'<p>Присвойте четырём работам приоритет от 1 до 4 для показа на главной.</p>':""}
    <div class="tools"><input type="search" id="query" aria-label="Поиск" placeholder="Поиск по названию или описанию">${page==="products"?`<select id="filter" aria-label="Тип">${opts({"":"Все позиции","base-products":"Базовые торты",portfolio:"Портфолио"},"")}</select>`:""}<button id="add">+ ${label}</button></div>
    <div class="line section"><span class="muted" id="count"></span><a target="_blank" rel="noopener" href="${page==="products"?"../catalog.html?preview=1":preview+"#"+page}">Посмотреть на сайте ↗</a></div><div class="stack" id="list"></div>`;
    $("#add").onclick=()=>edit(key);bindSearch();
  }
  const photos=()=>read("photos",[]);
  function media(){
    view.innerHTML=`<div class="card"><label>Добавить фото в библиотеку<input id="file" type="file" accept="image/png,image/jpeg,image/webp"></label><p class="muted">JPG, PNG или WebP до 10 МБ. Фотографии доступны при редактировании карточек только в этом браузере.</p></div><h2 class="section">Мои фотографии</h2><div class="grid media-grid">${photos().map((p,i)=>`<div class="card media-card"><img src="${esc(img(p))}" alt="Фото ${i+1}"><div class="line"><small>Фото ${i+1}</small><button data-delete="${p}">Удалить</button></div></div>`).join("")||'<p class="muted">Пока нет загруженных фото.</p>'}</div>
      <h2 class="section">Фото каталога</h2><div class="grid media-grid">${db.portfolio.map(p=>`<button class="card media-card" data-edit="portfolio:${p.id}"><span><img loading="lazy" alt="" src="${esc(img(p.image))}">${esc(p.title)}</span></button>`).join("")}</div>`;
    upload($("#file"),()=>{media();toast("Фото добавлено")});
  }
  function upload(inputEl,done){
    inputEl.onchange=async()=>{
      const file=inputEl.files[0];if(!file)return;
      const submit=dialog.querySelector('[type="submit"]');
      if(submit)submit.disabled=true;
      try{
        if(!["image/jpeg","image/png","image/webp"].includes(file.type)||file.size>10*1024*1024)throw Error();
        const pic=await createImageBitmap(file), canvas=document.createElement("canvas");
        const scale=Math.min(1,900/Math.max(pic.width,pic.height));canvas.width=Math.max(1,pic.width*scale);canvas.height=Math.max(1,pic.height*scale);
        canvas.getContext("2d").drawImage(pic,0,0,canvas.width,canvas.height);pic.close();
        const key="photo-"+Date.now();
        if(put(key,canvas.toDataURL("image/webp",.82))){if(put("photos",[...photos(),key]))done(key);else localStorage.removeItem(Demo.prefix+key)}
      }catch{alert("Выберите изображение JPG, PNG или WebP размером до 10 МБ.")}
      finally{if(submit)submit.disabled=false;inputEl.value=""}
    }
  }
  function edit(key,id){
    const isBase=key==="base-products",isWork=key==="portfolio",isFlavor=key==="flavors",isReview=key==="reviews";
    const x=db[key].find(a=>a.id===id)||{id:Date.now(),type:"portfolio",image:isFlavor?"":"assets/catalog/011.webp",price:0,volume_ml:0,decor_price:0,rating:5,featured_slot:0};
    const options=()=>Object.fromEntries([[x.image,"Текущее фото"],...photos().map((p,i)=>[p,"Моё фото "+(i+1)]),...db.portfolio.slice().sort((a,b)=>a.id-b.id).map(a=>[a.image,a.title])]);
    let fields=input(isReview?"client_name":"title",isReview?"Имя автора":isFlavor?"Название (основа — начинка)":"Название",isReview?x.client_name:x.title,"text","required maxlength=100",true);
    if(isWork||isBase){
      fields+=input("price","Цена основы, ₽",x.price,"number",`required min=${isBase?1:0}`)+input("volume_ml","Объём, мл",x.volume_ml,"number",x.type==="cube"?"readonly":"min=0 required");
      if(x.type!=="cube")fields+=area("description","Описание",x.description);
      if(isWork){
        fields+=input("decor_price","Декор, ₽",x.decor_price,"number","min=0 required")+select("format","Формат",{"":"По умолчанию",solid:"Цельный",cube:"Кубики"},x.format);
        fields+=tags("tags_topic","Тематика",topics,x)+tags("tags_persons","Количество гостей",sizes,x)+tags("tags_shape","Форма",shapes,x);
        fields+=select("featured_slot","Примеры на главной",{0:"По умолчанию",1:"Место 1",2:"Место 2",3:"Место 3"},x.featured_slot)+select("exclusive_priority","Эксклюзив",{0:"Без приоритета",1:"Место 1",2:"Место 2",3:"Место 3",4:"Место 4"},x.exclusive_priority);
      }
    }
    if(isFlavor)fields+=input("base_text","Основа",x.base_text)+input("filling_text","Начинка",x.filling_text)+input("velour","Велюр",x.velour);
    if(isReview)fields+=input("occasion","Повод",x.occasion)+input("rating","Оценка",x.rating,"number","min=1 max=5 required")+area("text","Отзыв",x.text,"required");
    if(!isBase)fields+=`<div class="checks full">${check("visible","Показывать на сайте",!x.hidden)}</div>`;
    const body=`<div class="photo-box"><img class="thumb" id="shot" alt="Фото" ${x.image?`src="${esc(img(x.image))}"`:"hidden"}><div>${select("image","Фото из библиотеки",options(),x.image)}<label>Загрузить своё фото<input type="file" id="file" accept="image/jpeg,image/png,image/webp"></label></div></div><div class="form-grid">${fields}</div>`;
    function saveList(list){
      if(isFlavor&&!list.some(r=>!r.hidden)){alert("Оставьте хотя бы одну начинку для конструктора.");return false}
      if(!put(key,list))return false;
      db[key]=list;refresh();toast("Сохранено в этом браузере");
    }
    const form=modal(id?(x.title||x.client_name):"Новая запись",body,fd=>{
      const row={...x,...Object.fromEntries(fd)};
      if(!isBase)row.hidden=!fd.has("visible");
      for(const k of ["price","volume_ml","decor_price","rating","featured_slot","exclusive_priority"])if(fd.has(k))row[k]=Number(fd.get(k));
      if(isFlavor&&!/^.+\s[—–-]\s.+$/.test(row.title.trim())){alert("Укажите основу и начинку через тире с пробелами, например «Ваниль — Малина».");return false}
      if(isWork){
        for(const k of ["tags_topic","tags_persons","tags_shape"])row[k]=fd.getAll(k);
        row.is_featured=Number(row.featured_slot>0);
        if(!id&&!row.format)row.format="solid";
      }
      row.images=row.image?[row.image]:[];
      const list=db[key].map(item=>{
        if(item.id===id)return row;
        const other={...item};
        if(isWork&&row.featured_slot&&other.featured_slot===row.featured_slot){other.featured_slot=0;other.is_featured=0}
        if(isWork&&row.exclusive_priority&&other.exclusive_priority===row.exclusive_priority)other.exclusive_priority=0;
        return other;
      });
      if(!id){list.unshift(row);if($("#filter"))$("#filter").value="";if($("#query"))$("#query").value=""}
      return saveList(list);
    },id&&!isBase?()=>saveList(db[key].filter(r=>r.id!==id)):null);
    const picker=form.elements.image;
    picker.onchange=()=>{const shot=$("#shot");shot.hidden=!picker.value;if(picker.value)shot.src=img(picker.value)};
    upload($("#file"),key=>{picker.innerHTML=opts(options(),key);picker.onchange()});
  }
  function settings(){
    const s=db.settings;
    view.innerHTML=`<form autocomplete="off" class="card form-grid">
      ${input("phone","Телефон",s.phone)}${input("callback_label","Кнопка звонка",s.callback_label)}
      ${input("telegram","Telegram",s.telegram)}${input("whatsapp","WhatsApp",s.whatsapp)}
      ${input("hero_title","Главный заголовок",s.hero_title,"text","required",true)}${area("hero_text","Текст первого экрана",s.hero_text)}
      ${input("delivery_title","Заголовок доставки",s.delivery_title,"text","required",true)}${area("delivery_text","Описание доставки",s.delivery_text)}
      <p class="full muted">Контакты в демо отображаются без активных ссылок. Если текст меняли в визуальном редакторе, его версия имеет приоритет.</p>
      <div class="full"><button class="primary">Сохранить</button></div></form>`;
    view.querySelector("form").onsubmit=e=>{e.preventDefault();const values=Object.fromEntries(new FormData(e.target));if(put("settings",values)){db.settings=values;toast("Настройки сохранены")}};
  }
  view.onclick=e=>{
    const b=e.target.closest("button");if(!b)return;
    const d=b.dataset;
    if(d.order)editOrder(+d.order);
    if(d.call){
      const x=calls().find(v=>v.id===+d.call);
      modal("Обратный звонок",`<p>${esc(x.name)} · +7 (000) 000-00-00</p><p class="section muted">${day(x.day)} · Тестовый запрос</p>`,()=>{
        if(!put("calls",calls().map(v=>v.id===x.id?{...v,done:!x.done}:v)))return false;
        render();toast("Статус изменён");
      },null,x.done?"Вернуть в работу":"Перезвонили");
    }
    if(d.edit){const [key,id]=d.edit.split(":");edit(key,Number(id))}
    if(d.delete){
      if(Object.keys(group).some(k=>db[k].some(x=>x.image===d.delete)))return toast("Сначала замените фото в карточке");
      if(confirm("Удалить фото из демо?")&&put("photos",photos().filter(p=>p!==d.delete))){localStorage.removeItem(Demo.prefix+d.delete);media()}
    }
  };
  function render(){
    const key=location.hash.slice(1);
    page=Object.hasOwn(pages,key)?key:"dashboard";
    $("#heading").textContent=pages[page];document.title=pages[page]+" · Демо админки";
    $("#preview").href=preview+({products:"#base",flavors:"#flavors",exclusive:"#exclusive",reviews:"#reviews",orders:"#order"}[page]||"");
    for(const a of nav.querySelectorAll("a"))a.classList.toggle("active",a.getAttribute("href")==="#"+page);
    if(page==="dashboard")dashboard();
    else if(page==="orders")orderList();
    else if(page==="calls")view.innerHTML=`<div class="stack">${calls().map(callRow).join("")}</div>`;
    else if(page==="settings")settings();
    else if(page==="media")media();
    else library();
  }
  async function init(){
    try{
      await Promise.all([...Object.keys(group),"settings"].map(async key=>db[key]=await load(key)));
      render();
    }catch{view.textContent="Не удалось загрузить данные. Обновите страницу."}
  }
  window.addEventListener("hashchange",()=>{dialog.close();render();scrollTo(0,0)});
  window.addEventListener("storage",e=>{if(e.key?.startsWith(Demo.prefix)&&!dialog.open){
    if(["orders","calls"].some(k=>e.key===Demo.prefix+k)){if(["dashboard","orders","calls"].includes(page))refresh()}
    else if(page!=="settings")init();
  }});
  window.addEventListener("pageshow",e=>{if(e.persisted)init()});
  init();
})();
