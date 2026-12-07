import { test } from 'node:test';
import assert from 'node:assert/strict';
import { siteForUrl } from '../extension/sign-off.js';

test('siteForUrl matches the watched sites and their subdomains only', () => {
  const cases = {
    'https://x.com/home': 'x.com',
    'https://X.COM/': 'x.com',
    'https://x.com./': 'x.com',
    'https://api.x.com/1.1/foo': 'x.com',
    'http://x.com/': 'x.com',
    'https://instagram.com/': 'instagram.com',
    'https://www.instagram.com/p/abc/': 'instagram.com',
    'https://fox.com/': null,
    'https://savagex.com/': null,
    'https://x.com.evil.example/': null,
    'https://notinstagram.com/': null,
    'https://www.google.com/search?q=x.com': null,
    'https://twitter.com/': null,
    'chrome://newtab/': null,
    'file:///Users/me/x.com': null,
    '': null,
    [undefined]: null,
  };
  for (const [url, site] of Object.entries(cases)) {
    assert.equal(siteForUrl(url === 'undefined' ? undefined : url), site, url);
  }
});
