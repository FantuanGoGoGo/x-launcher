(() => {
  const button = document.querySelector('#beta-download');
  const status = document.querySelector('#beta-download-status');
  if (!button || !status) return;
  const href = button.dataset.apk;
  fetch(href, { method: 'HEAD', credentials: 'omit', cache: 'no-store', signal: AbortSignal.timeout(5000) })
    .then(response => {
      if (!response.ok) throw new Error('Download unavailable');
      const link = document.createElement('a');
      link.className = 'button primary';
      link.href = href;
      link.textContent = button.textContent;
      button.replaceWith(link);
      status.textContent = 'Android APK · Invite required to activate';
    })
    .catch(() => { status.textContent = 'The signed beta APK is not available yet.'; });
})();
