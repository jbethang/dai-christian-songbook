/* Local-first install and offline status. No network transmission of user data. */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const status = $('pwaStatus'), install = $('pwaInstall'), refresh = $('pwaUpdate');
  let deferred = null, registration = null, waiting = null;
  let ready = false, failed = false, refreshing = false;
  const installed = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  function show() {
    const offline = !navigator.onLine;
    status.dataset.state = ready ? 'ready' : offline || failed ? 'unavailable' : 'pending';
    status.textContent = ready
      ? (offline ? '● Offline · Ready / အင်တာနက်မလိုဘဲ သုံးနိုင်သည်' : '● Offline saved / Offline အသင့်')
      : offline ? '○ Offline data not saved / Offline အချက်အလက် မသိမ်းရသေးပါ' : failed ? '○ Offline unavailable / Offline မရသေးပါ' : '◌ Preparing offline / Offline ပြင်ဆင်နေသည်';
    install.hidden = installed();
    refresh.hidden = !waiting;
  }
  function checkCache(worker) {
    if (!worker) return;
    const channel = new MessageChannel();
    const timer = setTimeout(() => { channel.port1.close(); ready = false; failed = true; show(); }, 3000);
    channel.port1.onmessage = e => {
      clearTimeout(timer); channel.port1.close();
      ready = e.data?.ready === true; failed = !ready; show();
    };
    try { worker.postMessage({type:'CHECK_DAI_CACHE'}, [channel.port2]); }
    catch { clearTimeout(timer); ready = false; failed = true; show(); }
  }
  function showWaiting(worker) {
    waiting = worker;
    show();
  }
  install.addEventListener('click', async () => {
    if (deferred) {
      const prompt = deferred; deferred = null;
      try { await prompt.prompt(); await prompt.userChoice; } catch { /* manual instructions fallback remains available */ }
      show();
      return;
    }
    $('pwaInstructions').showModal();
  });
  $('pwaClose').addEventListener('click', () => $('pwaInstructions').close());
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferred = e; show(); });
  window.addEventListener('appinstalled', () => { deferred = null; show(); });
  window.addEventListener('online', () => { show(); checkCache(navigator.serviceWorker?.controller); registration?.update().catch(() => {}); });
  window.addEventListener('offline', show);
  refresh.addEventListener('click', () => {
    if (!waiting || !confirm('Update the app now? Save any open edits first. / App ကို အခုအဆင့်မြှင့်မလား။ မသိမ်းရသေးသော အချက်များ အရင်သိမ်းပါ။')) return;
    refreshing = true;
    refresh.disabled = true;
    waiting.postMessage({type:'ACTIVATE_DAI_UPDATE'});
  });
  if ('serviceWorker' in navigator && window.isSecureContext) {
    checkCache(navigator.serviceWorker.controller);
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (refreshing) location.reload();
      else checkCache(navigator.serviceWorker.controller);
    });
    navigator.serviceWorker.register('./sw.js', {scope:'./', updateViaCache:'none'}).then(reg => {
      registration = reg;
      if (reg.waiting) showWaiting(reg.waiting);
      reg.addEventListener('updatefound', () => {
        const worker = reg.installing;
        if (!worker) return;
        worker.addEventListener('statechange', () => {
          if (worker.state === 'installed' && navigator.serviceWorker.controller) showWaiting(reg.waiting || worker);
          if (worker.state === 'activated') checkCache(worker);
          if (worker.state === 'redundant' && !ready) { failed = true; show(); }
        });
      });
      navigator.serviceWorker.ready.then(active => checkCache(active.active));
    }).catch(() => { failed = true; show(); });
  } else { failed = true; }
  show();
})();
