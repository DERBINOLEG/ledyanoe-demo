const wall=document.querySelector('#catalogWall');
const $=(q,r=document)=>r.querySelector(q);const $$=(q,r=document)=>[...r.querySelectorAll(q)];
const money=n=>Number(n||0).toLocaleString('ru-RU')+' ₽';
let works=[],typeFilter='all',topic='all',persons='all',geometry='all';
const cubePortfolioIds=new Set([1,9,18,19,24,26,29,30,31,32,33,36,37,39,48,51,53,54,55,56,59,60,67,68,69,70,73]);
const cloudPortfolioIds=new Set([15,16,20,21,27,28,40,43,44,63,66]);
function catalogKind(x){if(x.format)return x.format;if(x.type==='cube'||x.type==='solid')return x.type;return cubePortfolioIds.has(Number(x.id))?'cube':'solid';}
function catalogShapes(x){
  if(x.type==='solid') return [x.geometry||'round'];
  if(catalogKind(x)!=='solid') return [];
  if(Array.isArray(x.tags_shape)&&x.tags_shape.length) return x.tags_shape;
  return [cloudPortfolioIds.has(Number(x.id))?'cloud':'round'];
}
function catalogGeometry(x){return catalogShapes(x)[0]||'none';}

async function loadData(){
  const portfolioPromise=Demo.content('portfolio').then(r=>{if(!r.ok)throw new Error();return r.json();}).catch(()=>Array.from({length:73},(_,i)=>({id:i+1,title:`Работа ${String(i+1).padStart(2,'0')}`,description:'Индивидуальное оформление торта-мороженого.',image:`assets/catalog/${String(i+1).padStart(3,'0')}.webp`,category:'Портфолио',tags_topic:[],tags_persons:[],price:0,decor_price:0,volume_ml:0,type:'portfolio',geometry:'none'})));
  works=await portfolioPromise;
}

function currentItems(){
  // Общий каталог показывает только реальные выполненные работы.
  // Базовые карточки сетов 3×3/4×4 остаются на главной и в конструкторе.
  return works.filter(x=>{
    const kind=catalogKind(x);
    if(typeFilter!=='all'&&kind!==typeFilter) return false;
    // Тематика и масштаб относятся к реальным работам. Базовые товары не
    // притворяются «для девочек/мальчиков» и остаются только в общем типе.
    if(x.type==='portfolio'){
      if(topic!=='all'&&!(x.tags_topic||[]).includes(topic)) return false;
      if(persons!=='all'&&!(x.tags_persons||[]).includes(persons)) return false;
    } else if(topic!=='all'||persons!=='all') return false;
    if(typeFilter==='solid'&&geometry!=='all'&&!catalogShapes(x).includes(geometry)) return false;
    return true;
  });
}

function resetSubfilters(){
  topic='all'; persons='all'; geometry='all';
  $$('[data-filter-topic]').forEach(b=>b.classList.toggle('active',b.dataset.filterTopic==='all'));
  $$('[data-filter-persons]').forEach(b=>b.classList.toggle('active',b.dataset.filterPersons==='all'));
  $$('[data-filter-geometry]').forEach(b=>b.classList.toggle('active',b.dataset.filterGeometry==='all'));
}

function setDependentFilters(){
  // Тематика и количество персон остаются основными фильтрами каталога.
  $('#topicFilterLabel').hidden=false; $('#topicFilters').hidden=false;
  $('#personsFilterLabel').hidden=false; $('#personsFilters').hidden=false;

  // Форма нужна только при явном выборе «Цельные торты».
  // Используем не только hidden, но и inline display, чтобы старые CSS-правила
  // никогда не могли случайно вернуть строку в режимах «Все»/«Торты-кубики».
  const isSolid=typeFilter==='solid';
  const geometryLabel=$('#geometryFilterLabel');
  const geometryFilters=$('#geometryFilters');
  geometryLabel.hidden=!isSolid;
  geometryFilters.hidden=!isSolid;
  geometryLabel.style.display=isSolid?'':'none';
  geometryFilters.style.display=isSolid?'flex':'none';
  if(!isSolid){
    geometry='all';
    $$('[data-filter-geometry]').forEach(b=>b.classList.toggle('active',b.dataset.filterGeometry==='all'));
  }
}

function draftForProduct(item){
  return {id:item.id,title:item.title,detail:`${item.title} · ${Number(item.volume_ml||0).toLocaleString('ru-RU')} мл`,price:Number(item.price||0),config:{kind:item.type==='solid'?'solid':'cube',product_id:Number(item.id),title:item.title,geometry:item.geometry||'none',volume_ml:Number(item.volume_ml||0),base_price:Number(item.price||0),velour:false}};
}

function openItem(item){
  const modal=$('#workModal'),image=$('#workImg'),copy=$('#workCopy');
  image.src=String((item.images&&item.images[0])||item.image||''); image.alt=String(item.title||'Торт'); copy.replaceChildren();
  const eyebrow=document.createElement('span');eyebrow.className='eyebrow';
  eyebrow.textContent=item.type==='solid'?'ЦЕЛЬНЫЙ ТОРТ':item.type==='cube'?'ПОРЦИОННЫЙ ФОРМАТ':'РЕАЛЬНЫЙ ПРОЕКТ';
  const titleEl=document.createElement('h2');titleEl.textContent=String(item.title||'Работа');
  const desc=document.createElement('p');desc.textContent=String(item.description||'');
  copy.append(eyebrow,titleEl,desc);
  if(item.type==='solid'||item.type==='cube'){
    const breakdown=document.createElement('div');breakdown.className='price-breakdown';
    const row=(a,b)=>{const d=document.createElement('div'),s=document.createElement('span'),v=document.createElement('b');s.textContent=a;v.textContent=b;d.append(s,v);return d};
    breakdown.append(row('Объём',`${Number(item.volume_ml||0).toLocaleString('ru-RU')} мл`),row('Базовая стоимость',money(item.price)));
    copy.appendChild(breakdown);
    const link=document.createElement('a');link.className='btn neon';
    if(item.type==='cube'){link.href=(Demo.preview?'index.html?preview=1#flavors':'index.html#flavors');link.textContent='Выбрать начинку';}
    else {link.href=(Demo.preview?'index.html?preview=1#order':'index.html#order');link.textContent='Выбрать этот торт';link.addEventListener('click',()=>sessionStorage.setItem((Demo.preview?'icePreviewDraft':'projectDraft'),JSON.stringify(draftForProduct(item))));}
    copy.appendChild(link);
  } else {
    const breakdown=document.createElement('div');breakdown.className='price-breakdown';
    const row=(a,b)=>{const d=document.createElement('div'),s=document.createElement('span'),v=document.createElement('b');s.textContent=a;v.textContent=b;d.append(s,v);return d};
    const total=Number(item.price||0)+Number(item.decor_price||0);
    breakdown.append(row(item.volume_ml ? `Основа (${Number(item.volume_ml||0).toLocaleString('ru-RU')} мл)` : 'Основа',item.price?money(item.price):'по расчёту'),row('Декор ручной работы',item.decor_price?money(item.decor_price):'по расчёту'),row('Итого',total?money(total):'после согласования'));
    const link=document.createElement('a');link.className='btn neon';link.href=(Demo.preview?'index.html?preview=1#order':'index.html#order');link.textContent='Хочу похожий дизайн';
    link.addEventListener('click',()=>sessionStorage.setItem((Demo.preview?'icePreviewDraft':'projectDraft'),JSON.stringify({id:item.id,title:item.title,detail:`${item.title}${item.volume_ml ? ' · основа ' + item.volume_ml + ' мл' : ''}`,price:total,config:{kind:'portfolio',product_id:item.id,title:item.title,volume_ml:Number(item.volume_ml||0),base_price:Number(item.price||0),decor_price:Number(item.decor_price||0)}})));
    copy.append(breakdown,link);
  }
  modal.classList.add('open');document.body.classList.add('modal-open');
}

function cardLabel(item){
  const kind=catalogKind(item);
  if(kind==='cube') return 'Торты-кубики';
  const g=catalogGeometry(item);
  return `Цельный · ${{round:'Круглый',heart:'Сердце',cloud:'Облако'}[g]||'Формовой'}`;
}
function build(item){
  const article=document.createElement('article');article.className='catalog-item';article.tabIndex=0;article.setAttribute('role','button');article.dataset.id=item.id;
  const media=document.createElement('div');media.className='catalog-item-image';const img=document.createElement('img');img.src=String((item.images&&item.images[0])||item.image||'');img.alt=String(item.title||'Работа');img.loading='lazy';media.appendChild(img);
  const footer=document.createElement('div');footer.className='catalog-item-footer';const category=document.createElement('span');category.textContent=cardLabel(item);const titleEl=document.createElement('b');titleEl.textContent=String(item.title||'');footer.append(category,titleEl);article.append(media,footer);
  const action=()=>openItem(item);article.addEventListener('click',action);article.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();action();}});return article;
}
function renderFiltered(){
  const matched=currentItems();wall.classList.add('is-changing');
  setTimeout(()=>{wall.replaceChildren();if(!matched.length){const empty=document.createElement('p');empty.className='loading-note catalog-empty';empty.textContent='Для этой категории пока нет тортов.';wall.appendChild(empty);}else matched.forEach(x=>wall.appendChild(build(x)));wall.classList.remove('is-changing');wall.scrollTo?.({left:0,behavior:'smooth'});},120);
}
function applyFilter(){setDependentFilters();renderFiltered();}

$$('[data-filter-type]').forEach(b=>b.addEventListener('click',()=>{typeFilter=b.dataset.filterType;$$('[data-filter-type]').forEach(x=>x.classList.toggle('active',x===b));resetSubfilters();applyFilter();}));
$$('[data-filter-topic]').forEach(b=>b.addEventListener('click',()=>{topic=b.dataset.filterTopic;$$('[data-filter-topic]').forEach(x=>x.classList.toggle('active',x===b));renderFiltered();}));
$$('[data-filter-persons]').forEach(b=>b.addEventListener('click',()=>{persons=b.dataset.filterPersons;$$('[data-filter-persons]').forEach(x=>x.classList.toggle('active',x===b));renderFiltered();}));
$$('[data-filter-geometry]').forEach(b=>b.addEventListener('click',()=>{geometry=b.dataset.filterGeometry;$$('[data-filter-geometry]').forEach(x=>x.classList.toggle('active',x===b));renderFiltered();}));

function closeModal(modal){modal.classList.remove('open');if(!document.querySelector('.overlay.open'))document.body.classList.remove('modal-open');}
$$('[data-close]').forEach(button=>button.addEventListener('click',()=>{const modal=$('#'+button.dataset.close);if(modal)closeModal(modal);}));
$$('.overlay').forEach(modal=>modal.addEventListener('click',e=>{if(e.target===modal)closeModal(modal);}));document.addEventListener('keydown',e=>{if(e.key==='Escape')$$('.overlay.open').forEach(closeModal);});

loadData().then(()=>{setDependentFilters();renderFiltered();});
