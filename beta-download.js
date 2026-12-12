(() => {
  const button = document.querySelector('#beta-download');
  const status = document.querySelector('#beta-download-status');
  if (!button || !status) return;
  const href = button.dataset.apk;
  const enableDownload = () => {
    const link = document.createElement('a');
    link.className = 'button primary';
    link.href = href;
    link.textContent = button.textContent;
    button.replaceWith(link);
    status.textContent = 'Android APK · Invite required to activate';
  };
  // Cloudflare allows the published site's origin to check APK availability.
  // The local preview can still link directly to the same download.
  if (['localhost', '127.0.0.1'].includes(location.hostname)) {
    enableDownload();
    return;
  }
  fetch(href, { method: 'HEAD', credentials: 'omit', cache: 'no-store', signal: AbortSignal.timeout(5000) })
    .then(response => {
      if (!response.ok) throw new Error('Download unavailable');
      enableDownload();
    })
    .catch(() => { status.textContent = 'The signed beta APK is not available yet.'; });
})();
