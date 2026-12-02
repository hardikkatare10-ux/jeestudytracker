const extensionApi = globalThis.browser ?? globalThis.chrome;
const TRACKER_ORIGIN = 'https://jeestudytracker.vercel.app';

extensionApi.commands.onCommand.addListener((command) => {
  if (command !== 'open-study-tracker') return;
  extensionApi.storage.sync.get({ openPage: '/' }).then(({ openPage }) => {
    extensionApi.tabs.create({ url: `${TRACKER_ORIGIN}${openPage}` });
  });
});
