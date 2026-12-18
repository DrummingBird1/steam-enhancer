// The page the browser opens after an update (and, with ?welcome, after the first install). Everything on it is in
// the package; nothing is loaded from the network.
// Messages use {0}, {1} (scripts/gen-locales.js), as SE.t does on Steam pages.
const t = (k, ...a) => (chrome.i18n.getMessage(k) || '').replace(/\{(\d)\}/g, (m, i) => (a[i] ?? m));

// What 2.0.0 brings, by heading. Keys come from scripts/gen-locales.js.
const NOTES = {
  new: ['wnNewDesk', 'wnNewTrade', 'wnNewWishlist', 'wnNewLedger', 'wnNewLibrary', 'wnNewHold', 'wnNewCompact', 'wnNewBrowsers'],
  changed: ['wnChangedKeys', 'wnChangedTargets', 'wnChangedPacing', 'wnChangedValue'],
  fixed: ['wnFixedUnknown', 'wnFixedFees', 'wnFixedUndercut']
};

const params = new URLSearchParams(location.search);
const welcome = params.has('welcome');
const v = chrome.runtime.getManifest().version;

for (const [id, keys] of Object.entries(NOTES)) {
  const ul = document.getElementById(id);
  for (const k of keys) {
    const text = t(k);
    if (text) ul.appendChild(Object.assign(document.createElement('li'), { textContent: text }));
  }
}
document.querySelectorAll('[data-i18n]').forEach((el) => { const m = t(el.dataset.i18n); if (m) el.textContent = m; });

document.getElementById('title').textContent = welcome ? t('wnWelcomeTitle') : t('wnTitle', v);
const from = params.get('from');
document.getElementById('subtitle').textContent = welcome ? `v${v} · Clear Deal` : `Clear Deal${from ? ' · ' + t('wnUpdatedFrom', from) : ''}`;
document.title = document.getElementById('title').textContent;
document.getElementById('welcome').hidden = !welcome;
document.getElementById('open-options').addEventListener('click', () => chrome.runtime.openOptionsPage());

const ui = chrome.i18n.getUILanguage?.() || '';
document.documentElement.lang = ui || 'en';
if (/^(he|ar|fa)/.test(ui)) document.documentElement.dir = 'rtl';
if (/^he/.test(ui)) document.getElementById('site-link').href = 'https://solvaris-website.pages.dev/he/projects/steam-enhancer/';
