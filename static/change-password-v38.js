(() => {
 'use strict';
 const texts={
 'zh-TW':['修改密碼','目前密碼','新密碼（至少 8 字元）','確認新密碼','儲存密碼','取消','新密碼不一致，或長度不足 8 字元。','密碼已更新，請重新登入。','目前密碼錯誤','請先登入。'],
 en:['Change password','Current password','New password (8+ characters)','Confirm new password','Save password','Cancel','Passwords must match and contain at least 8 characters.','Password updated. Please sign in again.','Current password is incorrect','Please sign in.'],
 de:['Passwort ändern','Aktuelles Passwort','Neues Passwort (mindestens 8 Zeichen)','Neues Passwort bestätigen','Passwort speichern','Abbrechen','Passwörter müssen übereinstimmen und mindestens 8 Zeichen enthalten.','Passwort geändert. Bitte erneut anmelden.','Aktuelles Passwort ist falsch','Bitte anmelden.'],
 ms:['Tukar kata laluan','Kata laluan semasa','Kata laluan baharu (8+ aksara)','Sahkan kata laluan baharu','Simpan kata laluan','Batal','Kata laluan mesti sama dan sekurang-kurangnya 8 aksara.','Kata laluan dikemas kini. Sila log masuk semula.','Kata laluan semasa salah','Sila log masuk.']};
 const t=i=>(texts[window.LiveCastI18n?.language]||texts.en)[i];
 const panel=document.createElement('section');panel.id='passwordPage';panel.className='panel-card';panel.hidden=true;panel.dataset.i18nIgnore='true';panel.style.cssText='display:none;max-width:480px;width:100%;align-self:center';
 panel.innerHTML='<h2 class="panel-title"></h2><form><label><span></span><input class="input-box" name="password" type="password" autocomplete="current-password" required maxlength="128"></label><label><span></span><input class="input-box" name="new_password" type="password" autocomplete="new-password" required minlength="8" maxlength="128"></label><label><span></span><input class="input-box" name="confirm" type="password" autocomplete="new-password" required minlength="8" maxlength="128"></label><div class="form-row"><button class="btn-action" type="submit"></button><button class="btn-action secondary" type="button"></button></div><p role="status" aria-live="polite"></p></form>';
 panel.querySelectorAll('label').forEach(l=>{l.style.cssText='display:flex;flex-direction:column;gap:8px;margin-bottom:16px';});
 panel.querySelectorAll('input').forEach(i=>i.style.minHeight='44px');
 document.querySelector('main').prepend(panel);
 const pageStyle=document.createElement('style');pageStyle.textContent='body[data-account-page="password"] main > :not(#passwordPage){display:none!important}body[data-account-page="password"] #createRoomFab{display:none!important}body[data-account-page="password"] main{justify-content:flex-start;padding-top:40px}';document.head.append(pageStyle);
 const button=document.createElement('button');button.id='changePasswordEntry';button.type='button';button.className='header-action';button.dataset.i18nIgnore='true';button.hidden=true;
 // Place account management within the lobby, without crowding the mobile navigation.
 const row=document.createElement('div');row.style.cssText='display:flex;justify-content:flex-end';row.append(button);document.querySelector('main').append(row);
 const form=panel.querySelector('form'),status=form.querySelector('p');
 function close(){delete document.body.dataset.accountPage;panel.style.display='none';panel.hidden=true;form.reset();status.textContent='';document.getElementById('userBadge')?.focus();}
 button.onclick=()=>{document.body.dataset.accountPage='password';panel.hidden=false;panel.style.display='flex';panel.scrollIntoView({behavior:'smooth',block:'center'});form.elements.password.focus();};
 form.querySelector('button[type="button"]').onclick=close;
 function render(){button.textContent=t(0);panel.querySelector('h2').textContent=t(0);panel.querySelectorAll('label span').forEach((s,i)=>s.textContent=t(i+1));form.querySelector('[type="submit"]').textContent=t(4);form.querySelector('button[type="button"]').textContent=t(5);}
 function sync(){button.hidden=!currentUser; if(!currentUser&&panel.style.display!=='none'){delete document.body.dataset.accountPage;panel.style.display='none';panel.hidden=true;form.reset();}}
 new MutationObserver(sync).observe(document.getElementById('btnLogout'),{attributes:true,attributeFilter:['style']});sync();render();
 window.addEventListener('livecast:languagechange',render);
 form.onsubmit=async e=>{e.preventDefault();if(!form.reportValidity())return;if(form.elements.new_password.value!==form.elements.confirm.value){status.textContent=t(6);return;}
 const token=currentUser?.token;if(!token){status.textContent=t(9);return;}const submit=form.querySelector('[type="submit"]');submit.disabled=true;
 try{const response=await fetch('/api/user/password',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify({password:form.elements.password.value,new_password:form.elements.new_password.value})});const data=await response.json();if(!response.ok)throw Error(data.detail==='Current password is incorrect'?t(8):typeof data.detail==='string'?data.detail:t(6));localStorage.removeItem('livecast_user');sessionStorage.removeItem('livecast_guest_browse');close();await checkAuth();showAuthMessage(t(7),false,'welcome');window.scrollTo({top:0,behavior:'instant'});}
 catch(err){status.textContent=err.message;}finally{submit.disabled=false;}};
})();
