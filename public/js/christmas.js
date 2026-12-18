/* GMAH Christmas gift pages: choose a gift service → /api/notify returns an invoice
   (Holvi IBAN, reference, EPC QR code, Finnish virtual barcode) shown on screen and sent by email. */
(function(){
  /* falling snow in the hero (skipped when the visitor prefers reduced motion) */
  var snow=document.querySelector('.snow');
  if(snow&&!(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches)){
    var count=window.innerWidth<700?22:42;
    for(var i=0;i<count;i++){var fl=document.createElement('i');fl.textContent=Math.random()<.5?'❄':'•';
      fl.style.left=(Math.random()*100)+'%';fl.style.fontSize=(8+Math.random()*14)+'px';fl.style.opacity=(.35+Math.random()*.6).toFixed(2);
      fl.style.animationDuration=(9+Math.random()*12)+'s';fl.style.animationDelay=(-Math.random()*20)+'s';
      fl.style.setProperty('--dx',(Math.random()*80-40)+'px');snow.appendChild(fl)}
  }
  /* days until Christmas Eve */
  var cd=document.getElementById('countdown');
  if(cd){try{var X0=JSON.parse(document.getElementById('xm-i18n').textContent),now=new Date(),
    eve=new Date(now.getFullYear(),11,24),days=Math.ceil((eve-new Date(now.getFullYear(),now.getMonth(),now.getDate()))/864e5);
    var txt=days>1?X0.count.replace('{n}',days):days===1?X0.count1:(now.getMonth()===11||now.getDate()<=7&&now.getMonth()===0?X0.count0:'');
    if(txt){cd.querySelector('span').textContent=txt;cd.hidden=false}}catch(e){}}

  var f=document.getElementById('order'); if(!f)return;
  var T=JSON.parse(document.getElementById('inv-i18n').textContent);
  var X=JSON.parse(document.getElementById('xm-i18n').textContent);
  var sel=document.getElementById('o-type'), qty=document.getElementById('o-qty'), qtyRow=document.getElementById('o-qty-row');
  var totalEl=document.getElementById('o-total'), note=document.getElementById('o-note'), btn=f.querySelector('button[type="submit"]'), box=document.getElementById('invoice');
  function money(n){return X.lang==='en'?'€'+n.toLocaleString('en-GB'):n.toLocaleString('fi-FI')+' €'}
  function isCompany(k){return k.indexOf('c_')===0}
  var MAXQ=365;
  function n(){var v=parseInt(qty.value,10);return isCompany(sel.value)?1:Math.min(MAXQ,Math.max(1,isNaN(v)?1:v))}
  qty.addEventListener('blur',function(){if(!isCompany(sel.value))qty.value=n()});
  qty.addEventListener('input',function(){var v=parseInt(qty.value,10);if(v>MAXQ)qty.value=MAXQ});
  function sync(){qtyRow.style.visibility=isCompany(sel.value)?'hidden':'visible';totalEl.textContent=money(X.prices[sel.value]*n());
    document.querySelectorAll('.need').forEach(function(c){c.classList.toggle('is-selected',c.dataset.key===sel.value)});if(typeof syncPay==='function')syncPay()}
  sel.addEventListener('change',sync);sel.addEventListener('input',sync);qty.addEventListener('input',sync);
  var payEl=document.getElementById('o-pay');function syncPay(){btn.textContent=payEl.value==='card'?X.submit_card+' · '+totalEl.textContent:X.submit_inv}
  payEl.addEventListener('change',syncPay);sel.addEventListener('change',syncPay);qty.addEventListener('input',syncPay);
  function choose(key,scroll){sel.value=key;sync();if(scroll){f.scrollIntoView({behavior:'smooth',block:'start'});setTimeout(function(){document.getElementById('o-name').focus({preventScroll:true})},450)}}
  document.querySelectorAll('.need').forEach(function(c){c.addEventListener('click',function(){choose(c.dataset.key,true)})});
  var h=location.hash.slice(1), hc=h&&document.getElementById(h);
  if(hc&&hc.dataset&&hc.dataset.key)choose(hc.dataset.key,false);
  sync();syncPay();
  // browsers restore the chosen card after reload/back from the payment page without firing change
  window.addEventListener('pageshow',function(){sync()});window.addEventListener('load',function(){sync()});setTimeout(sync,300);

  function el(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e}
  function row(dl,k,v,cls){dl.appendChild(el('dt',null,k));dl.appendChild(el('dd',cls||null,v))}
  function copyBtn(text){var b=el('button','copy',T.copy);b.type='button';b.onclick=function(){
    (navigator.clipboard?navigator.clipboard.writeText(text):Promise.reject()).then(function(){b.textContent=T.copied;setTimeout(function(){b.textContent=T.copy},1500)}).catch(function(){})};return b}
  function payLine(parent,label,value){var w=el('div');w.appendChild(el('div','small',label));var l=el('div','payline');l.appendChild(el('span','mono',value));l.appendChild(copyBtn(value));w.appendChild(l);parent.appendChild(w)}
  function codes(parent,inv,pay){
    var wrap=el('div','codes');
    try{
      if(inv.method==='bank'){
        var iban=pay.iban.replace(/\s/g,''), d=inv.due.split('.'), ref=(Array(21).join('0')+inv.ref).slice(-20);
        var vb='4'+iban.slice(2)+('000000'+Math.floor(inv.eur)).slice(-6)+'00'+'000'+ref+d[2].slice(2)+d[1]+d[0];
        var epc=['BCD','002','1','SCT',pay.bic,pay.payee,iban,'EUR'+Number(inv.eur).toFixed(2),'','',T.refShort+' '+inv.ref+' '+inv.no,''].join('\n');
        if(window.qrcode){var q=qrcode(0,'M');q.addData(epc);q.make();var qb=el('div','qr');qb.innerHTML=q.createSvgTag(4,0);qb.appendChild(el('p','small',T.qrBank));wrap.appendChild(qb)}
        if(window.JsBarcode&&Number(inv.eur)<1000000){var bb=el('div','bar');bb.appendChild(el('p','small',T.bar));var sv=document.createElementNS('http://www.w3.org/2000/svg','svg');bb.appendChild(sv);
          JsBarcode(sv,vb,{format:'CODE128C',displayValue:false,height:70,width:1.4,margin:0});
          bb.appendChild(el('p','small',T.barHint));var l=el('div','payline');l.appendChild(el('span','mono',vb));l.appendChild(copyBtn(vb));bb.appendChild(l);wrap.appendChild(bb)}
      }else if(window.qrcode){
        var a=inv.method==='btc'?'bitcoin:'+pay.btc:pay.evm;var q2=qrcode(0,'M');q2.addData(a);q2.make();
        var qc=el('div','qr');qc.innerHTML=q2.createSvgTag(4,0);qc.appendChild(el('p','small',T.qrCrypto));wrap.appendChild(qc)}
    }catch(e){}
    if(wrap.childNodes.length)parent.appendChild(wrap);
  }
  function render(inv,pay,mailed,name,email){
    box.innerHTML='';
    box.appendChild(el('h3',null,T.title));
    box.appendChild(el('p','inv-no',T.no+' '+inv.no));
    var dl=el('dl');
    row(dl,T.date,inv.date);row(dl,T.due,inv.due);row(dl,T.to,name+', '+email);row(dl,T.item,inv.item);
    row(dl,T.amount,money(inv.eur),'amount');row(dl,T.payee,pay.payee+' (Y-tunnus '+pay.businessId+')');
    box.appendChild(dl);
    var p=el('div'), summary;
    if(inv.method==='bank'){
      payLine(p,'IBAN',pay.iban);payLine(p,'BIC ('+T.bank+': '+pay.bank+')',pay.bic);payLine(p,T.ref,inv.ref);
      summary=T.share+' '+inv.no+'\n'+inv.item+': '+money(inv.eur)+'\n'+T.payee+': '+pay.payee+'\nIBAN: '+pay.iban+'\nBIC: '+pay.bic+'\n'+T.ref+': '+inv.ref+'\n'+T.due+': '+inv.due;
    }else{
      var a=inv.method==='btc'?pay.btc:pay.evm;
      payLine(p,T.addr,a);p.appendChild(el('p','small',inv.method==='btc'?T.btcNet:T.evmNet));p.appendChild(el('p','small',T.after));
      summary=T.share+' '+inv.no+'\n'+inv.item+': '+money(inv.eur)+'\n'+T.addr+': '+a+'\n'+T.due+': '+inv.due;
    }
    box.appendChild(p);
    codes(box,inv,pay);
    box.appendChild(el('p','small',X.after));
    box.appendChild(el('p','small',T.vat+' '+pay.payee+', '+pay.address+', '+pay.email));
    box.appendChild(el('p','small',mailed?T.mailed:T.notmailed));
    var act=el('div','inv-actions');
    var pr=el('button','primary',T.print);pr.type='button';pr.onclick=function(){window.print()};act.appendChild(pr);
    var wa=el('a',null,T.wa);wa.href='https://wa.me/?text='+encodeURIComponent(summary);wa.target='_blank';wa.rel='noopener';act.appendChild(wa);
    var again=el('button',null,T.again);again.type='button';again.onclick=function(){box.hidden=true;f.hidden=false;f.reset();sync();syncPay();note.textContent=''};act.appendChild(again);
    box.appendChild(act);
    f.hidden=true;box.hidden=false;box.scrollIntoView({behavior:'smooth',block:'start'});
  }
  f.addEventListener('submit',function(e){
    e.preventDefault();
    var v=function(id){return document.getElementById(id).value.trim()};
    var name=v('o-name'), email=v('o-email');
    note.className='form-note err';
    if(!name){note.textContent=T.e_name;return}
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)){note.textContent=T.e_email;return}
    var recEmail=v('o-rec-email');
    if(recEmail&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recEmail)){note.textContent=T.e_email;document.getElementById('o-rec-email').focus();return}
    if(!document.getElementById('o-consent').checked){note.textContent=T.e_consent;return}
    var card=v('o-pay')==='card';
    btn.disabled=true;note.className='form-note';note.textContent=card?X.redirecting:T.sending;
    fetch('/api/notify',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({
      type:sel.value,qty:n(),name:name,email:email,phone:v('o-phone'),recipient:v('o-rec'),recipient_email:recEmail,greeting:v('o-greet'),
      method:v('o-pay'),consent:true,src:(function(){try{return JSON.parse(sessionStorage.getItem('gmah_src')||'null')}catch(e){return null}})(),lang:document.documentElement.lang,website:v('o-website')
    })}).then(function(r){return r.json().catch(function(){return {ok:false}})}).then(function(d){
      if(d&&d.ok&&d.checkout){window.gmahConv&&gmahConv('gift');location.href=d.checkout;return}
      if(d&&d.ok&&d.invoice){window.gmahConv&&gmahConv('gift');note.textContent='';render(d.invoice,d.pay,d.mailed,name,email)}
      else{note.className='form-note err';note.textContent=T.e_gen}
    }).catch(function(){note.className='form-note err';note.textContent=T.e_net})
    .finally(function(){btn.disabled=false});
  });
})();
