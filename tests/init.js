window.__errs = [];
window.addEventListener('error', (e) => {
  window.__errs.push(String(e.message) + ' @ ' + String(e.filename || '') + ':' + String(e.lineno || ''));
});
window.addEventListener('unhandledrejection', (e) => {
  window.__errs.push('unhandled rejection: ' + String(e.reason));
});
