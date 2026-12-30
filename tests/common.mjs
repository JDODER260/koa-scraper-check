// What every framework's package must do alike. start(guard, how) starts a site with that check in front of its pages, and
// gives { url, close }. how: { policy } sends that Content-Security-Policy, { parsed } reads forms before the check.
import assert from "node:assert/strict";
import { request as ask } from "node:http";
import { test } from "node:test";

import { ScraperCheck } from "scraper-check";
import { BROWSER, CLOUD, goodForm, HOME, testParts, testSettings } from "scraper-check/testing";

export { BROWSER, CLOUD, HOME, testSettings };
export const HUMAN = "/are-you-human/";
export const make = async (changed) => new ScraperCheck(await testSettings(changed), testParts);

/** Plain node:http: fetch won't send Sec-Fetch-Mode as it is told. */
export function get(site, path, address = HOME, { method = "GET", body, ...headers } = {}) {
  return new Promise((done, failed) => {
    const sent = ask(site.url + path, { method, headers: { ...BROWSER, "X-Real-IP": address, ...headers } }, (res) => {
      let text = "";
      res.setEncoding("utf8").on("data", (piece) => (text += piece)).on("end", () => done({ status: res.statusCode, headers: res.headers, text }));
    });
    sent.on("error", failed).end(body);
  });
}

export const pass = (site, next = "/", path = HUMAN) =>
  get(site, path, CLOUD, { method: "POST", body: goodForm(next, "cloud"), "Content-Type": "application/x-www-form-urlencoded" });

export function common(scraperCheck, start) {
  const running = async (t, changed, how = {}) => {
    const check = await make({ exemptPaths: ["/api/"], ...changed });
    const site = { ...(await start(check, how)), check };
    t.after(() => site.close());
    return site;
  };

  test("asked, passed, and not asked again", async (t) => {
    const site = await running(t);
    assert.deepEqual([(await get(site, "/item/1")).status, (await get(site, "/item/1")).text], [200, "the page"]);
    const asked = await get(site, "/item/1?a=1&b=2", CLOUD);
    assert.equal(asked.status, 403);
    assert.match(asked.text, /name="next" value="\/item\/1\?a=1&amp;b=2"/);
    assert.match(asked.headers["content-type"], /^text\/html; ?charset=utf-8$/i);
    assert.match(asked.headers["cache-control"], /no-store/);
    assert.equal(asked.headers["content-length"], String(Buffer.byteLength(asked.text)));
    const passed = await pass(site, "/item/1?a=caf\u00e9");
    assert.deepEqual([passed.status, passed.headers.location, passed.headers["set-cookie"].length], [303, "/item/1?a=caf%C3%A9", 1]);
    const cookie = passed.headers["set-cookie"][0].split(";")[0];
    assert.equal((await get(site, "/item/2", CLOUD, { cookie })).text, "the page");
    assert.equal((await get(site, "/item/2", CLOUD)).status, 403);
    assert.deepEqual(Object.values(await site.check.watcher.totals(1)), [{ cloud: 2, passed: 1, "ok-cloud": 1 }]);
  });

  test("its own files, HEAD, POST, an API, a page that isn't there", async (t) => {
    const site = await running(t);
    assert.equal((await get(site, `${HUMAN}style.css`, CLOUD)).headers["content-type"], "text/css; charset=utf-8");
    const head = await get(site, "/item/1", CLOUD, { method: "HEAD" });
    assert.deepEqual([head.status, head.text], [403, ""]);
    assert.equal((await get(site, "/item/1", CLOUD, { method: "POST" })).text, "posted");
    assert.equal((await get(site, "/api/thing", CLOUD)).text, "the page");
    assert.deepEqual([(await get(site, "/nothing", CLOUD)).status, (await get(site, "/nothing")).status], [403, 404]);
  });

  test("a form that was read before", async (t) => {
    const site = await running(t, {}, { parsed: true });
    const passed = await pass(site, "/item/1?a=1&b=2");
    assert.deepEqual([passed.status, passed.headers.location], [303, "/item/1?a=1&b=2"]);
  });

  test("a policy lets the box in on the check only", async (t) => {
    const site = await running(t, {}, { policy: "default-src 'self'" });
    const policy = (await get(site, "/item/1", CLOUD)).headers["content-security-policy"] ?? "none";
    assert.ok(policy === "none" || policy.includes("frame-src 'self' https://challenges.cloudflare.com"), policy);
    assert.equal((await get(site, "/item/1")).headers["content-security-policy"], "default-src 'self'");
  });

  test("whatever breaks, the visitor gets the page", async (t) => {
    const site = await running(t, { signedIn: () => { throw new Error("broken"); } });
    assert.equal((await get(site, "/item/1", CLOUD)).text, "the page");
  });

  test("your functions get what the framework gives", async (t) => {
    const site = await running(t, { signedIn: async (about) => (about.path ?? about.req?.path ?? about.url) === "/item/7" });
    assert.deepEqual([(await get(site, "/item/7", CLOUD)).status, (await get(site, "/item/8", CLOUD)).status], [200, 403]);
  });
}
