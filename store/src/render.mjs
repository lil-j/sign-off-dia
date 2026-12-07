// Renders the extension icons and Chrome Web Store graphics from the sources
// in this folder:  node store/src/render.mjs
import { mkdirSync, readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import puppeteer from 'puppeteer';

const here = (path) => fileURLToPath(new URL(path, import.meta.url));

// [source, output, width, height]
const PAGES = [
  ['screenshot-1.html', '../screenshot-1-close-the-tab.png', 1280, 800],
  ['screenshot-2.html', '../screenshot-2-one-site-at-a-time.png', 1280, 800],
  ['screenshot-3.html', '../screenshot-3-two-sweeps.png', 1280, 800],
  ['screenshot-4.html', '../screenshot-4-permissions.png', 1280, 800],
  ['promo-small.html', '../promo-small-440x280.png', 440, 280],
  ['promo-marquee.html', '../promo-marquee-1400x560.png', 1400, 560],
];

// [source, output, canvas size, artwork size]. The store asks for 96px of
// artwork inside a 128px canvas; the smaller sizes fill theirs.
const ICONS = [
  ['icon.svg', '../../extension/icons/icon128.png', 128, 96],
  ['icon.svg', '../../extension/icons/icon48.png', 48, 48],
  ['icon-small.svg', '../../extension/icons/icon32.png', 32, 32],
  ['icon-small.svg', '../../extension/icons/icon16.png', 16, 16],
  ['icon.svg', '../icon-128.png', 128, 96],
];

mkdirSync(here('../../extension/icons'), { recursive: true });
const browser = await puppeteer.launch({ args: ['--no-sandbox'] });
const page = await browser.newPage();

for (const [source, output, width, height] of PAGES) {
  await page.setViewport({ width, height, deviceScaleFactor: 1 });
  await page.goto(pathToFileURL(here(source)).href);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: here(output), type: 'png' });
  console.log(output);
}

for (const [source, output, size, art] of ICONS) {
  const svg = readFileSync(here(source), 'utf8').replace('<svg ', `<svg width="${art}" height="${art}" `);
  await page.setViewport({ width: size, height: size, deviceScaleFactor: 1 });
  await page.setContent(
    `<body style="margin:0;width:${size}px;height:${size}px;display:grid;place-items:center">${svg}</body>`,
  );
  await page.screenshot({ path: here(output), type: 'png', omitBackground: true });
  console.log(output);
}

await browser.close();
