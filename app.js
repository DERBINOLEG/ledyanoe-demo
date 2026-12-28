const $ = (q, root = document) => root.querySelector(q);
const $$ = (q, root = document) => [...root.querySelectorAll(q)];
const money = n => Number(n || 0).toLocaleString('ru-RU') + ' ₽';
const text = value => String(value ?? '');

function node(tag, className, content) {
  const n = document.createElement(tag);
  if (className) n.className = className;
  if (content !== undefined) n.textContent = content;
  return n;
}

// ---------- modal helpers ----------
function openOverlay(id) {
  const modal = $('#' + id);
  if (!modal) return;
  modal.classList.add('open');
  modal.setAttribute('aria-hidden', 'false');
  document.body.classList.add('modal-open');
}
function closeOverlay(id) {
  const modal = $('#' + id);
  if (!modal) return;
  modal.classList.remove('open');
  modal.setAttribute('aria-hidden', 'true');
  if (!$('.overlay.open')) document.body.classList.remove('modal-open');
}
$$('[data-close]').forEach(b => b.addEventListener('click', () => closeOverlay(b.dataset.close)));
$$('.overlay').forEach(o => o.addEventListener('click', e => { if (e.target === o) closeOverlay(o.id); }));
document.addEventListener('keydown', e => { if (e.key === 'Escape') $$('.overlay.open').forEach(o => closeOverlay(o.id)); });

// ---------- hero video ----------
function openHeroVideo(){const v=$('#videoPopup');if(!v)return;v.pause();v.currentTime=0;v.muted=false;v.volume=1;openOverlay('videoModal');v.play().catch(()=>{});}
$('#soundOpen')?.addEventListener('click',e=>{e.stopPropagation();openHeroVideo();});
$('.phone-frame')?.addEventListener('click',e=>{if(e.target.closest('button'))return;openHeroVideo();});
$('[data-close="videoModal"]')?.addEventListener('click',()=>$('#videoPopup')?.pause());
$('#videoModal')?.addEventListener('click',e=>{if(e.target.id==='videoModal'){$('#videoPopup')?.pause();closeOverlay('videoModal');}});

// ---------- state ----------
let baseProducts = [];
let portfolio = [];
let flavorRows = [];
let cubeProducts = [];
let solidProducts = [];
let selectedSolid = null;
let guests = 12;
let builderSet = 9;
let selectedBase = 'Ванильный';
let selectedFilling = 'Клубника';
let mixedAssignments = [];
let orderState = { type: '', detail: '', price: 0, config: {} };
let selectedCubeIndex = -1;

function setOrderSummary(type, detail, price = 0, comment = '', config = {}) {
  orderState = { type, detail, price, config };
  const summary = $('#orderSummary');
  if (summary) {
    summary.replaceChildren();
    const b = node('b', '', type || 'Заказ ещё не собран');
    const s = node('span', '', detail || 'Выберите базовый формат или откройте конструктор.');
    if (price) s.textContent += ' · ' + money(price);
    summary.append(b, s);
  }
  if (comment && $('#orderComment')) $('#orderComment').value = comment;
}

// ---------- calculator -> cube set ----------
function selectedCubeProduct() {
  return cubeProducts.find(x => Math.round(Number(x.volume_ml) / 125) === builderSet) || null;
}
function selectCubeSet(size, { scroll = false } = {}) {
  builderSet = Number(size) === 16 ? 16 : 9;
  $$('.size-option').forEach(b => b.classList.toggle('active', Number(b.dataset.set) === builderSet));
  $$('.builder-set-btn').forEach(b => b.classList.toggle('active', Number(b.dataset.builderSet) === builderSet));
  const product = selectedCubeProduct();
  const cubeImg = $('#cubeProductImg');
  if (cubeImg && product) {
    const nextSrc = (product.images && product.images[0]) || product.image || 'assets/hero/hero-cake.webp';
    if (cubeImg.getAttribute('src') !== nextSrc) {
      cubeImg.classList.add('fade-swap');
      setTimeout(() => { cubeImg.src = nextSrc; cubeImg.alt = product.title || `Сет из ${builderSet} кубиков`; cubeImg.classList.remove('fade-swap'); }, 120);
    }
  }
  if (mixedAssignments.length !== builderSet) mixedAssignments = Array(builderSet).fill(null);
  selectedCubeIndex = -1;
  renderCubeMatrix();
  updateBuilderSummary();
  if (scroll) $('#base')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}
function drawGuests() {
  if ($('#guests')) $('#guests').textContent = guests;
  if ($('#volume')) $('#volume').textContent = (guests * 125).toLocaleString('ru-RU') + ' мл';
  if ($('#formGuests')) $('#formGuests').value = guests;
  if (guests <= 9) selectCubeSet(9);
  else if (guests <= 16) selectCubeSet(16);
  else selectCubeSet(16);
}
$('#plus')?.addEventListener('click', () => { guests = Math.min(100, guests + 1); drawGuests(); });
$('#minus')?.addEventListener('click', () => { guests = Math.max(1, guests - 1); drawGuests(); });
$('#formGuests')?.addEventListener('change', e => { guests = Math.min(300, Math.max(1, Number(e.target.value) || 1)); drawGuests(); });
$('#discussVolume')?.addEventListener('click',()=>{drawGuests();$('#order')?.scrollIntoView({behavior:'smooth'});setTimeout(()=>$('#formGuests')?.focus({preventScroll:true}),450);});

// ---------- tabs ----------
$$('.tab').forEach(b => b.addEventListener('click', () => {
  $$('.tab').forEach(x => x.classList.remove('active'));
  $$('.product-panel').forEach(x => x.classList.remove('active'));
  b.classList.add('active');
  $('#tab-' + b.dataset.tab)?.classList.add('active');
}));

// ---------- dynamic base products ----------
async function loadBaseProducts() {
  try {
    const r = await Demo.content('base-products');
    if (!r.ok) throw new Error();
    baseProducts = await r.json();
  } catch (_) { baseProducts = []; }
  cubeProducts = baseProducts.filter(x => x.type === 'cube');
  solidProducts = baseProducts.filter(x => x.type === 'solid');
  for(const b of $$('.builder-set-btn')){
    const n=Number(b.dataset.builderSet),item=cubeProducts.find(p=>p.volume_ml===n*125);
    if(item)b.textContent=item.title+' · '+item.volume_ml+' мл · '+money(item.price);
  }
  renderCubeProducts();
  selectCubeSet(builderSet);
  selectSolid('round');
}
function renderCubeProducts() {
  const host = $('#cubeOptions');
  if (!host || !cubeProducts.length) return;
  host.replaceChildren();
  cubeProducts.sort((a,b) => Number(a.volume_ml)-Number(b.volume_ml)).forEach((item, index) => {
    const size = Math.round(Number(item.volume_ml) / 125) || (index ? 16 : 9);
    const b = node('button', 'size-option' + (size === builderSet ? ' active' : ''));
    b.type = 'button'; b.dataset.set = size;
    const title = node('b', '', item.title || `Сет ${size}`);
    const volume = node('span', '', `${Number(item.volume_ml).toLocaleString('ru-RU')} мл`);
    const price = node('strong', '', money(item.price));
    b.append(title, volume, price);
    b.addEventListener('click', () => selectCubeSet(size));
    host.appendChild(b);
  });
}
function selectSolid(geometry) {
  selectedSolid = solidProducts.find(x => x.geometry === geometry) || solidProducts[0] || null;
  $$('.geometry-option').forEach(b => b.classList.toggle('active', b.dataset.geometry === (selectedSolid?.geometry || geometry)));
  if (!selectedSolid) return;
  $('#solidTitle').textContent = text(selectedSolid.title);
  $('#solidDescription').textContent = text(selectedSolid.description);
  $('#solidVolume').textContent = Number(selectedSolid.volume_ml).toLocaleString('ru-RU') + ' мл';
  $('#solidPrice').textContent = money(selectedSolid.price);
  const img = $('#solidProductImg');
  const nextSrc = (selectedSolid.images && selectedSolid.images[0]) || selectedSolid.image || 'assets/round-cake.webp';
  if (img) { img.classList.add('fade-swap'); setTimeout(() => { img.src = nextSrc; img.alt = selectedSolid.title; img.classList.remove('fade-swap'); }, 120); }
}
$$('.geometry-option').forEach(b => b.addEventListener('click', () => selectSolid(b.dataset.geometry)));
$('#solidToOrder')?.addEventListener('click', () => {
  if (!selectedSolid) return;
  const hasVelour = Boolean($('#velourCheck')?.checked);
  const velour = hasVelour ? ' · шоколадный велюр' : ' · без велюра';
  const type = `Цельный торт #${selectedSolid.id}`;
  const detail = `${selectedSolid.title} · ${Number(selectedSolid.volume_ml).toLocaleString('ru-RU')} мл${velour}`;
  setOrderSummary(type, detail, Number(selectedSolid.price), '', {
    kind:'solid', product_id:Number(selectedSolid.id), title:selectedSolid.title,
    geometry:selectedSolid.geometry, volume_ml:Number(selectedSolid.volume_ml||0),
    base_price:Number(selectedSolid.price||0), velour:hasVelour
  });
  location.hash = 'order';
});

// ---------- flavors ----------
const baseLabel = title => ({'Фисташка':'Фисташковый','Ваниль':'Ванильный','Шоколад':'Шоколадный'}[title] || title);
async function loadFlavors() {
  try {
    const r = await Demo.content('flavors');
    if (!r.ok) throw new Error();
    flavorRows = await r.json();
  } catch (_) {
    flavorRows = [
      {title:'Фисташка — Малина',base_text:'Фисташковый пломбир',filling_text:'Малиновая начинка',velour:'Зелёный велюр'},
      {title:'Ваниль — Клубника',base_text:'Ванильный пломбир',filling_text:'Клубничная начинка',velour:'Розовый велюр'},
      {title:'Шоколад — Солёная карамель',base_text:'Шоколадный пломбир',filling_text:'Солёная карамель',velour:'Шоколадный велюр'}
    ];
  }
  renderFlavorCards();
  renderBuilderChoices();
}
function parsePair(row) {
  const parts = text(row.title).split(/\s+[—–-]\s+/);
  return { base: baseLabel(parts[0] || 'Ваниль'), filling: parts[1] || 'Клубника' };
}
function renderFlavorCards() {
  const host = $('#flavorRow'); if (!host) return;
  host.replaceChildren();
  flavorRows.forEach((row, i) => {
    const card = node('article', `flavor-card flavor-tone-${i%3}`);
    const cut = node('div', 'cutaway'); cut.append(node('i'), node('i'), node('i'));
    const velour = node('span', '', text(row.velour || 'ШОКОЛАДНЫЙ ВЕЛЮР').toUpperCase());
    const h = node('h3','', row.title);
    const p = node('p','', [row.base_text, row.filling_text].filter(Boolean).join(' · '));
    const b = node('button','flavor-add','В конструктор →'); b.type='button';
    b.addEventListener('click', () => { const pair=parsePair(row); selectedBase=pair.base; selectedFilling=pair.filling; renderBuilderChoices(); openBuilder(); });
    if(row.image){const img=node('img','flavor-photo');img.src=row.image;img.alt=row.title;cut.replaceChildren(img);}
    card.append(cut, velour, h, p, b); host.appendChild(card);
  });
}

// ---------- builder ----------
function uniquePairsPart(which) {
  const vals = flavorRows.map(parsePair).map(x => x[which]);
  return [...new Set(vals)];
}
function renderBuilderChoices() {
  const bases = uniquePairsPart('base');
  const fillings = uniquePairsPart('filling');
  if (bases.length && !bases.includes(selectedBase)) selectedBase = bases[0];
  if (fillings.length && !fillings.includes(selectedFilling)) selectedFilling = fillings[0];
  const render = (host, values, selected, onPick) => {
    if (!host) return; host.replaceChildren();
    values.forEach(v => { const b=node('button','choice-btn'+(v===selected?' active':''),v); b.type='button'; b.addEventListener('click',()=>onPick(v)); host.appendChild(b); });
  };
  render($('#baseChoices'), bases, selectedBase, v => { selectedBase=v; renderBuilderChoices(); });
  render($('#fillingChoices'), fillings, selectedFilling, v => { selectedFilling=v; renderBuilderChoices(); });
  if ($('#previewFlavor')) $('#previewFlavor').textContent = `${selectedBase} — ${selectedFilling}`;
  const exact = flavorRows.find(row=>{const p=parsePair(row);return p.base===selectedBase&&p.filling===selectedFilling;});
  const previewImg=$('#flavorPreviewImg');
  if(previewImg){if(exact?.image){previewImg.src=exact.image;previewImg.hidden=false;}else{previewImg.removeAttribute('src');previewImg.hidden=true;}}
  $('#flavorPreview')?.classList.remove('flash'); requestAnimationFrame(()=>$('#flavorPreview')?.classList.add('flash'));
}
function currentPair() { return `${selectedBase} — ${selectedFilling}`; }
function builderBasePrice() {
  const item = cubeProducts.find(x => Math.round(Number(x.volume_ml)/125) === builderSet);
  return Number(item?.price || (builderSet === 9 ? 4500 : 8000));
}
function flavorClass(pair){let h=0;for(const ch of String(pair||''))h=(h*31+ch.charCodeAt(0))%360;return `hsl(${h} 52% 42%)`;}
function renderCubeMatrix() {
  const host=$('#cubeMatrix'); if(!host) return;
  if (mixedAssignments.length !== builderSet) mixedAssignments = Array(builderSet).fill(null);
  host.style.setProperty('--matrix-size', builderSet === 9 ? 3 : 4);
  host.replaceChildren();
  mixedAssignments.forEach((pair,i)=>{
    const b=node('button','matrix-cube'+(pair?' assigned':'')+(i===selectedCubeIndex?' selected':''), String(i+1)); b.type='button'; b.title=pair || 'Назначить выбранный вкус';
    if(pair){b.style.setProperty('--cube-flavor',flavorClass(pair));const small=node('small','',pair); b.appendChild(small);}
    b.addEventListener('click',()=>{ selectedCubeIndex=i; mixedAssignments[i]=currentPair(); renderCubeMatrix(); updateBuilderSummary(); });
    host.appendChild(b);
  });
}
function updateBuilderSummary() {
  if ($('#builderSetSummary')) $('#builderSetSummary').textContent = `${builderSet} кубиков`;
  const decor = Number($('#decorSelect')?.selectedOptions[0]?.dataset.price || 0);
  const customDecor=$('#decorSelect')?.value==='Индивидуальный тематический';
  if ($('#builderPrice')) $('#builderPrice').textContent = customDecor ? money(builderBasePrice())+' + декор по расчёту' : money(builderBasePrice()+decor);
  const mixed = $('#mixedSetCheck')?.checked;
  const missing = mixed ? mixedAssignments.filter(x=>!x).length : 0;
  if ($('#builderHint')) $('#builderHint').textContent = mixed && missing ? `Осталось назначить: ${missing} куб.` : 'Готово к добавлению в заявку.';
}
function openBuilder() { renderBuilderChoices(); renderCubeMatrix(); updateBuilderSummary(); openOverlay('builderModal'); }
$('#openBuilder')?.addEventListener('click', openBuilder);
$('#openBuilderHero')?.addEventListener('click', openBuilder);
$$('.builder-set-btn').forEach(b => b.addEventListener('click',()=>selectCubeSet(Number(b.dataset.builderSet))));
$('#decorSelect')?.addEventListener('change', updateBuilderSummary);
$('#mixedSetCheck')?.addEventListener('change', e => { $('#cubeMatrixWrap').hidden=!e.target.checked; if(e.target.checked) renderCubeMatrix(); updateBuilderSummary(); });
$('#builderDone')?.addEventListener('click', () => {
  const mixed = $('#mixedSetCheck')?.checked;
  if (mixed && mixedAssignments.some(x=>!x)) { updateBuilderSummary(); return; }
  const assignments = mixed ? mixedAssignments.map((pair,i)=>{const [base,filling]=String(pair).split(' — ');return {cube:i+1,base,filling};}) : Array.from({length:builderSet},(_,i)=>({cube:i+1,base:selectedBase,filling:selectedFilling}));
  let detail;
  if (mixed) {
    const counts = mixedAssignments.reduce((acc,p)=>(acc[p]=(acc[p]||0)+1,acc),{});
    detail = Object.entries(counts).map(([k,v])=>`${v}× ${k}`).join(', ');
  } else detail = `${builderSet}× ${currentPair()}`;
  const decor = $('#decorSelect')?.value || 'Минимализм';
  const customDecor=decor==='Индивидуальный тематический';
  const price = builderBasePrice()+Number($('#decorSelect')?.selectedOptions[0]?.dataset.price || 0);
  const decorText=customDecor ? 'Индивидуальный тематический — по расчёту' : decor;
  const baseProduct = selectedCubeProduct();
  setOrderSummary(`Сет из ${builderSet} кубиков`, `${detail} · ${decorText}`, price, '', {
    kind:'cube_set', product_id:Number(baseProduct?.id || 0), title:baseProduct?.title || `Сет ${builderSet}`,
    set_size:builderSet, volume_ml:Number(baseProduct?.volume_ml || builderSet*125), base_price:Number(baseProduct?.price || builderBasePrice()),
    mixed:Boolean(mixed), assignments, decor, decor_price:customDecor?null:Number($('#decorSelect')?.selectedOptions[0]?.dataset.price||0)
  });
  closeOverlay('builderModal'); location.hash='order';
});

// ---------- featured portfolio + combined filters ----------
const topicNames={girls:'ДЛЯ ДЕВОЧЕК',boys:'ДЛЯ МАЛЬЧИКОВ',teens:'ДЛЯ ПОДРОСТКОВ',adults:'ДЛЯ ВЗРОСЛЫХ',mult:'МУЛЬТ-ТОРТЫ'};
let activeTopic='all', activePersons='all';
async function loadPortfolio() {
  try { const r=await Demo.content('portfolio'); if(!r.ok) throw new Error(); portfolio=await r.json(); }
  catch(_){ portfolio=[]; }
  renderHomeShowcase();
  renderProjects();
}
function projectMatches(p){ return (activeTopic==='all'||(p.tags_topic||[]).includes(activeTopic)) && (activePersons==='all'||(p.tags_persons||[]).includes(activePersons)); }
function homeBadge(p){
  const first=(p.tags_topic||[])[0];
  return topicNames[first] || (p.category && p.category!=='Портфолио' ? String(p.category).toUpperCase() : 'АВТОРСКИЙ');
}
function renderHomeShowcase(){
  const host=$('#homeShowcase'); if(!host) return; host.replaceChildren();
  let rows=portfolio.filter(p=>Number(p.is_featured)===1).sort((a,b)=>(Number(a.featured_slot)||99)-(Number(b.featured_slot)||99)).slice(0,3);
  if(!rows.length) rows=portfolio.slice(0,3);
  if(!rows.length){ host.appendChild(node('p','loading-note','Избранные работы пока не выбраны.')); return; }
  rows.forEach((p,i)=>{
    const card=node('article','showcase-card home-work'+(i===0?' showcase-tall':''));
    card.tabIndex=0; card.setAttribute('role','button'); card.setAttribute('aria-label',`Открыть проект ${p.title||''}`);
    const media=node('div','showcase-media'); const img=node('img'); img.src=p.image||p.images?.[0]||''; img.alt=p.title||'Пример работы'; img.loading='lazy'; media.appendChild(img);
    const copy=node('div','showcase-copy'); copy.append(node('span','',homeBadge(p)),node('strong','',p.title||'Проект'),node('small','',p.description||'Индивидуальное оформление'));
    card.append(media,copy);
    const action=()=>openProject(p); card.addEventListener('click',action); card.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();action();}}); host.appendChild(card);
  });
}
function buildProjectCard(p,index){
  const card=node('article','project-card'); card.dataset.id=p.id; card.tabIndex=0; card.setAttribute('role','button');
  const media=node('div','project-media'); const img=node('img'); img.src=p.image||p.images?.[0]||''; img.alt=p.title||'Проект'; img.loading='lazy'; media.appendChild(img);
  const copy=node('div','project-copy'); const tag=node('span','project-tag',topicNames[(p.tags_topic||[])[0]]||'АВТОРСКИЙ ПРОЕКТ'); const h=node('h3','',p.title||'Проект'); const d=node('p','',p.description||'Индивидуальное оформление под ваш праздник'); const open=node('b','project-open','Открыть проект '); const arrow=node('i','','→'); open.appendChild(arrow); copy.append(tag,h,d,open); card.append(media,copy);
  const action=()=>openProject(p); card.addEventListener('click',action); card.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();action();}}); return card;
}
function projectSort(a,b){
  const ap=Number(a.exclusive_priority)||999,bp=Number(b.exclusive_priority)||999;
  return ap-bp||Number(a.id)-Number(b.id);
}
function currentExclusivePool(){
  // На главной тематика выбирает стабильную витрину максимум из четырёх работ.
  // Фильтр персон только сужает эту четвёрку и никогда не подмешивает новые карточки.
  const themed=(activeTopic==='all'?portfolio:portfolio.filter(p=>(p.tags_topic||[]).includes(activeTopic))).sort(projectSort);
  if(activeTopic==='all') return themed.slice(0,4);
  const personKinds=['under8','9to15','16to25','over25'];
  const available=new Set(); themed.forEach(p=>(p.tags_persons||[]).forEach(t=>available.add(t)));
  const uncovered=new Set(personKinds.filter(t=>available.has(t)));
  const chosen=[], left=[...themed];
  while(chosen.length<4 && left.length){
    let bestIndex=0,bestScore=-1;
    left.forEach((p,i)=>{
      const coverage=(p.tags_persons||[]).filter(t=>uncovered.has(t)).length;
      const priority=Number(p.exclusive_priority)||999;
      const score=coverage*1000+(priority<999?(100-priority):0)-i/1000;
      if(score>bestScore){bestScore=score;bestIndex=i;}
    });
    const [pick]=left.splice(bestIndex,1);chosen.push(pick);
    (pick.tags_persons||[]).forEach(t=>uncovered.delete(t));
  }
  return chosen;
}
function renderProjects(){
  const host=$('#projectGallery'); if(!host)return;
  const base=currentExclusivePool();
  const matched=(activePersons==='all'?base:base.filter(p=>(p.tags_persons||[]).includes(activePersons)));
  host.classList.add('is-changing');
  setTimeout(()=>{
    host.replaceChildren();
    if(!matched.length){host.appendChild(node('p','loading-note project-empty','Для этой комбинации фильтров пока нет отмеченных работ. Попробуйте другой тег.'));host.classList.remove('is-changing');return;}
    matched.forEach((p,i)=>host.appendChild(buildProjectCard(p,i)));
    host.classList.remove('is-changing');
  },140);
}
$$('[data-filter-topic]').forEach(b=>b.addEventListener('click',()=>{activeTopic=b.dataset.filterTopic; $$('[data-filter-topic]').forEach(x=>x.classList.toggle('active',x===b)); renderProjects();}));
$$('[data-filter-persons]').forEach(b=>b.addEventListener('click',()=>{activePersons=b.dataset.filterPersons; $$('[data-filter-persons]').forEach(x=>x.classList.toggle('active',x===b)); renderProjects();}));
function openProject(p){
  $('#workImg').src=p.image||p.images?.[0]||''; $('#workImg').alt=p.title||'Проект'; const copy=$('#workCopy'); copy.replaceChildren();
  copy.append(node('span','eyebrow','РЕАЛЬНЫЙ ПРОЕКТ'),node('h2','',p.title),node('p','',p.description||''));
  const breakdown=node('div','price-breakdown');
  const row=(label,value)=>{const d=node('div');d.append(node('span','',label),node('b','',value));return d;};
  breakdown.append(row(p.volume_ml ? `Основа (${Number(p.volume_ml||0).toLocaleString('ru-RU')} мл)` : 'Основа',p.price?money(p.price):'по расчёту'),row('Декор ручной работы',p.decor_price?money(p.decor_price):'по расчёту'));
  const total=Number(p.price||0)+Number(p.decor_price||0); breakdown.append(row('Итого',total?money(total):'после согласования')); copy.appendChild(breakdown);
  const button=node('button','btn neon','Хочу похожий дизайн'); button.type='button'; button.addEventListener('click',()=>{ const detail=`${p.title}${p.volume_ml ? ' · основа ' + p.volume_ml + ' мл' : ''} · декор ${p.decor_price?money(p.decor_price):'по расчёту'}`; setOrderSummary(`Проект #${p.id}`,detail,total,`Хочу похожий дизайн: ${p.title}. `,{kind:'portfolio',product_id:p.id,title:p.title,volume_ml:Number(p.volume_ml||0),base_price:Number(p.price||0),decor_price:Number(p.decor_price||0)}); closeOverlay('workModal'); $('#order')?.scrollIntoView({behavior:'smooth'}); }); copy.appendChild(button); openOverlay('workModal');
}

// ---------- reviews ----------
function openReviewPhoto(src,alt){const full=$('#reviewPhotoFull');if(!full)return;full.src=src;full.alt=alt||'Фотография из отзыва';openOverlay('reviewPhotoModal');}
$('[data-close="reviewPhotoModal"]')?.addEventListener('click',()=>closeOverlay('reviewPhotoModal'));
$('#reviewPhotoModal')?.addEventListener('click',e=>{if(e.target.id==='reviewPhotoModal')closeOverlay('reviewPhotoModal');});
$('#reviewTrack')?.addEventListener('click',e=>{const img=e.target.closest('.review-photo img');if(img)openReviewPhoto(img.currentSrc||img.src,img.alt);});
let reviewIndex=0;
function syncReviewControls(){const slides=$$('.review-slide');const disabled=slides.length<2;for(const id of ['#reviewPrev','#reviewNext']){const b=$(id);if(b){b.disabled=disabled;b.setAttribute('aria-disabled',String(disabled));}}}
function showReview(i){const slides=$$('.review-slide');if(!slides.length)return;reviewIndex=(i+slides.length)%slides.length;slides.forEach((s,n)=>s.classList.toggle('active',n===reviewIndex));syncReviewControls();}
$('#reviewPrev')?.addEventListener('click',()=>showReview(reviewIndex-1)); $('#reviewNext')?.addEventListener('click',()=>showReview(reviewIndex+1));
{const track=$('#reviewTrack');let touchX=null;if(track){track.addEventListener('touchstart',e=>{touchX=e.changedTouches[0]?.clientX??null;},{passive:true});track.addEventListener('touchend',e=>{if(touchX===null)return;const dx=(e.changedTouches[0]?.clientX??touchX)-touchX;touchX=null;if(Math.abs(dx)>45)showReview(reviewIndex+(dx<0?1:-1));},{passive:true});}}
async function loadReviews(){
  try{const r=await Demo.content('reviews'); if(!r.ok)return; const rows=await r.json(); if(!rows.length){$('#reviews').hidden=true;return;} const host=$('#reviewTrack');host.replaceChildren(); rows.forEach((r,i)=>{const a=node('article','review-slide'+(i===0?' active':''));const photo=node('div','review-photo');const img=node('img');img.src=r.image||'assets/catalog/011.webp';img.alt='Отзыв '+(r.client_name||'клиента');photo.appendChild(img);const copy=node('div');copy.append(node('div','stars','★'.repeat(Math.max(1,Math.min(5,Number(r.rating)||5)))),node('blockquote','',`«${r.text||''}»`),node('b','',r.client_name||'Клиент'),node('span','',r.occasion||''));a.append(photo,copy);host.appendChild(a);}); reviewIndex=0;syncReviewControls();}catch(_){}
}

// ---------- FAQ smooth open ----------
$$('.faq details').forEach(details=>{const answer=$('.faq-answer',details);if(!answer)return; const sync=()=>{answer.style.maxHeight=details.open?answer.scrollHeight+'px':'0px';}; sync(); details.addEventListener('toggle',sync); window.addEventListener('resize',sync);});

// ---------- date, time, phone ----------
for(let h=9;h<=21;h++) for(const m of [0,30]){ if(h===21&&m===30)continue; const t=String(h).padStart(2,'0')+':'+String(m).padStart(2,'0'); const o=node('option','',t);o.value=t;$('#timeSelect')?.appendChild(o); }
function phoneMaskValue(value){let digits=String(value||'').replace(/\D/g,'');if(digits[0]==='8')digits='7'+digits.slice(1);if(digits[0]!=='7')digits='7'+digits;digits=digits.slice(0,11);let out='+7';if(digits.length>1)out+=' ('+digits.slice(1,4);if(digits.length>=4)out+=')';if(digits.length>4)out+=' '+digits.slice(4,7);if(digits.length>7)out+='-'+digits.slice(7,9);if(digits.length>9)out+='-'+digits.slice(9,11);return out;}
$('#phoneInput')?.addEventListener('input',e=>{e.target.value=phoneMaskValue(e.target.value);});

// Lightweight offline datepicker: today and past days are disabled.
{const input=$('#deliveryDate'), pop=$('#datePopover'), days=$('#dateDays'), monthLabel=$('#dateMonth');if(input&&pop&&days&&monthLabel){
  const today=new Date();today.setHours(0,0,0,0);const minDate=new Date(today);minDate.setDate(minDate.getDate()+1);let cursor=new Date(minDate.getFullYear(),minDate.getMonth(),1);let selected=null;
  const iso=d=>{const y=d.getFullYear(),m=String(d.getMonth()+1).padStart(2,'0'),day=String(d.getDate()).padStart(2,'0');return `${y}-${m}-${day}`};
  const pretty=d=>d.toLocaleDateString('ru-RU',{day:'2-digit',month:'long',year:'numeric'});
  function renderCalendar(){monthLabel.textContent=cursor.toLocaleDateString('ru-RU',{month:'long',year:'numeric'});days.replaceChildren();const first=new Date(cursor.getFullYear(),cursor.getMonth(),1);const offset=(first.getDay()+6)%7;const startDate=new Date(first);startDate.setDate(first.getDate()-offset);for(let i=0;i<42;i++){const d=new Date(startDate);d.setDate(startDate.getDate()+i);const b=node('button',d.getMonth()===cursor.getMonth()?'':'outside',String(d.getDate()));b.type='button';b.disabled=d<minDate;if(selected&&iso(d)===iso(selected))b.classList.add('selected');b.addEventListener('click',()=>{selected=d;input.value=iso(d);input.dataset.pretty=pretty(d);pop.hidden=true;input.setAttribute('aria-expanded','false');});days.appendChild(b);}}
  function openCalendar(){pop.hidden=false;input.setAttribute('aria-expanded','true');renderCalendar();}
  input.addEventListener('click',openCalendar);$('#datePickerOpen')?.addEventListener('click',openCalendar);$('#datePrev')?.addEventListener('click',()=>{const prev=new Date(cursor.getFullYear(),cursor.getMonth()-1,1);if(prev.getFullYear()>minDate.getFullYear()||prev.getMonth()>=minDate.getMonth()||prev.getFullYear()>minDate.getFullYear()){cursor=prev;renderCalendar();}});$('#dateNext')?.addEventListener('click',()=>{cursor=new Date(cursor.getFullYear(),cursor.getMonth()+1,1);renderCalendar();});document.addEventListener('click',e=>{if(!$('#datePicker')?.contains(e.target)){pop.hidden=true;input.setAttribute('aria-expanded','false');}});
}}

// ---------- boot ----------
drawGuests();
try{const draft=JSON.parse(sessionStorage.getItem((Demo.preview?'icePreviewDraft':'projectDraft'))||'null');if(draft){setOrderSummary(`Проект #${draft.id}`,draft.detail||draft.title,Number(draft.price||0),`Хочу похожий дизайн: ${draft.title}. `,draft.config||{});sessionStorage.removeItem((Demo.preview?'icePreviewDraft':'projectDraft'));}}catch(_){}
syncReviewControls();
Promise.all([loadBaseProducts(),loadFlavors(),loadPortfolio(),loadReviews()]).catch(()=>{});
