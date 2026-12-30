import assert from "node:assert/strict";
import { describe, test } from "node:test";

import Koa3 from "koa";
import helmet from "koa-helmet";
import mount from "koa-mount";
import Koa2 from "koa2";

import { scraperCheck } from "koa-scraper-check";
import { CLOUD, common, get, HOME, testSettings } from "./common.mjs";

const listen = (app) => new Promise((done) => {
  const server = app.listen(0, "127.0.0.1", () => done({ url: `http://127.0.0.1:${server.address().port}`, close: () => server.close() }));
});
const pages = (ctx) => {
  if (/^\/(item\/\d+|api\/thing)$/.test(ctx.path)) ctx.body = ctx.method === "POST" ? "posted" : "the page";
};

for (const [name, Koa] of [["Koa 3", Koa3], ["Koa 2", Koa2]]) {
  describe(name, () => {
    common(scraperCheck, (check, { policy, parsed }) => {
      const app = new Koa();
      if (policy) app.use(helmet({ contentSecurityPolicy: { useDefaults: false, directives: { defaultSrc: ["'self'"] } } }));
      if (parsed) app.use(async (ctx, next) => {
        let text = "";
        for await (const piece of ctx.req) text += piece;
        ctx.request.body = Object.fromEntries(new URLSearchParams(text)); // as koa-bodyparser does
        await next();
      });
      return listen(app.use(scraperCheck(check)).use(pages));
    });

    test("koa-passport, a proxy, and a path of its own", async (t) => {
      const app = new Koa();
      app.proxy = true;
      app.use((ctx, next) => {
        if (ctx.get("authorization")) ctx.isAuthenticated = () => true;
        return next();
      });
      app.use(mount("/shop", new Koa().use(scraperCheck(await testSettings({ addressHeader: "" }))).use(pages)));
      const site = await listen(app);
      t.after(() => site.close());
      const from = (address, more) => get(site, "/shop/item/1", HOME, { "X-Forwarded-For": address, "X-Real-IP": "", ...more });
      assert.deepEqual([(await from(HOME)).status, (await from(CLOUD)).status, (await from(CLOUD, { authorization: "me" })).status], [200, 403, 200]);
      assert.match((await from(CLOUD)).text, /action="\/shop\/are-you-human\/"[^]*value="\/shop\/item\/1"/);
    });
  });
}

test("a mistake in the settings", () => assert.throws(() => scraperCheck({ exemptPath: [] }), /exemptPath/));
