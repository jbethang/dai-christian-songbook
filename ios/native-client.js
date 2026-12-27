/* iOS bundled Songbook; the native bridge is available only to the local main frame. */
(() => {
  'use strict';
  const channel = window.webkit?.messageHandlers?.daiSongbook;
  const notice = message => typeof toast === 'function' ? toast(message) : alert(message);
  const status = document.getElementById('pwaStatus');
  if (status) {
    status.dataset.state = 'ready';
    status.textContent = '● Offline built in / အင်တာနက်မလိုဘဲ သုံးနိုင်သည်';
  }
  for (const id of ['pwaInstall', 'pwaUpdate', 'apkDownload', 'apkGuideDownload']) {
    const element = document.getElementById(id);
    if (element) { element.hidden = true; element.style.display = 'none'; }
  }
  const fullscreen = document.getElementById('projectionFullscreen');
  if (fullscreen && typeof document.documentElement.requestFullscreen !== 'function') {
    fullscreen.hidden = true;
    fullscreen.style.display = 'none';
  }
  if (!channel) { notice('Native file tools unavailable.'); return; }
  window.DaiNative = {
    postMessage: message => channel.postMessage(message),
    onmessage: event => {
      try {
        const result = JSON.parse(event.data);
        if (result.type === 'cancelled') return;
        if (result.type === 'error') { notice(String(result.data).slice(0, 200)); return; }
        if (result.type === 'exported') { notice('Backup saved. Keep it somewhere safe.'); return; }
        if (result.type === 'downloaded') { notice('Song file saved.'); return; }
        if (result.type === 'copied') { notice('Copied. Paste in your email app.'); return; }
        if (result.type !== 'import' || typeof result.data !== 'string') return;
        const transfer = new DataTransfer();
        transfer.items.add(new File([result.data], 'songbook-backup.json', {type:'application/json'}));
        const input = document.getElementById('fileImport');
        input.files = transfer.files;
        input.dispatchEvent(new Event('change', {bubbles:true}));
      } catch { notice('Backup could not be imported.'); }
    }
  };
  document.getElementById('import').onclick = () => {
    try { window.DaiNative.postMessage(JSON.stringify({action:'import'})); }
    catch { notice('Could not open the Files picker.'); }
  };
})();
