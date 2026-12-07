# Chrome Web Store listing

Everything entered in the developer dashboard for Sign Off. The graphics in this folder are rendered
from `src/` with `npm run store:render`.

- **Item ID:** `leglpnigmocjkoddgfhocnpoobhgaihh`
- **Store page** (live once the review passes): https://chromewebstore.google.com/detail/leglpnigmocjkoddgfhocnpoobhgaihh
- **Status:** version 1.0.0 submitted for review on 6 December 2026, set to publish automatically.

## Store listing

**Name** (from the manifest): Sign Off

**Summary** (from the manifest, 132 characters at most):

> Signs you out of Instagram and X when you close the tab, by deleting that site's cookies. No tracking, no settings.

**Category:** Privacy & Security

**Language:** English

**Description:**

```text
Sign Off signs you out of Instagram and X the moment you close the tab.

When you close a tab on instagram.com or x.com, Sign Off deletes that site's cookies. The next time you open the site you start signed out, so getting back into the feed takes a deliberate sign-in instead of a reflex, and no signed-in cookies sit in your browser while you are elsewhere.

HOW IT WORKS
• Close a tab on instagram.com or x.com, or on one of their subdomains, and that site's cookies are deleted straight away.
• Each site is handled on its own. Closing an X tab leaves your Instagram session alone, and the other way round.
• Closing a whole window counts as closing each of its tabs.
• About three seconds later it checks once more, to catch cookies set by requests the page sent while it was closing. It skips this if you have already reopened the site.
• If another tab on the same site is still open, that tab is signed out too.

WHAT IT DOESN'T DO
• No settings, no popup, no account. Install it and it works.
• It never touches cookies for any other site.
• It collects nothing and makes no network requests. Everything happens in your browser.

PERMISSIONS
Sign Off asks for access to cookies on instagram.com and x.com, and for temporary session storage to remember which open tabs it is watching. It cannot see your other tabs or your browsing history.

GOOD TO KNOW
• You will need to sign in again each time you come back. That is the point.
• Works in Chrome, Dia and other Chromium browsers.
• Sign Off is an independent project. It is not affiliated with or endorsed by Instagram, Meta or X Corp.
```

**Graphics:**

| Asset | File | Size |
| --- | --- | --- |
| Store icon | `icon-128.png` | 128×128 |
| Screenshot 1 | `screenshot-1-close-the-tab.png` | 1280×800 |
| Screenshot 2 | `screenshot-2-one-site-at-a-time.png` | 1280×800 |
| Screenshot 3 | `screenshot-3-two-sweeps.png` | 1280×800 |
| Screenshot 4 | `screenshot-4-permissions.png` | 1280×800 |
| Small promo tile | `promo-small-440x280.png` | 440×280 |
| Marquee promo tile | `promo-marquee-1400x560.png` | 1400×560 |

## Privacy practices

**Single purpose:**

```text
Sign Off has one purpose: to sign the user out of instagram.com and x.com when they close a tab on that site. It does this by deleting that site's cookies as soon as the tab is closed.
```

**Justification for `cookies`:**

```text
Deleting cookies is the extension's whole function. When the user closes a tab on instagram.com or x.com, the extension calls chrome.cookies.getAll and chrome.cookies.remove to find and delete that site's cookies, which signs the user out. Cookie contents are not stored or transmitted, and cookies for other sites are never read.
```

**Justification for `storage`:**

```text
Only chrome.storage.session is used. tabs.onRemoved reports just the ID of the closed tab, so the extension keeps a small map from tab ID to "instagram.com" or "x.com" for the tabs currently on those sites. The service worker is shut down when idle and loses its memory, so the map is mirrored to session storage. It is held in memory, erased when the browser quits, and never written to disk, synced or transmitted.
```

**Justification for host permissions** (`*://*.instagram.com/*`, `*://*.x.com/*`):

```text
These are the only two sites the extension acts on. The chrome.cookies API requires host permission for a site before its cookies can be listed or removed. The same permission lets the extension see the URL of tabs on these two sites, and no others, so it can tell that a closed tab was on one of them without requesting the broader "tabs" permission.
```

**Remote code:** No, I am not using remote code.

**Data usage:** no data categories selected. The extension collects nothing and makes no network
requests. All three certifications are ticked: no sale or transfer of user data to third parties, no use
or transfer for purposes unrelated to the single purpose, no use or transfer to determine
creditworthiness or for lending.

**Privacy policy:** [`PRIVACY.md`](../PRIVACY.md)

## Distribution

Free, public, all regions.

## Test instructions

Entered under "Additional instructions", which allows 500 characters. Username and password are left empty.

```text
No account or sign-in is needed. Both sites set cookies for signed-out visitors.

1. Open https://x.com and let it load.
2. Open chrome://extensions, turn on Developer mode, and click "service worker" on the Sign Off card to open its console.
3. Close the x.com tab.
4. The console logs "[sign-off] tab closed: removed N x.com cookies", then a second sweep about 3 seconds later.

https://www.instagram.com behaves the same way. Cookies for other sites are left untouched.
```
