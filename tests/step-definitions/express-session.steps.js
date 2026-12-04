'use strict';

// The session cookie, as the app sets it: its flags read from the Set-Cookie header it sent (its name a setting,
// worldParameters.express.sessionCookie, express-session's connect.sid by default), not from the browser.

const { Then } = require('@cucumber/cucumber');
const h = require('./express-support');

function line(world) {
  const set = h.sessionCookieLine(world);
  if (!set) {
    const name = h.settings(world).sessionCookie;
    throw h.failure(world.page, `The HTTP app set no session cookie "${name}" in this scenario.`, {
      hint: `Sign in first (Given I am signed in to the HTTP app as "tester"); the cookie's name is worldParameters.express.sessionCookie (${name}).`,
    });
  }
  return set;
}

/**
 * The session cookie is HttpOnly or Secure, or is not.
 *
 * Example #1: Then the HTTP app's session cookie should be HttpOnly
 * Example #2: Then the HTTP app's session cookie should not be Secure
 * Example #3: And the HTTP app's session cookie should be Secure
 * Example #4: And the HTTP app's session cookie should not be HttpOnly
 * Example #5: * the HTTP app's session cookie should be HttpOnly
 *
 */
Then(/^the HTTP app's session cookie should (not )?be (HttpOnly|Secure)$/, async function (not, flag) {
  const set = line(this);
  const has = new RegExp(`;\\s*${flag}\\s*(?:;|$)`, 'i').test(set);
  if (Boolean(not) === has) {
    throw h.failure(this.page, `Expected the HTTP app's session cookie ${not ? 'not ' : ''}to be ${flag}, but it is${has ? '' : ' not'}: ${set.replace(/=[^;]*/, '=…')}.`, {
      hint: 'express-session sets them from its cookie option: { httpOnly, secure } (secure needs HTTPS, or trust proxy behind one).',
    });
  }
});

/**
 * The session cookie's SameSite attribute, as the app set it, or none.
 *
 * Example #1: Then the HTTP app's session cookie should have SameSite "Lax"
 * Example #2: Then the HTTP app's session cookie should have SameSite "Strict"
 * Example #3: And the HTTP app's session cookie should have no SameSite
 * Example #4: And the HTTP app's session cookie should have SameSite "None"
 * Example #5: * the HTTP app's session cookie should have SameSite "Lax"
 *
 */
Then(/^the HTTP app's session cookie should have (?:SameSite "(Lax|Strict|None)"|no SameSite)$/, async function (value) {
  const set = line(this);
  const m = set.match(/;\s*SameSite=([^;]+)/i);
  const actual = m ? m[1].trim() : null;
  if ((value || null) === null ? actual !== null : (actual || '').toLowerCase() !== value.toLowerCase()) {
    throw h.failure(this.page, `Expected the HTTP app's session cookie to have ${value ? `SameSite "${value}"` : 'no SameSite'}, but it has ${actual ? `"${actual}"` : 'none'}.`, {
      hint: 'express-session sets it from its cookie option sameSite; a browser treats a cookie with none as Lax.',
    });
  }
});

/**
 * The session cookie is Secure exactly when the app is served over HTTPS: Secure on an https address (behind a TLS
 * proxy too, with trust proxy and secure 'auto'), not Secure on plain http, where a browser would never send it back.
 *
 * Example #1: Then the HTTP app's session cookie should be Secure when it is served over HTTPS
 * Example #2: And the HTTP app's session cookie should be Secure when it is served over HTTPS
 * Example #3: Then the HTTP app's session cookie should be Secure when it is served over HTTPS
 * Example #4: And the HTTP app's session cookie should be Secure when it is served over HTTPS
 * Example #5: * the HTTP app's session cookie should be Secure when it is served over HTTPS
 *
 */
Then(/^the HTTP app's session cookie should be Secure when it is served over HTTPS$/, async function () {
  const set = line(this);
  const https = new URL(this.page.url()).protocol === 'https:';
  const has = /;\s*Secure\s*(?:;|$)/i.test(set);
  if (https !== has) {
    throw h.failure(this.page, `The HTTP app is served over ${https ? 'HTTPS' : 'plain http'}, but its session cookie is${has ? '' : ' not'} Secure: ${set.replace(/=[^;]*/, '=…')}.`, {
      hint: https
        ? 'Behind a TLS proxy, tell Express to trust it (app.set(\'trust proxy\', 1)) and set express-session\'s cookie.secure to \'auto\' (or true).'
        : 'A Secure cookie is never sent back over plain http: set express-session\'s cookie.secure to \'auto\'.',
    });
  }
});
