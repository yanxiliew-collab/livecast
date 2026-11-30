/* Account-bound appearance preferences; guest preferences remain browser-local. */
(() => {
  'use strict';
  const names = { aurora: '極光夜 Aurora', twilight: '暮光紫 Twilight', horizon: '晨曦藍 Horizon' };
  const root = document.documentElement;
  const valid = value => Object.hasOwn(names, value);
  const read = key => { try { return localStorage.getItem(key); } catch (_) { return null; } };
  const write = (key, value) => { try { if (read(key) !== value) localStorage.setItem(key, value); } catch (_) {} };
  const readUser = () => { try { const value = JSON.parse(read('livecast_user')); return value?.token ? value : null; } catch (_) { return null; } };
  const legacy = value => ({ black: 'aurora', white: 'aurora', gray: 'aurora', ocean: 'horizon' }[value] || value);
  const guestTheme = () => { const value = legacy(read('livecast_guest_theme') || read('livecast_theme')); return valid(value) ? value : 'aurora'; };
  let account = readUser();
  let selected = account ? (valid(account.theme) ? account.theme : 'aurora') : guestTheme();
  let epoch = 0, editVersion = 0, pending = 0, queue = Promise.resolve(), failed = false;
  let failedOperation = 'load';
  let message = account ? '正在載入帳號主題…' : '訪客主題儲存在此瀏覽器。';
  root.dataset.theme = selected;
  function setMessage(text, error = false) {
    message = text; failed = error;
    const status = document.getElementById('themeSyncStatus');
    if (status) { status.textContent = text; status.classList.toggle('error', error); }
    const retry = document.getElementById('themeSyncRetry');
    if (retry) retry.hidden = !error;
  }
  function apply(name) {
    if (!valid(name)) return;
    selected = name; root.dataset.theme = name;
    document.querySelectorAll('[data-theme-choice]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.themeChoice === selected)));
    window.dispatchEvent(new CustomEvent('livecast:themechange', { detail: { theme: name } }));
  }
  function cacheConfirmed(user, theme) {
    const stored = readUser();
    if (stored?.token === user.token) write('livecast_user', JSON.stringify({ ...stored, theme }));
    if (account?.token === user.token) account = { ...account, theme };
  }
  async function refreshAccount() {
    if (!account || pending || (failed && failedOperation === 'save')) return;
    const user = { ...account }, stamp = epoch, version = editVersion;
    try {
      const response = await fetch('/api/me', { headers: { Authorization: `Bearer ${user.token}` }, cache: 'no-store', signal: AbortSignal.timeout(10000) });
      if (!response.ok) throw Object.assign(new Error('theme-load'), { status: response.status });
      const data = await response.json();
      if (stamp !== epoch || account?.token !== user.token || version !== editVersion || pending) return;
      if (!valid(data.theme)) throw new Error('invalid-theme');
      apply(data.theme); cacheConfirmed(user, data.theme); setMessage('主題已與帳號同步。');
    } catch (error) {
      if (stamp !== epoch || version !== editVersion) return;
      failedOperation = 'load';
      setMessage(error.status === 401 ? '登入已過期，請重新登入' : '無法載入帳號主題，請稍後重試。', error.status !== 401);
    }
  }
  async function setUser(user) {
    if (account && user?.token === account.token && (editVersion > 0 || pending)) return;
    epoch++; editVersion++;
    account = user?.token ? { ...user } : null;
    if (!account) { apply(guestTheme()); setMessage('訪客主題儲存在此瀏覽器。'); return; }
    if (valid(account.theme)) {
      apply(account.theme); cacheConfirmed(account, account.theme); setMessage('主題已與帳號同步。');
    } else {
      apply('aurora'); setMessage('正在載入帳號主題…'); await refreshAccount();
    }
  }
  function saveAccountTheme(name) {
    const user = { ...account }, stamp = epoch, version = editVersion;
    pending++; setMessage('正在儲存主題…');
    const task = queue.catch(() => {}).then(async () => {
      if (epoch !== stamp || account?.token !== user.token) return;
      try {
        const response = await fetch('/api/user/theme', {
          method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${user.token}` },
          body: JSON.stringify({ theme: name }), signal: AbortSignal.timeout(10000)
        });
        if (!response.ok) throw Object.assign(new Error('theme-save'), { status: response.status });
        const data = await response.json();
        if (epoch !== stamp || account?.token !== user.token || version !== editVersion) return;
        if (data.theme !== name) throw new Error('invalid-theme');
        cacheConfirmed(user, name); setMessage('主題已與帳號同步。');
      } catch (error) {
        if (epoch !== stamp || version !== editVersion) return;
        failedOperation = 'save';
        setMessage(error.status === 401 ? '登入已過期，請重新登入' : '主題儲存失敗，請稍後重試。', error.status !== 401);
      }
    }).finally(() => { pending--; });
    queue = task;
    return task;
  }
  function setTheme(name) {
    if (!valid(name)) return Promise.resolve();
    editVersion++; apply(name);
    if (account) return saveAccountTheme(name);
    write('livecast_guest_theme', name); write('livecast_theme', name);
    setMessage('訪客主題儲存在此瀏覽器。'); return Promise.resolve();
  }
  window.LiveCastTheme = { get current() { return selected; }, setTheme, setUser, refreshAccount };
  window.addEventListener('storage', event => {
    if (event.key === 'livecast_user') {
      const user = readUser();
      if (user?.token !== account?.token) { setUser(user); }
      else if (user && valid(user.theme) && !pending) { account = user; apply(user.theme); setMessage('主題已與帳號同步。'); }
    } else if (!account && ['livecast_guest_theme', 'livecast_theme'].includes(event.key)) apply(guestTheme());
  });
  window.addEventListener('focus', () => { if (account) refreshAccount(); });
  function setup() {
    const nav = document.querySelector('.user-nav');
    if (!nav) { refreshAccount(); return; }
    const opener = document.createElement('button'); opener.type = 'button'; opener.className = 'appearance-open appearance-nav';
    opener.textContent = '◐'; opener.setAttribute('aria-label', '主題設定'); opener.title = '主題設定'; opener.setAttribute('aria-haspopup', 'dialog');
    const dialog = document.createElement('dialog'); dialog.id = 'appearanceDialog'; dialog.className = 'appearance-dialog';
    dialog.setAttribute('aria-labelledby', 'appearanceTitle');
    dialog.innerHTML = `<div class="appearance-heading"><div><p class="appearance-eyebrow">LIVECAST</p><h2 id="appearanceTitle">主題設定</h2><p>三種夜色，選擇你的直播氛圍。</p></div><button type="button" class="appearance-close" aria-label="關閉外觀設定">×</button></div>
      <div class="appearance-options" role="group" aria-label="選擇顏色主題"></div>
      <p id="themeSyncStatus" class="appearance-note" role="status" aria-live="polite"></p>
      <button id="themeSyncRetry" type="button" hidden>重試同步</button>
      <button type="button" class="appearance-done">完成</button>`;
    const options = dialog.querySelector('.appearance-options');
    for (const [key, label] of Object.entries(names)) {
      const button = document.createElement('button'); button.type = 'button'; button.className = 'appearance-choice'; button.dataset.themeChoice = key;
      button.setAttribute('aria-pressed', String(key === selected));
      const swatch = document.createElement('span'); swatch.className = 'appearance-swatch'; swatch.dataset.palette = key; swatch.setAttribute('aria-hidden', 'true');
      const name = document.createElement('span'); name.textContent = label;
      const check = document.createElement('span'); check.className = 'appearance-check'; check.textContent = '✓'; check.setAttribute('aria-hidden', 'true');
      button.append(swatch, name, check); button.onclick = () => setTheme(key); options.appendChild(button);
    }
    opener.onclick = () => { if (!dialog.open) dialog.showModal(); };
    dialog.querySelector('.appearance-close').onclick = dialog.querySelector('.appearance-done').onclick = () => dialog.close();
    dialog.querySelector('#themeSyncRetry').onclick = () => { if (account) { if (failedOperation === 'load') refreshAccount(); else setTheme(selected); } };
    nav.prepend(opener); document.body.appendChild(dialog); setMessage(message, failed);
    refreshAccount();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', setup, { once: true }); else setup();
})();
