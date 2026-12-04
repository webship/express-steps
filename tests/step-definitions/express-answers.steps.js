'use strict';

// Express's own answers: the page of a status (its 404, its error handler, the body parsers' and res.format's
// refusals: a page titled "Error" whose <pre> is the status's text), no stack trace shown, and redirects. The answer
// read is the one of the request this pack sent last in the scenario, or else the page loaded last.

const { When, Then } = require('@cucumber/cucumber');
const h = require('./express-support');

/** The answer to read: the request this pack sent last, or the page loaded last (its status and its page). */
async function answer(world) {
  const sent = h.lastAnswer(world);
  if (sent) return { status: sent.status, text: h.preText(sent.text), raw: sent.text, where: `${sent.method} ${new URL(sent.url).pathname}`, headers: sent.headers };
  const page = world.page;
  const loaded = world.expressPage;
  if (!loaded) {
    throw h.failure(page, 'There is no answer of the HTTP app to read: no page was loaded and no request sent in this scenario.', {
      hint: 'Open a page first (When I go to "/…"), or send a request with this pack\'s steps.',
    });
  }
  const html = await page.content();
  return { status: loaded.status, text: h.preText(html), raw: await page.locator('body').innerText(), where: `GET ${new URL(loaded.url).pathname}`, headers: loaded.headers || {} };
}

/**
 * The HTTP app answered with a status and its own page for it: the status, and the text of Express's page (its <pre>),
 * as a whole.
 *
 * Example #1: Then the HTTP app should answer 404 "Cannot GET /webship-no-such-page"
 * Example #2: Then the HTTP app should answer 500 "Internal Server Error"
 * Example #3: And the HTTP app should answer 400 "Bad Request"
 * Example #4: Then the HTTP app should answer 413 "Payload Too Large"
 * Example #5: And the HTTP app should answer 406 "Not Acceptable"
 *
 */
Then(/^the HTTP app should answer (\d{3}) "([^"]*)"$/, async function (status, text) {
  const got = await answer(this);
  if (got.status !== Number(status) || got.text !== text) {
    throw h.failure(this.page, `Expected the HTTP app to answer ${status} "${text}", but it answered ${got.status} "${got.text.slice(0, 120)}" (${got.where}).`, {
      hint: 'Express\'s own page of a status is titled "Error", its text in a <pre>: its 404 says "Cannot <METHOD> <path>", the others the status\'s name.',
    });
  }
});

/**
 * The answer shows no stack trace: no "at <function> (<file>:<line>)" line and no "Error: " heading, as Express's error
 * handler shows them when NODE_ENV is not production.
 *
 * Example #1: Then the HTTP app should show no stack trace
 * Example #2: And the HTTP app should show no stack trace
 * Example #3: Then the HTTP app should show no stack trace
 * Example #4: And the HTTP app should show no stack trace
 * Example #5: * the HTTP app should show no stack trace
 *
 */
Then(/^the HTTP app should show no stack trace$/, async function () {
  const got = await answer(this);
  const line = String(got.raw).split(/\n|<br\s*\/?>/i).find((l) => /^\s*at\s.+[(/][^)]*:\d+:\d+\)?\s*$/.test(l.replace(/&nbsp;/g, ' ')) || /^\s*\w*Error: /.test(l));
  if (line) {
    throw h.failure(this.page, `The HTTP app shows a stack trace (${got.where}): "${line.trim().slice(0, 120)}".`, {
      hint: 'Express\'s error handler shows the stack unless NODE_ENV=production: run the app in production mode, or give it an error handler of its own.',
    });
  }
});

/**
 * A path answers with a redirect to another (the redirect not followed): a 3xx and its Location.
 *
 * Example #1: Then the HTTP app should redirect "/account" to "/login"
 * Example #2: And the HTTP app should redirect "/account" to "/login"
 * Example #3: Then the HTTP app should redirect "/old-page" to "/new-page"
 * Example #4: And the HTTP app should redirect "/admin" to "/login"
 * Example #5: * the HTTP app should redirect "/account" to "/login"
 *
 */
Then(/^the HTTP app should redirect "([^"]+)" to "([^"]+)"$/, async function (from, to) {
  const got = await h.request(this, 'GET', from);
  const location = got.headers.location || '';
  const target = location ? new URL(location, h.absolute(this, from)) : null;
  const want = new URL(h.absolute(this, to));
  if (got.status < 300 || got.status > 399 || !target || target.pathname + target.search !== want.pathname + want.search) {
    throw h.failure(this.page, `Expected the HTTP app to redirect ${from} to ${to}, but it answered ${got.status}${location ? ` to ${location}` : ''}.`, {
      hint: 'A redirect is res.redirect(): a 302 (or 301, 303, 307, 308) and its Location.',
    });
  }
});

/**
 * Send the app a JSON body as written (malformed on purpose, to see the body parser's refusal), with
 * Content-Type: application/json; its answer is read by the next steps.
 *
 * Example #1: When I send the HTTP app the JSON "{bad" at "/api/echo"
 * Example #2: When I send the HTTP app the JSON "{\"a\": 1}" at "/api/echo"
 * Example #3: And we send the HTTP app the JSON "[1, 2" at "/api/echo"
 * Example #4: When I send the HTTP app the JSON "{}" at "/api/items"
 * Example #5: Given I send the HTTP app the JSON "{bad" at "/api/echo"
 *
 */
When(/^(?:I|we) send the HTTP app the JSON "((?:[^"\\]|\\.)*)" at "([^"]+)"$/, async function (raw, where) {
  await h.request(this, 'POST', where, { headers: { 'Content-Type': 'application/json' }, data: raw.replace(/\\"/g, '"') });
});

/**
 * Send the app a JSON body of a size (a string property padded to it), to see a body limit.
 *
 * Example #1: When I send the HTTP app a JSON body of 2000 bytes at "/api/echo"
 * Example #2: When I send the HTTP app a JSON body of 500 bytes at "/api/echo"
 * Example #3: And we send the HTTP app a JSON body of 2000000 bytes at "/api/upload"
 * Example #4: When I send the HTTP app a JSON body of 100 bytes at "/api/echo"
 * Example #5: Given I send the HTTP app a JSON body of 1025 bytes at "/api/echo"
 *
 */
When(/^(?:I|we) send the HTTP app a JSON body of (\d+) bytes at "([^"]+)"$/, async function (size, where) {
  const n = Math.max(Number(size), 10);
  const body = `{"pad":"${'x'.repeat(n - 10)}"}`;
  await h.request(this, 'POST', where, { headers: { 'Content-Type': 'application/json' }, data: body });
});

/**
 * Ask the app for a path in a type (Accept), to see its content negotiation; the answer is read by the next steps.
 *
 * Example #1: When I ask the HTTP app for "/api/greeting" as "text/plain"
 * Example #2: When I ask the HTTP app for "/api/greeting" as "application/json"
 * Example #3: And we ask the HTTP app for "/api/greeting" as "text/html"
 * Example #4: When I ask the HTTP app for "/api/items" as "application/xml"
 * Example #5: Given I ask the HTTP app for "/api/greeting" as "image/png"
 *
 */
When(/^(?:I|we) ask the HTTP app for "([^"]+)" as "([^"]+)"$/, async function (where, type) {
  await h.request(this, 'GET', where, { headers: { Accept: type } });
});

/**
 * The answer sends a header, with a value as a whole (case of the name ignored), or does not send it.
 *
 * Example #1: Then the HTTP app should send the header "X-Powered-By" with "Express"
 * Example #2: Then the HTTP app should not send the header "X-Powered-By"
 * Example #3: And the HTTP app should send the header "Content-Type" with "application/json; charset=utf-8"
 * Example #4: And the HTTP app should send the header "ETag"
 * Example #5: * the HTTP app should not send the header "Server"
 *
 */
Then(/^the HTTP app should (not )?send the header "([^"]+)"(?: with "([^"]*)")?$/, async function (not, name, value) {
  const got = await answer(this);
  const headers = Object.fromEntries(Object.entries(got.headers || {}).map(([k, v]) => [k.toLowerCase(), v]));
  const has = Object.prototype.hasOwnProperty.call(headers, name.toLowerCase());
  // A cookie's value is never shown: only its name and attributes.
  const raw = headers[name.toLowerCase()];
  const actual = /^(set-)?cookie$/i.test(name) && raw ? String(raw).split(/\n/).map((c) => c.replace(/=[^;]*/, '=…')).join(', ') : raw;
  if (not) {
    if (has) throw h.failure(this.page, `Expected the HTTP app not to send the header ${name}, but it sent "${actual}" (${got.where}).`, { hint: 'Express sends X-Powered-By unless app.disable(\'x-powered-by\') (or a helmet) is set.' });
    return;
  }
  if (!has || (value !== undefined && value !== null && raw !== value)) {
    throw h.failure(this.page, `Expected the HTTP app to send the header ${name}${value != null ? ` with "${value}"` : ''}, but it sent ${has ? `"${actual}"` : 'none'} (${got.where}).`, {
      hint: 'The answer read is the request this pack sent last in the scenario, or else the page loaded last.',
    });
  }
});
