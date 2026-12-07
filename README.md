# Sign Off

A Chromium extension (built for [Dia](https://www.diabrowser.com/), works in Chrome too) that deletes all
`instagram.com` and `x.com` cookies, including those of their subdomains, as soon as you close a tab on
that site. Closing the tab signs you out.

- A tab counts when the page it shows is on the site or a subdomain (`www.instagram.com`, `api.x.com`).
  A tab that has moved on to another site does not.
- Each site is handled separately: closing an X tab leaves your Instagram cookies alone.
- Closing a whole window counts as closing each of its tabs.
- Cookies on that site are deleted even if another tab on the same site is still open, so that tab is
  signed out too.
- About 3 seconds later it sweeps once more, to catch cookies set by requests the page sent while
  closing. It skips this if a tab on that site is open by then.

It asks only for the `cookies` and `storage` permissions, plus access to the two sites, and not for
access to your other tabs.

## Install

1. Open `dia://extensions` (or `chrome://extensions`) and turn on **Developer mode**.
2. Click **Load unpacked** and choose the `extension/` folder.

There is no build step; the extension is plain JavaScript.

To change the sites, edit `SITES` in `extension/sign-off.js` and `host_permissions` in
`extension/manifest.json`, then reload the extension.

## Test

```sh
npm install
npm test           # URL matching
npm run test:e2e   # loads the extension into headless Chrome and closes real tabs
```

The end-to-end test points every hostname at a local HTTPS stub, so it never contacts Instagram or X.
It needs `openssl` on your `PATH`.

## Chrome Web Store

`store/` holds the listing: the copy and privacy answers in [`store/listing.md`](store/listing.md), and
the screenshots and promo tiles. The privacy policy is [`PRIVACY.md`](PRIVACY.md).

```sh
npm run store:render                          # redraw the icons and store graphics from store/src/
(cd extension && zip -r ../sign-off.zip .)    # the package to upload
```
