"use strict";
/** For Koa: app.use(scraperCheck({ ... })). All rules are in the package scraper-check. */
const { ScraperCheck, visitOf } = require("scraper-check");

const POLICIES = ["content-security-policy", "content-security-policy-report-only"];

/** koa-passport and others put isAuthenticated() on a context. */
const passport = (ctx) => typeof ctx.isAuthenticated === "function" && ctx.isAuthenticated();

exports.scraperCheck = function scraperCheck(options) {
  const check = typeof options?.check === "function" ? options : new ScraperCheck({ signedIn: passport, ...options });
  const middleware = async (ctx, next) => {
    // They left. With nobody there, their address can't be asked for any more.
    if (ctx.req.socket.destroyed) return next();
    const visit = visitOf(ctx.req);
    const answer = await check.check({
      ...visit, target: ctx.originalUrl, prefix: ctx.mountPath, native: ctx, remote: ctx.ip ?? "", https: ctx.secure, // these follow app.proxy
      body: ctx.request.body === undefined ? visit.body : () => ctx.request.body, // a body parser was first
    });
    if (!answer) return next();
    if (answer.asking) {
      for (const name of POLICIES) {
        const policy = ctx.response.get(name);
        if (policy) ctx.set(name, check.csp(String(policy)));
      }
    }
    ctx.status = answer.status;
    ctx.body = answer.body;
    for (const [name, value] of answer.headers) {
      if (name === "Set-Cookie") ctx.append(name, value);
      else ctx.set(name, value);
    }
  };
  return Object.assign(middleware, { check });
};
