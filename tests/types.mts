import Koa from "koa";
import { scraperCheck } from "koa-scraper-check";
const guard = scraperCheck({ siteKey: "a", signedIn: (ctx) => ctx.path === "/" });
new Koa().use(guard);
void guard.check.updateLists();
