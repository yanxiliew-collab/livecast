(() => {
 'use strict';
 const words={
 'zh-TW':['帳號安全／忘記密碼','帳號安全','帳號','目前密碼','新密碼（至少 8 字元）','復原碼','修改密碼','產生／更換復原碼','使用復原碼重設','關閉','復原碼僅顯示一次，請另存保管。更換後舊碼立即失效；已遺失密碼且未保存復原碼的帳號無法在此找回。','密碼已更新，請重新登入。','請先登入，並輸入目前密碼。'],
 en:['Account security / Forgot password','Account security','Username','Current password','New password (8+ characters)','Recovery code','Change password','Generate / replace recovery code','Reset with recovery code','Close','Save your recovery code somewhere safe. It is shown once. Replacing it invalidates the old code. Accounts without a saved recovery code cannot be recovered here.','Password updated. Please sign in again.','Sign in and enter your current password first.'],
 de:['Kontosicherheit / Passwort vergessen','Kontosicherheit','Benutzername','Aktuelles Passwort','Neues Passwort (mindestens 8 Zeichen)','Wiederherstellungscode','Passwort ändern','Code erstellen / ersetzen','Mit Code zurücksetzen','Schließen','Code sicher speichern. Er wird nur einmal angezeigt. Ein neuer Code ersetzt den alten. Ohne gespeicherten Code ist hier keine Wiederherstellung möglich.','Passwort geändert. Bitte erneut anmelden.','Zuerst anmelden und aktuelles Passwort eingeben.'],
 ms:['Keselamatan akaun / Lupa kata laluan','Keselamatan akaun','Nama pengguna','Kata laluan semasa','Kata laluan baharu (8+ aksara)','Kod pemulihan','Tukar kata laluan','Jana / ganti kod pemulihan','Tetapkan semula dengan kod','Tutup','Simpan kod pemulihan dengan selamat. Kod hanya dipaparkan sekali. Kod baharu membatalkan kod lama. Akaun tanpa kod tersimpan tidak boleh dipulihkan di sini.','Kata laluan dikemas kini. Sila log masuk semula.','Log masuk dan masukkan kata laluan semasa dahulu.']};
 const t=i=>(words[window.LiveCastI18n?.language]||words.en)[i];
 const panel=document.createElement('section');panel.className='security-panel';panel.hidden=true;panel.dataset.i18nIgnore='true';
 panel.innerHTML='<h2></h2><p></p><form><label><span></span><input name="username" autocomplete="username" maxlength="24"></label><label><span></span><input name="password" type="password" autocomplete="current-password"></label><label><span></span><input name="new_password" type="password" autocomplete="new-password" minlength="8" maxlength="128"></label><label><span></span><input name="recovery_code" autocomplete="off" maxlength="200"></label><button type="button" data-action="change"></button><button type="button" data-action="generate"></button><button type="button" data-action="reset"></button><button type="button" data-action="close"></button></form><output role="status" aria-live="polite"></output>';
 document.querySelector('main').prepend(panel);
 const entries=[];
 for(const parent of [document.querySelector('.user-nav'),document.getElementById('welcomeAuthForm'),document.getElementById('authMessage')?.parentElement]){
  if(!parent)continue;const b=document.createElement('button');b.type='button';b.className='security-entry';b.dataset.i18nIgnore='true';b.onclick=()=>{panel.hidden=false;panel.scrollIntoView({behavior:'smooth',block:'start'});panel.querySelector('input').focus();};parent.append(b);entries.push(b);
 }
 // Keep the compact mobile header intact; security is available in the forms and via the user badge.
 if(entries[0])entries[0].hidden=true;
 const badge=document.getElementById('userBadge');if(badge){badge.tabIndex=0;badge.setAttribute('role','button');badge.onclick=()=>entries[0]?.click();badge.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();entries[0]?.click();}};}
 const output=panel.querySelector('output');
 function render(){entries.forEach(b=>b.textContent=t(0));panel.querySelector('h2').textContent=t(1);panel.querySelector('p').textContent=t(10);panel.querySelectorAll('label span').forEach((s,i)=>s.textContent=t(i+2));panel.querySelectorAll('button').forEach((b,i)=>b.textContent=t(i+6));if(badge)badge.title=t(1);}
 render();window.addEventListener('livecast:languagechange',render);
 panel.querySelector('form').onsubmit=e=>e.preventDefault();
 panel.addEventListener('click',async e=>{
  const action=e.target.dataset.action;if(!action)return;
  if(action==='close'){panel.hidden=true;output.textContent='';panel.querySelector('form').reset();return;}
  let saved;try{saved=JSON.parse(localStorage.getItem('livecast_user')||'null');}catch(_){}
  const fields=Object.fromEntries(new FormData(panel.querySelector('form')));
  if(action!=='reset'&&(!saved?.token||!fields.password)){output.textContent=t(12);return;}
  if(action!=='generate'&&fields.new_password.length<8){output.textContent=t(4);return;}
  const buttons=[...panel.querySelectorAll('button')];buttons.forEach(b=>b.disabled=true);output.textContent='…';
  try{
   const path=action==='change'?'/api/user/password':action==='generate'?'/api/user/recovery-code':'/api/password/reset';
   const body=action==='generate'?{password:fields.password}:action==='change'?{password:fields.password,new_password:fields.new_password}:{username:fields.username,recovery_code:fields.recovery_code,new_password:fields.new_password};
   const response=await fetch(path,{method:'POST',headers:{'Content-Type':'application/json',...(action!=='reset'?{Authorization:'Bearer '+saved.token}:{})},body:JSON.stringify(body)});
   const data=await response.json();if(!response.ok)throw Error(typeof data.detail==='string'?data.detail:'Please check the form.');
   panel.querySelector('form').reset();
   if(action==='generate'){output.textContent=t(5)+':\n'+data.recovery_code;}
   else{output.textContent=t(11);if(action==='change'||saved?.username?.toLowerCase()===fields.username.trim().toLowerCase()){localStorage.removeItem('livecast_user');await checkAuth();}}
  }catch(err){output.textContent=err.message;}finally{buttons.forEach(b=>b.disabled=false);}
 });
})();
