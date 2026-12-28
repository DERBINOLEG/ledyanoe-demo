(() => {
  const root = document.getElementById('visualEditorRoot');
  if (!root) return;

  const frame = document.getElementById('siteFrame');
  const empty = document.getElementById('emptyState');
  const edit = document.getElementById('editState');
  const value = document.getElementById('editValue');
  const loc = document.getElementById('editLocation');
  const status = document.getElementById('saveStatus');
  const saveBtn = document.getElementById('saveText');
  const resetBtn = document.getElementById('resetText');
  const saveStyleBtn = document.getElementById('saveStyle');
  const resetStyleBtn = document.getElementById('resetStyle');
  const controls = {
    fontFamily: document.getElementById('fontFamily'), fontSize: document.getElementById('fontSize'),
    fontWeight: document.getElementById('fontWeight'), color: document.getElementById('fontColor'),
    fontStyle: document.getElementById('fontStyle'), textAlign: document.getElementById('textAlign'),
    lineHeight: document.getElementById('lineHeight'), letterSpacing: document.getElementById('letterSpacing')
  };
  let selected = null, saving = false;
  const setBusy=(on,text='')=>{saving=on;[saveBtn,resetBtn,saveStyleBtn,resetStyleBtn].forEach(b=>{if(b)b.disabled=on});if(text)status.textContent=text;};

  const catalog=location.hash==='#catalog';
  const base='../'+(catalog?'catalog.html':'index.html')+'?preview=1';
  document.querySelector('#pageName').textContent=catalog?'Редактор каталога':'Редактор главной';
  document.querySelector('#openSite').href=base;
  frame.src=base+'&visual_editor=1';
  async function post(kind,payload){
    try{
      const data=Demo.read(kind,{}), key=payload.page+':'+payload.key;
      const val=kind==='styles'?payload.style:payload.value;
      if(val && Object.keys(val).length) data[key]=val; else delete data[key];
      Demo.write(kind,data);
      if(kind==='texts' && selected?.key===payload.key)value.value=payload.value;
      return {ok:true,data:{style:payload.style}};
    }catch{return {ok:false,error:'Хранилище браузера недоступно или заполнено.'}}
  }
  function styleFromControls(){return{fontFamily:controls.fontFamily.value,fontSize:controls.fontSize.value,fontWeight:controls.fontWeight.value,color:controls.color.dataset.changed==='1'?controls.color.value:'',fontStyle:controls.fontStyle.value,textAlign:controls.textAlign.value,lineHeight:controls.lineHeight.value,letterSpacing:controls.letterSpacing.value};}
  function colorHex(value){const v=String(value||'').trim();if(/^#[0-9a-f]{6}$/i.test(v))return v;const m=v.match(/^rgba?\((\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);if(!m)return '#ffffff';return '#'+[m[1],m[2],m[3]].map(n=>Math.max(0,Math.min(255,Number(n))).toString(16).padStart(2,'0')).join('');}
  function fillStyle(style={},computed={}){controls.fontFamily.value=style.fontFamily||'';controls.fontSize.value=style.fontSize??'';const weightMap={'300':'400','500':'400','700':'800','900':'800'};controls.fontWeight.value=weightMap[String(style.fontWeight||'')]||style.fontWeight||'';controls.color.value=colorHex(style.color||computed.color||'#ffffff');controls.color.dataset.changed=style.color?'1':'0';controls.fontStyle.value=style.fontStyle||'normal';controls.textAlign.value=style.textAlign||'left';controls.lineHeight.value=style.lineHeight??'';controls.letterSpacing.value=style.letterSpacing??'';}
  controls.color?.addEventListener('input',()=>{controls.color.dataset.changed='1';previewStyle()});
  function previewStyle(){if(!selected)return;frame.contentWindow.postMessage({type:'site-style-preview',page:selected.page,key:selected.key,style:styleFromControls()},location.origin);}
  Object.values(controls).forEach(c=>{if(c&&c!==controls.color){c.addEventListener('input',previewStyle);c.addEventListener('change',previewStyle)}});
  window.addEventListener('message',(event)=>{if(event.source!==frame.contentWindow||event.origin!==location.origin||!event.data)return;if(event.data.type==='site-text-select'){selected=event.data;empty.hidden=true;edit.hidden=false;value.value=event.data.value||'';loc.textContent=event.data.label||event.data.key||'';status.textContent='';fillStyle(event.data.style||{},event.data.computed||{});return}if(event.data.type==='site-text-inline-save')handleInlineSave(event.data);});
  async function handleInlineSave(payload){if(saving){frame.contentWindow.postMessage({type:'site-text-inline-result',ok:false,error:'Дождитесь завершения предыдущего сохранения',requestId:payload.requestId},location.origin);return}setBusy(true,'Сохраняю…');const result=await post('texts',{page:payload.page,key:payload.key,value:payload.value});frame.contentWindow.postMessage({type:'site-text-inline-result',ok:result.ok,error:result.error,page:payload.page,key:payload.key,value:payload.value,requestId:payload.requestId},location.origin);status.textContent=result.ok?(payload.value?'Сохранено ✓':'Возвращён исходный текст ✓'):(result.error||'Не удалось сохранить');setBusy(false);}
  async function saveText(newValue){if(!selected||saving)return;setBusy(true,'Сохраняю текст…');const result=await post('texts',{page:selected.page,key:selected.key,value:newValue});if(result.ok){status.textContent=newValue?'Текст сохранён ✓':'Исходный текст восстановлен ✓';frame.contentWindow.postMessage({type:'site-text-updated',page:selected.page,key:selected.key,value:newValue},location.origin)}else status.textContent=result.error||'Не удалось сохранить';setBusy(false);}
  async function saveStyle(reset=false){if(!selected||saving)return;setBusy(true,reset?'Сбрасываю оформление…':'Сохраняю оформление…');const style=reset?{}:styleFromControls();const result=await post('styles',{page:selected.page,key:selected.key,style});if(result.ok){const saved=result.data?.style||{};selected.style=saved;fillStyle(saved,selected.computed||{});frame.contentWindow.postMessage({type:'site-style-updated',page:selected.page,key:selected.key,style:saved},location.origin);status.textContent=reset?'Оформление сброшено ✓':'Оформление сохранено ✓'}else status.textContent=result.error||'Не удалось сохранить оформление';setBusy(false);}
  saveBtn?.addEventListener('click',()=>saveText(value.value.trim()));resetBtn?.addEventListener('click',()=>{value.value='';saveText('')});saveStyleBtn?.addEventListener('click',()=>saveStyle(false));resetStyleBtn?.addEventListener('click',()=>saveStyle(true));value?.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key==='Enter'){e.preventDefault();saveText(value.value.trim())}});
})();
