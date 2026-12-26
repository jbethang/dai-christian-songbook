/* Runs only in the signed Android asset bundle. No network or service worker. */
(() => {
  'use strict';
  const status = document.getElementById('pwaStatus');
  if (status) {
    status.dataset.state = 'ready';
    status.textContent = '● Offline built in / အင်တာနက်မလိုဘဲ သုံးနိုင်သည်';
  }
  const hide = id => {const el=document.getElementById(id); if (el) el.hidden=true;};
  hide('pwaInstall'); hide('pwaUpdate'); hide('apkDownload'); hide('apkGuideDownload');
  const notice = message => {
    if (typeof toast === 'function') toast(message);
    else alert(message);
  };
  const channel = window.DaiNative;
  if (!channel || typeof channel.postMessage !== 'function') {
    for (const id of ['import','export']) {
      const el=document.getElementById(id);
      if (el) el.onclick = () => notice('Update Android System WebView to use backup import/export.');
    }
    return;
  }
  channel.onmessage = async event => {
    try {
      const response = JSON.parse(event.data);
      if (response.type === 'cancelled') return;
      if (response.type === 'error') {notice(String(response.data).slice(0,200)); return;}
      if (response.type === 'downloaded') {notice('Song file saved.'); return;}
      if (response.type === 'exported') {notice('Backup saved. Keep it somewhere safe.'); return;}
      if (response.type !== 'import' || typeof response.data !== 'string') return;
      // Use the same existing validated browser import handler.
      const transfer = new DataTransfer();
      transfer.items.add(new File([response.data], 'songbook-backup.json', {type:'application/json'}));
      const input = document.getElementById('fileImport');
      input.files = transfer.files;
      input.dispatchEvent(new Event('change', {bubbles:true}));
    } catch { notice('Backup could not be imported. Try updating Android System WebView.'); }
  };
  document.getElementById('import').onclick = () => {
    try { channel.postMessage(JSON.stringify({action:'import'})); }
    catch {notice('Could not open the system file picker.');}
  };
})();
