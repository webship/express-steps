'use strict';

// express.static: how long a file may be cached (Cache-Control max-age), its ETag and the 304 that answers it, and the
// files it does not serve (dotfiles, by default).

const { Then } = require('@cucumber/cucumber');
const h = require('./express-support');

/**
 * A file is served with Cache-Control max-age of so many seconds.
 *
 * Example #1: Then the HTTP app should cache "/app.css" for 3600 seconds
 * Example #2: And the HTTP app should cache "/app.js" for 86400 seconds
 * Example #3: Then the HTTP app should cache "/logo.png" for 3600 seconds
 * Example #4: And the HTTP app should cache "/app.css" for 0 seconds
 * Example #5: * the HTTP app should cache "/favicon.ico" for 600 seconds
 *
 */
Then(/^the HTTP app should cache "([^"]+)" for (\d+) seconds$/, async function (where, seconds) {
  const got = await h.request(this, 'GET', where);
  const cc = got.headers['cache-control'] || '';
  const m = cc.match(/max-age=(\d+)/);
  if (got.status !== 200 || !m || m[1] !== String(seconds)) {
    throw h.failure(this.page, `Expected the HTTP app to serve ${where} with max-age=${seconds}, but it answered ${got.status} with Cache-Control "${cc || 'none'}".`, {
      hint: 'express.static\'s maxAge sets it (in milliseconds, or a string like "1h").',
    });
  }
});

/**
 * A file served with an ETag is answered 304 Not Modified when asked for again with that ETag (If-None-Match).
 *
 * Example #1: Then the HTTP app should answer "/app.css" again with 304
 * Example #2: And the HTTP app should answer "/app.js" again with 304
 * Example #3: Then the HTTP app should answer "/logo.png" again with 304
 * Example #4: And the HTTP app should answer "/" again with 304
 * Example #5: * the HTTP app should answer "/app.css" again with 304
 *
 */
Then(/^the HTTP app should answer "([^"]+)" again with 304$/, async function (where) {
  const first = await h.request(this, 'GET', where);
  const etag = first.headers.etag;
  if (!etag) {
    throw h.failure(this.page, `The HTTP app served ${where} with no ETag (${first.status}), so it cannot answer 304.`, { hint: 'express.static and res.send() add an ETag unless app.set(\'etag\', false).' });
  }
  const again = await h.request(this, 'GET', where, { headers: { 'If-None-Match': etag } });
  if (again.status !== 304) {
    throw h.failure(this.page, `Expected the HTTP app to answer ${where} with 304 for its ETag ${etag}, but it answered ${again.status}.`, { hint: 'A file that changes between the two requests has a new ETag.' });
  }
});

/**
 * A path is not served: 404 (a dotfile, which express.static ignores by default).
 *
 * Example #1: Then the HTTP app should not serve "/.webship-hidden"
 * Example #2: And the HTTP app should not serve "/.env"
 * Example #3: Then the HTTP app should not serve "/.git/config"
 * Example #4: And the HTTP app should not serve "/.htaccess"
 * Example #5: * the HTTP app should not serve "/package.json"
 *
 */
Then(/^the HTTP app should not serve "([^"]+)"$/, async function (where) {
  const got = await h.request(this, 'GET', where);
  if (got.status !== 404) {
    throw h.failure(this.page, `Expected the HTTP app not to serve ${where}, but it answered ${got.status}.`, {
      hint: 'express.static ignores dotfiles by default (dotfiles: \'ignore\'); \'allow\' serves them.',
    });
  }
});
