// Clears a site's cookies when a tab on that site is closed.
//
// tabs.onRemoved only reports the closed tab's ID, so we remember which tabs
// are on a watched site. The map is mirrored to storage.session because the
// service worker is shut down when idle and loses its memory; storage.session
// survives that and is wiped when the browser quits, along with the tab IDs.

// A tab is on a site when its hostname is the site or a subdomain of it.
export const SITES = ['instagram.com', 'x.com'];

// Requests a page fires while it closes (unload beacons and the like) can set
// cookies after the first sweep, so sweep once more shortly afterwards.
const SECOND_SWEEP_MS = 3000;

export function siteForUrl(url) {
  let host;
  try {
    const { protocol, hostname } = new URL(url);
    if (protocol !== 'https:' && protocol !== 'http:') return null;
    host = hostname.replace(/\.$/, '');
  } catch {
    return null;
  }
  return SITES.find((site) => host === site || host.endsWith(`.${site}`)) ?? null;
}

export async function clearSiteCookies(chrome, site) {
  let removed = 0;
  for (const { id: storeId } of await chrome.cookies.getAllCookieStores()) {
    // An empty partitionKey returns partitioned cookies as well as normal ones.
    const cookies = await chrome.cookies.getAll({ domain: site, storeId, partitionKey: {} });
    const results = await Promise.all(
      cookies.map((cookie) =>
        chrome.cookies.remove({
          url: `http${cookie.secure ? 's' : ''}://${cookie.domain.replace(/^\./, '')}${cookie.path}`,
          name: cookie.name,
          storeId,
          ...(cookie.partitionKey && { partitionKey: cookie.partitionKey }),
        }),
      ),
    );
    removed += results.filter(Boolean).length;
  }
  return removed;
}

export function start(chrome, { secondSweepMs = SECOND_SWEEP_MS } = {}) {
  const tabSites = new Map(); // tab ID -> site
  const siteForTab = (tab) => siteForUrl(tab.url) ?? siteForUrl(tab.pendingUrl);

  function setSite(tabId, site) {
    if (!site) return tabSites.delete(tabId);
    if (tabSites.get(tabId) === site) return false;
    tabSites.set(tabId, site);
    return true;
  }

  const save = () => chrome.storage.session.set({ tabSites: Object.fromEntries(tabSites) });

  async function restore() {
    const { tabSites: saved = {} } = await chrome.storage.session.get('tabSites');
    for (const [tabId, site] of Object.entries(saved)) tabSites.set(Number(tabId), site);
    // Catch tabs that were open before the extension was installed or enabled.
    // A saved tab missing from this list may be the one whose closing woke us,
    // so it is kept for onRemoved to handle.
    for (const tab of await chrome.tabs.query({})) setSite(tab.id, siteForTab(tab));
    await save();
  }

  const ready = restore();

  async function sweep(site, label) {
    const removed = await clearSiteCookies(chrome, site);
    console.info(`[sign-off] ${label}: removed ${removed} ${site} cookies`);
  }

  async function trackTab(tab) {
    await ready;
    if (setSite(tab.id, siteForTab(tab))) await save();
  }

  async function tabReplaced(addedTabId, removedTabId) {
    await ready;
    tabSites.delete(removedTabId);
    setSite(addedTabId, siteForTab(await chrome.tabs.get(addedTabId)));
    await save();
  }

  async function tabRemoved(tabId) {
    await ready;
    const site = tabSites.get(tabId);
    if (!site) return;
    tabSites.delete(tabId);
    await save();
    await sweep(site, 'tab closed');
    await new Promise((resolve) => setTimeout(resolve, secondSweepMs));
    // Skip if the site has been opened again since, so we don't wipe the
    // cookies of a page that is in use.
    if (![...tabSites.values()].includes(site)) await sweep(site, 'second sweep');
  }

  const logErrors = (fn) => (...args) => fn(...args).catch((err) => console.error('[sign-off]', err));
  chrome.tabs.onCreated.addListener(logErrors(trackTab));
  chrome.tabs.onUpdated.addListener(logErrors((_tabId, _changeInfo, tab) => trackTab(tab)));
  chrome.tabs.onReplaced.addListener(logErrors(tabReplaced));
  chrome.tabs.onRemoved.addListener(logErrors(tabRemoved));

  return { ready, tabSites, trackTab, tabRemoved, tabReplaced };
}
