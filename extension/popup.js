const extensionApi = globalThis.browser ?? globalThis.chrome;
const pages = new Set(['/', '/sessions', '/tasks', '/analytics', '/settings']);
const pageSelect = document.getElementById('open-page');
const status = document.getElementById('status');
const TRACKER_ORIGIN = 'https://jeestudytracker.vercel.app';

extensionApi.storage.sync.get({ openPage: '/' }).then(({ openPage }) => {
  pageSelect.value = pages.has(openPage) ? openPage : '/';
});

pageSelect.addEventListener('change', () => {
  extensionApi.storage.sync.set({ openPage: pageSelect.value });
  status.textContent = 'Opening preference saved.';
});

document.getElementById('open-tracker').addEventListener('click', () => {
  const path = pages.has(pageSelect.value) ? pageSelect.value : '/';
  extensionApi.tabs.create({ url: `${TRACKER_ORIGIN}${path}` });
  window.close();
});
