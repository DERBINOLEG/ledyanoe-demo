(()=>{
if(!Demo.preview)return;
const path=location.pathname;
const page=path.includes('catalog')?'catalog':'home';
const editor=new URLSearchParams(location.search).get('visual_editor')==='1';
const BLOCKED='script,style,noscript,input,textarea,select,option,video,source,picture,img,svg';
const CANDIDATES='h1,h2,h3,h4,p,.eyebrow,.btn,button,.brand span,footer b,footer span,footer a,header nav a,.phone,.mini-link,small,label,.catalog-item-footer b,.catalog-item-footer span,strong';
const original=new Map();
let registry=new Map();

function scopeFor(el){
  return (el.closest('header.site-header')||el.closest('footer'))?'global':page;
}
function isUsable(el){
  if(!el || el.matches(BLOCKED) || el.closest('.overlay')) return false;
  if(el.closest('[data-no-visual-edit], form, #catalogWall, #homeShowcase, #cubeOptions, #flavorRow, #reviewTrack, #orderSummary, #projectGrid, .project-card, .visual-inline-editor, .product-panel, .demo-back, .filter-scroll')||el.querySelector('input,textarea,select,svg,img')) return false;
  const txt=(el.innerText||'').trim();
  if(!txt) return false;
  // Do not make a parent editable when it contains another text block candidate.
  if(el.querySelector('h1,h2,h3,h4,p,.btn,button')) return false;
  return true;
}
function cssPath(el,root){
  const parts=[];
  let n=el;
  while(n && n!==root && n.nodeType===1){
    let part=n.tagName.toLowerCase();
    if(n.id){part+='#'+n.id;parts.unshift(part);break;}
    const cls=[...n.classList].filter(c=>!c.startsWith('visual-')).slice(0,2);
    if(cls.length) part+='.'+cls.join('.');
    const siblings=n.parentElement?[...n.parentElement.children].filter(x=>x.tagName===n.tagName):[];
    if(siblings.length>1) part+=`:nth-of-type(${siblings.indexOf(n)+1})`;
    parts.unshift(part); n=n.parentElement;
  }
  return parts.join('>');
}
function keyFor(el,scope){
  const explicit=el.dataset.editKey;
  if(explicit) return explicit;
  const root=scope==='global'?document.body:(document.querySelector('main')||document.body);
  return cssPath(el,root);
}
function plainText(el){
  // Preserve deliberate line breaks in headings as new lines in the editor.
  const clone=el.cloneNode(true);
  clone.querySelectorAll('br').forEach(br=>br.replaceWith('\n'));
  return (clone.textContent||'').replace(/\u00a0/g,' ').trim();
}
function setPlainText(el,value){
  const next=String(value??'');
  if(plainText(el)===next.trim()) return;
  const lines=next.split(/\r?\n/);
  el.replaceChildren();
  lines.forEach((line,i)=>{if(i) el.appendChild(document.createElement('br')); el.appendChild(document.createTextNode(line));});
}
function scan(){
  registry=new Map();
  document.querySelectorAll(CANDIDATES).forEach(el=>{
    if(!isUsable(el)) return;
    const scope=scopeFor(el), key=keyFor(el,scope), id=`${scope}:${key}`;
    if(registry.has(id)) return;
    registry.set(id,{el,page:scope,key,id});
    if(!original.has(id)) original.set(id,plainText(el));
  });
}
const STYLE_PROPS=['fontFamily','fontSize','fontWeight','fontStyle','color','textAlign','lineHeight','letterSpacing'];
const storedStyles=new Map();
function normalizeStyle(raw){
  const s=raw&&typeof raw==='object'?raw:{}; const out={};
  STYLE_PROPS.forEach(k=>{if(s[k]!==undefined&&s[k]!==null&&s[k]!=='')out[k]=s[k]}); return out;
}
function applyStyle(el,style){
  STYLE_PROPS.forEach(k=>{el.style[k]=''});
  const s=normalizeStyle(style);
  if(s.fontFamily)el.style.fontFamily=s.fontFamily;
  if(s.fontSize)el.style.fontSize=Number(s.fontSize)+'px';
  if(s.fontWeight)el.style.fontWeight=String(s.fontWeight);
  if(s.fontStyle)el.style.fontStyle=s.fontStyle;
  if(s.color)el.style.color=s.color;
  if(s.textAlign)el.style.textAlign=s.textAlign;
  if(s.lineHeight)el.style.lineHeight=String(s.lineHeight);
  if(s.letterSpacing)el.style.letterSpacing=Number(s.letterSpacing)+'px';
}
function computedSnapshot(el){const c=getComputedStyle(el);return{color:c.color,fontSize:c.fontSize,fontFamily:c.fontFamily,fontWeight:c.fontWeight,fontStyle:c.fontStyle,textAlign:c.textAlign,lineHeight:c.lineHeight,letterSpacing:c.letterSpacing};}
async function applyStored(){
  scan();

  const texts=Demo.read('texts',{}),styles=Demo.read('styles',{});
  for(const [id,x] of registry){
    if(Object.hasOwn(texts,id))setPlainText(x.el,texts[id]);
    if(styles[id]){storedStyles.set(id,styles[id]);applyStyle(x.el,styles[id]);}
  }
}
let inlineEditor=null;
let pendingInline=null;
function closeInlineEditor(){
  if(inlineEditor){inlineEditor.remove();inlineEditor=null;}
}
function openInlineEditor(x){
  closeInlineEditor();
  document.querySelectorAll('.visual-editable-selected').forEach(el=>el.classList.remove('visual-editable-selected'));
  x.el.classList.add('visual-editable-selected');

  const box=document.createElement('div');
  box.className='visual-inline-editor';
  box.setAttribute('data-no-visual-edit','1');
  const label=document.createElement('div'); label.className='visual-inline-label'; label.textContent='Редактирование текста';
  const area=document.createElement('textarea'); area.className='visual-inline-input'; area.value=plainText(x.el); area.rows=Math.min(7,Math.max(2,area.value.split(/\r?\n/).length+1));
  const actions=document.createElement('div'); actions.className='visual-inline-actions';
  const save=document.createElement('button'); save.type='button'; save.className='visual-inline-save'; save.textContent='Сохранить';
  const reset=document.createElement('button'); reset.type='button'; reset.className='visual-inline-reset'; reset.textContent='Исходный';
  const cancel=document.createElement('button'); cancel.type='button'; cancel.className='visual-inline-cancel'; cancel.textContent='Отмена';
  const msg=document.createElement('span'); msg.className='visual-inline-msg';
  actions.append(save,reset,cancel,msg); box.append(label,area,actions); document.body.appendChild(box); inlineEditor=box;

  const rect=x.el.getBoundingClientRect();
  const width=Math.min(520,Math.max(300,rect.width));
  box.style.width=width+'px';
  let left=Math.min(window.innerWidth-width-14,Math.max(14,rect.left));
  let top=rect.bottom+10;
  if(top+box.offsetHeight>window.innerHeight-14) top=Math.max(14,rect.top-box.offsetHeight-10);
  box.style.left=left+'px';box.style.top=top+'px';

  parent.postMessage({type:'site-text-select',page:x.page,key:x.key,value:area.value,style:storedStyles.get(x.id)||{},computed:computedSnapshot(x.el),label:`${x.page==='global'?'Общий элемент':(page==='catalog'?'Каталог':'Главная')} · ${area.value.slice(0,70)}`},location.origin);

  const send=value=>{
    if(pendingInline)return;
    const requestId=Date.now()+'-'+Math.random();
    const before=plainText(x.el);
    msg.textContent='Сохраняю…'; save.disabled=true; reset.disabled=true;
    // Показываем изменение сразу — пользователь не ждёт сеть, чтобы увидеть результат.
    setPlainText(x.el,value!==''?value:(original.get(x.id)||before));
    pendingInline={requestId,x,before,value,started:Date.now()};
    parent.postMessage({type:'site-text-inline-save',page:x.page,key:x.key,value,requestId},location.origin);
    setTimeout(()=>{
      if(!pendingInline || pendingInline.requestId!==requestId)return;
      pendingInline=null; save.disabled=false; reset.disabled=false;
      msg.textContent='Нет ответа от сервера';
      setPlainText(x.el,before);
    },6500);
  };
  save.addEventListener('click',()=>send(area.value.trim()));
  reset.addEventListener('click',()=>{area.value='';send('')});
  cancel.addEventListener('click',()=>{x.el.classList.remove('visual-editable-selected');closeInlineEditor()});
  area.addEventListener('keydown',ev=>{
    if((ev.ctrlKey||ev.metaKey)&&ev.key==='Enter'){ev.preventDefault();send(area.value.trim())}
    if(ev.key==='Escape'){ev.preventDefault();cancel.click()}
  });
  setTimeout(()=>{area.focus();area.select()},0);
}
function enableOne(x){
  if(x.el.dataset.visualBound==='1') return;
  x.el.dataset.visualBound='1';
  x.el.classList.add('visual-editable-text');
  x.el.title='Нажмите, чтобы изменить текст';
  x.el.addEventListener('click',ev=>{
    ev.preventDefault(); ev.stopPropagation();
    openInlineEditor(x);
  },true);
}
function enableEditor(){
  document.documentElement.classList.add('visual-edit-mode');
  scan(); registry.forEach(enableOne);
  if(!document.getElementById('visualEditStyles')){
    const style=document.createElement('style'); style.id='visualEditStyles';
    style.textContent=`
.visual-edit-mode .visual-editable-text{outline:1px dashed rgba(0,191,255,.7);outline-offset:3px;cursor:text;border-radius:3px}
.visual-edit-mode .visual-editable-text:hover{outline:2px solid #00bfff;background:rgba(0,191,255,.12)}
.visual-edit-mode .visual-editable-selected{outline:2px solid #64f3d5!important;background:rgba(100,243,213,.16)!important}
.visual-inline-editor{position:fixed;z-index:2147483647;background:#071725;color:#fff;border:1px solid #00bfff;border-radius:12px;padding:12px;box-shadow:0 18px 60px rgba(0,0,0,.55);font:14px Arial,sans-serif}
.visual-inline-label{font-weight:800;margin-bottom:8px;color:#aeefff}
.visual-inline-input{display:block;width:100%;box-sizing:border-box;min-height:78px;max-height:250px;resize:vertical;background:#020b14;color:#fff;border:1px solid #245d79;border-radius:8px;padding:10px;font:15px/1.4 Arial,sans-serif;outline:none}
.visual-inline-input:focus{border-color:#64f3d5;box-shadow:0 0 0 2px rgba(100,243,213,.15)}
.visual-inline-actions{display:flex;gap:7px;align-items:center;margin-top:9px;flex-wrap:wrap}
.visual-inline-actions button{min-height:36px;border-radius:7px;border:1px solid #245d79;background:#0a2940;color:#fff;padding:7px 11px;cursor:pointer;font-weight:700}
.visual-inline-actions .visual-inline-save{background:#00bfff;color:#001522;border-color:#00bfff}
.visual-inline-msg{font-size:12px;color:#91a8b6;margin-left:auto}
`;
    document.head.appendChild(style);
  }
  document.addEventListener('click',e=>{if(e.target.closest('a,button'))e.preventDefault()},true);
}
function rescanDynamic(){
  scan();
  if(editor) registry.forEach(enableOne);
}
window.addEventListener('message',e=>{
  if(!editor||e.source!==parent||e.origin!==location.origin||!e.data||e.data.type!=='site-text-inline-result')return;
  if(pendingInline && e.data.requestId!==pendingInline.requestId)return;
  const pending=pendingInline; pendingInline=null;
  if(!inlineEditor)return;
  const msg=inlineEditor.querySelector('.visual-inline-msg');
  const save=inlineEditor.querySelector('.visual-inline-save'), reset=inlineEditor.querySelector('.visual-inline-reset');
  save.disabled=false;reset.disabled=false;
  if(e.data.ok){
    msg.textContent=e.data.value?'Сохранено ✓':'Исходный текст ✓';
    if(e.data.page&&e.data.key){scan();const x=registry.get(`${e.data.page}:${e.data.key}`);if(x)setPlainText(x.el,e.data.value!==''?e.data.value:(original.get(x.id)||plainText(x.el)));}
    setTimeout(()=>{if(inlineEditor)closeInlineEditor()},350);
  }else{
    if(pending)setPlainText(pending.x.el,pending.before);
    msg.textContent=e.data.error||'Ошибка сохранения';
  }
});
window.addEventListener('message',e=>{
  if(!editor||e.source!==parent||e.origin!==location.origin||!e.data||e.data.type!=='site-text-updated')return;
  closeInlineEditor(); scan(); const x=registry.get(`${e.data.page}:${e.data.key}`); if(!x)return;
  const val=e.data.value;
  setPlainText(x.el,val!==''?val:(original.get(x.id)||plainText(x.el)));
});
window.addEventListener('message',e=>{
  if(!editor||e.source!==parent||e.origin!==location.origin||!e.data||!['site-style-preview','site-style-updated'].includes(e.data.type))return;
  scan();const id=`${e.data.page}:${e.data.key}`,x=registry.get(id);if(!x)return;
  const style=normalizeStyle(e.data.style||{});applyStyle(x.el,style);
  if(e.data.type==='site-style-updated')storedStyles.set(id,style);
});
async function init(){
  await applyStored();
  if(editor) enableEditor();
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
