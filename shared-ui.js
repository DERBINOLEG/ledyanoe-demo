(() => {
  const $=(q,r=document)=>r.querySelector(q), $$=(q,r=document)=>[...r.querySelectorAll(q)];
  function open(id){const m=$('#'+id);if(!m)return;m.classList.add('open');m.setAttribute('aria-hidden','false');document.body.classList.add('modal-open');}
  function close(id){const m=$('#'+id);if(!m)return;m.classList.remove('open');m.setAttribute('aria-hidden','true');if(!$('.overlay.open'))document.body.classList.remove('modal-open');}
  const header=$('.site-header');
  const syncHeader=()=>header?.classList.toggle('scrolled',window.scrollY>24);
  window.addEventListener('scroll',syncHeader,{passive:true}); syncHeader();
  $$('[data-callback-open]').forEach(b=>b.addEventListener('click',()=>open('callbackModal')));
  $$('[data-close="callbackModal"]').forEach(b=>b.addEventListener('click',()=>close('callbackModal')));
  $('#callbackModal')?.addEventListener('click',e=>{if(e.target.id==='callbackModal')close('callbackModal');});
  function maskPhone(input){if(!input)return; input.addEventListener('input',e=>{let d=e.target.value.replace(/\D/g,'');if(d[0]==='8')d='7'+d.slice(1);if(d[0]!=='7')d='7'+d;d=d.slice(0,11);let o='+7';if(d.length>1)o+=' ('+d.slice(1,4);if(d.length>=4)o+=')';if(d.length>4)o+=' '+d.slice(4,7);if(d.length>7)o+='-'+d.slice(7,9);if(d.length>9)o+='-'+d.slice(9,11);e.target.value=o;});}
  maskPhone($('#callbackPhone'));

  for (const form of document.forms) {
    const status=form.querySelector('small[role="status"]');
    if(!status) continue;
    form.addEventListener('submit', event=>{
      event.preventDefault();
      if(form.id==='orderForm' && !$('#deliveryDate').value){
        status.textContent='Выберите дату доставки для проверки заявки.';
        return;
      }
      if(Demo.preview){
        try {
          const id=Demo.addTest(form), order=form.id==='orderForm';
          const a=document.createElement('a');
          a.href='admin/#'+(order?'orders':'calls');a.textContent='Открыть в админке →';
          status.textContent=(order?'Тестовая заявка':'Тестовый звонок')+' №'+id+' · ';
          status.append(a);
          form.querySelector('button[type="submit"]').disabled=true;
        }catch{status.textContent='Не удалось сохранить. Проверьте доступ к хранилищу браузера.'}
        return;
      }
      status.textContent='Форма заполнена. В демоверсии данные не отправляются.';
    });
    form.querySelector('button[type="submit"]').disabled=false;
  }
})();
