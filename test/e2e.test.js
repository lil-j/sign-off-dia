// Loads the extension into a real Chrome and checks which cookies survive
// closing tabs. Every hostname resolves to a local HTTPS stub, so the test
// needs no network and never talks to the real sites.
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createServer } from 'node:https';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer';

const EXTENSION = fileURLToPath(new URL('../extension', import.meta.url));
// The extension sweeps a second time 3s after a close. Tests wait this long
// after closing a watched tab so that sweep can't hit the next test's cookies.
const SETTLE_MS = 4000;

const X = [
  { name: 'auth_token', value: '1', domain: '.x.com', path: '/', secure: true, httpOnly: true },
  { name: 'host_only', value: '1', url: 'https://x.com/' },
  { name: 'api', value: '1', url: 'https://api.x.com/' },
  { name: 'scoped', value: '1', domain: '.x.com', path: '/i/', secure: true },
  { name: 'insecure', value: '1', domain: '.x.com', path: '/', secure: false },
  {
    name: 'partitioned', value: '1', domain: '.x.com', path: '/', secure: true, sameSite: 'None',
    partitionKey: { topLevelSite: 'https://example.com', hasCrossSiteAncestor: true },
  },
];
const INSTAGRAM = [
  { name: 'sessionid', value: '1', domain: '.instagram.com', path: '/', secure: true, httpOnly: true },
  { name: 'csrftoken', value: '1', url: 'https://www.instagram.com/' },
];
const OTHERS = [
  { name: 'auth_token', value: '1', domain: '.twitter.com', path: '/', secure: true },
  { name: 'keep', value: '1', domain: '.savagex.com', path: '/', secure: true },
  { name: 'keep', value: '1', domain: '.example.com', path: '/', secure: true },
];

let tmp, server, browser, cdp;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function waitFor(check, what, timeout = 5000) {
  const deadline = Date.now() + timeout;
  while (!(await check())) {
    if (Date.now() > deadline) assert.fail(`timed out waiting for ${what}`);
    await sleep(100);
  }
}

async function cookies(domainSuffix) {
  const { cookies } = await cdp.send('Storage.getCookies');
  return cookies
    .filter(({ domain }) => {
      const host = domain.replace(/^\./, '');
      return host === domainSuffix || host.endsWith(`.${domainSuffix}`);
    })
    .map(({ name, domain }) => `${domain} ${name}`)
    .sort();
}

async function seed(...groups) {
  await cdp.send('Storage.clearCookies');
  await cdp.send('Storage.setCookies', { cookies: groups.flat() });
}

async function serviceWorker() {
  const target = await browser.waitForTarget(
    (t) => t.type() === 'service_worker' && t.url().endsWith('/background.js'),
  );
  return target.worker();
}

// Resolves once the extension has recorded the tab at `url` as being on `site`.
async function waitUntilTracked(url, site) {
  const worker = await serviceWorker();
  await waitFor(
    () =>
      worker.evaluate(async (url, site) => {
        const [tab] = await chrome.tabs.query({ url });
        const { tabSites = {} } = await chrome.storage.session.get('tabSites');
        return tab !== undefined && tabSites[tab.id] === site;
      }, url, site),
    `tab ${url} to be tracked`,
  );
}

async function open(url) {
  const page = await browser.newPage();
  await page.goto(url);
  return page;
}

async function assertUntouched() {
  assert.equal((await cookies('twitter.com')).length, 1, 'twitter.com cookie kept');
  assert.equal((await cookies('savagex.com')).length, 1, 'savagex.com cookie kept');
  assert.equal((await cookies('example.com')).length, 1, 'example.com cookie kept');
}

before(async () => {
  tmp = mkdtempSync(join(tmpdir(), 'sign-off-e2e-'));
  execFileSync('openssl', [
    'req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '1', '-subj', '/CN=stub',
    '-keyout', join(tmp, 'key.pem'), '-out', join(tmp, 'cert.pem'),
  ], { stdio: 'ignore' });
  server = createServer(
    { key: readFileSync(join(tmp, 'key.pem')), cert: readFileSync(join(tmp, 'cert.pem')) },
    (req, res) => res.writeHead(200, { 'content-type': 'text/html' }).end(`<title>${req.headers.host}</title>`),
  );
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  browser = await puppeteer.launch({
    headless: true,
    pipe: true,
    enableExtensions: true,
    acceptInsecureCerts: true,
    args: ['--no-sandbox', `--host-resolver-rules=MAP * 127.0.0.1:${server.address().port}`],
  });
  cdp = await browser.target().createCDPSession();
});

after(async () => {
  await browser?.close();
  server?.close();
  if (tmp) rmSync(tmp, { recursive: true, force: true });
});

test('clears x.com cookies when a tab that was open before install closes', async () => {
  const page = await open('https://x.com/home');
  await browser.installExtension(EXTENSION);
  await waitUntilTracked('https://x.com/home', 'x.com');
  await seed(X, INSTAGRAM, OTHERS);

  await page.close();
  await waitFor(async () => (await cookies('x.com')).length === 0, 'x.com cookies to be cleared');
  assert.equal((await cookies('instagram.com')).length, 2, 'instagram cookies kept');
  await assertUntouched();
  await sleep(SETTLE_MS);
});

test('leaves cookies alone when an unrelated tab closes', async () => {
  await seed(X, INSTAGRAM, OTHERS);
  const page = await open('https://example.com/');
  await page.close();
  await sleep(1000);
  assert.equal((await cookies('x.com')).length, X.length);
  assert.equal((await cookies('instagram.com')).length, INSTAGRAM.length);
  await assertUntouched();
});

test('clears instagram.com cookies when an instagram tab closes', async () => {
  const page = await open('https://www.instagram.com/');
  await waitUntilTracked('https://www.instagram.com/', 'instagram.com');
  await seed(X, INSTAGRAM, OTHERS);

  await page.close();
  await waitFor(async () => (await cookies('instagram.com')).length === 0, 'instagram cookies to be cleared');
  assert.equal((await cookies('x.com')).length, X.length, 'x.com cookies kept');
  await assertUntouched();
  await sleep(SETTLE_MS);
});

test('keeps cookies when the tab left the site before closing', async () => {
  const page = await open('https://www.instagram.com/');
  await waitUntilTracked('https://www.instagram.com/', 'instagram.com');
  await page.goto('https://example.com/');
  await seed(X, INSTAGRAM, OTHERS);

  await page.close();
  await sleep(1000);
  assert.equal((await cookies('instagram.com')).length, INSTAGRAM.length);
});

test('still clears after the idle service worker was shut down', async () => {
  const page = await open('https://x.com/explore');
  await waitUntilTracked('https://x.com/explore', 'x.com');
  await seed(X, INSTAGRAM, OTHERS);
  await (await serviceWorker()).close();
  await waitFor(
    () => !browser.targets().some((t) => t.type() === 'service_worker' && t.url().endsWith('/background.js')),
    'service worker to stop',
  );

  await page.close();
  await waitFor(async () => (await cookies('x.com')).length === 0, 'x.com cookies to be cleared');
  assert.equal((await cookies('instagram.com')).length, INSTAGRAM.length);
  await sleep(SETTLE_MS);
});

test('clears both sites when a window holding both closes', async () => {
  const page = await browser.newPage({ type: 'window' });
  await page.goto('https://x.com/');
  const worker = await serviceWorker();
  const windowId = await worker.evaluate(async () => {
    const [tab] = await chrome.tabs.query({ url: 'https://x.com/' });
    await chrome.tabs.create({ windowId: tab.windowId, url: 'https://www.instagram.com/' });
    return tab.windowId;
  });
  await waitUntilTracked('https://x.com/', 'x.com');
  await waitUntilTracked('https://www.instagram.com/', 'instagram.com');
  await seed(X, INSTAGRAM, OTHERS);

  await worker.evaluate((id) => chrome.windows.remove(id), windowId);
  await waitFor(
    async () => (await cookies('x.com')).length === 0 && (await cookies('instagram.com')).length === 0,
    'both sites to be cleared',
  );
  await assertUntouched();
  await sleep(SETTLE_MS);
});

test('a second sweep removes cookies set just after the tab closed', async () => {
  const page = await open('https://x.com/');
  await waitUntilTracked('https://x.com/', 'x.com');
  await seed(X, INSTAGRAM, OTHERS);

  await page.close();
  await waitFor(async () => (await cookies('x.com')).length === 0, 'first sweep');
  await cdp.send('Storage.setCookies', { cookies: [X[0]] }); // as if an unload beacon set it
  await waitFor(async () => (await cookies('x.com')).length === 0, 'second sweep');
});

test('skips the second sweep when the site was reopened in the meantime', async () => {
  const first = await open('https://x.com/');
  await waitUntilTracked('https://x.com/', 'x.com');
  await seed(X, INSTAGRAM, OTHERS);

  await first.close();
  await waitFor(async () => (await cookies('x.com')).length === 0, 'first sweep');
  const second = await open('https://x.com/');
  await waitUntilTracked('https://x.com/', 'x.com');
  await cdp.send('Storage.setCookies', { cookies: X });
  await sleep(SETTLE_MS);
  assert.equal((await cookies('x.com')).length, X.length, 'cookies of the reopened tab kept');

  await second.close();
  await waitFor(async () => (await cookies('x.com')).length === 0, 'cleared on closing the reopened tab');
  await sleep(SETTLE_MS);
});
