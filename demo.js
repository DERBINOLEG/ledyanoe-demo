(function(){
  "use strict";
  const prefix="ledyanoe-demo:v1:";
  const preview=new URLSearchParams(location.search).get("preview")==="1";
  const admin=location.pathname.includes("/admin/");
  const read=(key,fallback=null)=>{
    try {return JSON.parse(localStorage.getItem(prefix+key))??fallback;}catch{return fallback;}
  };
  const write=(key,value)=>localStorage.setItem(prefix+key,JSON.stringify(value));
  const reset=()=>Object.keys(localStorage).filter(k=>k.startsWith(prefix)).forEach(k=>localStorage.removeItem(k));
  async function load(key){
    const changed=(admin||preview)&&read(key);
    if(changed)return changed;
    const r=await fetch((admin?"../":"")+"content/"+key+".json");
    if(!r.ok)throw Error('Не удалось загрузить каталог');
    return r.json();
  }
  function img(path){
    if(!path)return "";
    if(/^photo-\d+$/.test(path))return read(path,"");
    if(/^assets\/[\w/-]+\.(webp|png)$/.test(path))return (admin?"../":"")+path;
    return "";
  }
  async function content(key){
    const rows=(await load(key)).filter(x=>!x.hidden);
    return {ok:true,json:async()=>rows.map(x=>({...x,image:img(x.image),images:x.image?[img(x.image)]:[]}))};
  }
  function date(offset=0){
    const d=new Date();d.setDate(d.getDate()+offset);
    return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
  }
  function orders(){
    return read("orders",[
      {id:105,name:"Анна",cake:"Сет 4×4",detail:"Фисташка и малина, декор с ягодами",guests:16,price:9500,day:date(2),time:"15:00",occasion:"День рождения",status:"new",note:""},
      {id:104,name:"Максим",cake:"Облако",detail:"Шоколадный велюр",guests:8,price:2900,day:date(1),time:"13:30",occasion:"Детский праздник",status:"new",note:""},
      {id:103,name:"Вера",cake:"Сет 3×3",detail:"Ваниль и клубника",guests:9,price:4500,day:date(),time:"17:00",occasion:"День рождения",status:"preparing",note:"Подготовить свечи"},
      {id:102,name:"Ирина",cake:"Классический круглый",detail:"Ванильный пломбир",guests:8,price:2900,day:date(3),time:"11:00",occasion:"Семейный ужин",status:"confirmed",note:""},
      {id:101,name:"Лев",cake:"Сет 4×4",detail:"Смешанный сет",guests:14,price:8000,day:date(-1),time:"12:00",occasion:"Корпоратив",status:"done",note:""}
    ]);
  }
  const calls=()=>read("calls",[{id:1,name:"Александра",day:date(),done:false}]);
  function addTest(form){
    const isOrder=form?.id==="orderForm"||!form;
    const rows=isOrder?orders():calls();
    const id=rows[0].id+1;
    const row={id,name:"Демо-клиент",day:date()};
    if(isOrder){
      const o=form?orderState:{};
      const data=form?new FormData(form):new Map();
      Object.assign(row,{cake:o.type||(form?"По пожеланиям":"Сет 3×3"),detail:o.detail||(form?"Выбор при обсуждении":"Шоколад и солёная карамель"),
        guests:data.get("guests")||9,price:form?o.price:4500,day:data.get("delivery_date")||date(2),time:data.get("delivery_time")||"14:30",
        occasion:data.get("occasion")||"День рождения",status:"new",note:""});
    }
    write(isOrder?"orders":"calls",[row,...rows]);
    return id;
  }
  window.Demo={prefix,read,write,reset,load,img,content,preview,date,orders,calls,addTest};
  if(admin||!preview)return;
  const settings=read("settings",{});
  for(const el of document.querySelectorAll("[data-setting-text]")){
    const val=settings[el.dataset.settingText]; if(val)el.textContent=val;
  }
  for(const a of document.querySelectorAll('a[href^="index.html"],a[href^="catalog.html"]'))a.search="?preview=1";
  const label=document.querySelector(".demo-label");
  if(label&&settings.phone&&settings.phone!=="+7 (000) 000-00-00") label.textContent=settings.phone;
  for(const key of ["telegram","whatsapp"]){
    if(!settings[key])continue;
    const item=document.createElement("span");item.textContent=settings[key];item.title=key;
    document.querySelector(".footer-social")?.append(item);
  }
  if(window.top===window){
    const back=document.createElement("a");
    back.className="demo-back";back.href="admin/";back.textContent="← В демо админки";
    document.body.append(back);
  }
  for(const form of document.forms){
    for(const [name,value] of [["name","Демо-клиент"],["phone","+7 (000) 000-00-00"]]){
      const input=form.elements.namedItem(name);
      if(input){input.readOnly=true;input.value=value;}
    }
    const button=form.querySelector('button[type="submit"]');
    if(button)button.textContent=form.id==="orderForm"?"Создать тестовую заявку":"Создать тестовый звонок";
  }
  const comment=document.querySelector("#orderComment");
  if(comment){comment.readOnly=true;comment.placeholder="В демо комментарий заполняется при выборе проекта";}
  const status=document.querySelector("#formStatus");
  if(status)status.textContent="Заявка появится только в демо админки этого браузера.";
  const callback=document.querySelector("#callbackModal p");
  if(callback)callback.textContent="Тестовый запрос появится в демо админки этого браузера.";
})();
