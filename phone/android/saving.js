// A WebView downloads nothing by itself. The game hands a file over as a link to a Blob (web/hud/download.js):
// the link is caught here, and the application asks where to put the file.
(() => {
  if (window.savingIsSet) return;
  window.savingIsSet = true;
  const made = new Map();
  const create = URL.createObjectURL.bind(URL);
  const revoke = URL.revokeObjectURL.bind(URL);
  URL.createObjectURL = (blob) => {
    const address = create(blob);
    made.set(address, blob);
    return address;
  };
  URL.revokeObjectURL = (address) => {
    made.delete(address);
    revoke(address);
  };
  window.addEventListener('click', (event) => {
    const link = event.target.closest?.('a[download]');
    const blob = link && made.get(link.href);
    if (!blob) return;
    event.preventDefault();
    const name = link.getAttribute('download');
    const reader = new FileReader();
    reader.onload = () => window.Files.save(name, reader.result.slice(reader.result.indexOf(',') + 1));
    reader.readAsDataURL(blob);
  }, true);
})();
