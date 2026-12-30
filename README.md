# koa-scraper-check

An **"Are you human?" page for the visitors of your Koa site who look like scrapers and AI crawlers**, and only for them.

Most people never see it. A visitor who does ticks a box once and isn't asked again for 12 hours. **No address is ever blocked**:
everybody gets the check instead, so a real person behind a VPN can go on.

## Set it up

```
npm install koa-scraper-check
```

1. Make two free keys for your site at [Cloudflare Turnstile](https://www.cloudflare.com/products/turnstile/) (or hCaptcha, or reCAPTCHA v2).
   Your site doesn't have to be behind Cloudflare.
2. Put it before your pages:

```js
import Koa from "koa";
import { scraperCheck } from "koa-scraper-check";      // or: const { scraperCheck } = require("koa-scraper-check")

const app = new Koa();
// ... koa-static, sessions, sign-in, koa-helmet
app.use(scraperCheck({
  siteKey: "...",
  secretKey: "...",                          // better: SCRAPER_CHECK_SITE_KEY and SCRAPER_CHECK_SECRET_KEY in the environment
  listsFile: "/var/lib/mysite/addresses.bin",
  autoUpdate: true,                          // download the address lists now, and every week
  exemptPaths: ["/api/", "/webhooks/"],      // what programs are meant to use
  contact: "help@example.com",               // for who can't do the check
}));
app.use((ctx) => { ctx.body = "The page you came for."; });
```

Until there are keys and lists, nobody is asked anything. To see who would be asked first, set `onlyWatch: true`.

**An API isn't a page.** Programs are supposed to use it, so put it in `exemptPaths`, or they get the check.

## Who is asked

Programs that say they are scrapers, addresses of known scrapers, rented servers, VPNs and Tor, browsers that don't send what a real one always
sends, whoever asks for hidden files like `/.env`, and anybody who opens more than 60 different pages in a minute.

**Never asked:** people who are signed in, whoever passed, the real crawlers of Google, Bing, Apple and DuckDuckGo,
uptime monitors, your own server, and anything but opening a page. When something breaks (the store, the lists, the provider), the visitor gets through.

## In Koa

* **Signed in:** with `koa-passport` nothing is needed. Otherwise: `signedIn: (ctx) => Boolean(ctx.session.userId)`. It may be `async`.
* **Files:** put `koa-static` before the check, and they are never asked.
* **Behind a proxy:** `app.proxy = true` is used, if you have set it. Otherwise set `addressHeader: "X-Real-IP"`, the header your own proxy writes the visitor's
  address in.
* **Content-Security-Policy:** the check's box is let in on the check page, and only there. Put `koa-helmet` before the check.
* **robots.txt:** `guard.check.robotsLines().join("\n")`, with `const guard = scraperCheck({ ... })`, asks the AI crawlers to stay out.

## Settings and the rest

[Every setting](https://github.com/JDODER260/scraper-check-js#settings), and what to do with several processes (Redis), is explained at scraper-check, which
holds all the rules. It also has the commands to ask why somebody would be asked, and to see or delete what is kept about them.

* Your server sends nothing about your visitors to anybody. Only who is asked meets the provider, who then sees their address and browser.
  [Words for your privacy policy](https://jdoder260.github.io/django-scraper-check/legal/).
* **Not in this version**, but in [the one for Django](https://github.com/JDODER260/django-scraper-check): learning from your own visits, and admin pages.
* A scraper that runs a real browser on a home connection and reads slowly gets in. This makes copying a whole site slow and dear, not impossible.

## Use at your own risk

This comes as it is, with no warranty. You are responsible for your own site and for keeping to the laws that apply to it. As far as the law allows, the
authors aren't liable for anything that comes from using it. [The whole notice](https://github.com/JDODER260/koa-scraper-check/blob/main/DISCLAIMER.md).

[MIT](https://github.com/JDODER260/koa-scraper-check/blob/main/LICENSE). This project has nothing to do with Cloudflare, hCaptcha, Google or any other company named here.
