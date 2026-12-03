'use strict';

// Shared helpers for the step files of this pack.
//
// Not a step file: it registers no step definitions (only a Before hook that watches the pages a scenario loads). It
// holds what the steps share, and what a project can require for steps of its own: the settings
// (worldParameters.express), the accounts of worldParameters.users, a form sent and its page waited for, the flash
// messages, Express's own answer pages, the session cookie as the app sets it, and requests sent outside the page.
//
// An Express app answers a form with a redirect to a new page, so a step that sends a form waits for the page that
// answers it before it reads anything. Express's own answers (its 404, its error handler, the body parsers' and
// res.format's refusals) are a page titled "Error" whose <pre> says the status's text. The session cookie's flags are
// read from the Set-Cookie header the app sent, since the browser reports a cookie with no SameSite as "Lax".

const { Before } = require('@cucumber/cucumber');
const webship = require('webship-js/tests/step-definitions/webship');

const { friendly, failure, gotoUrl } = webship;

// The budgets of the waits (milliseconds): each is a ceiling, not a pause.
const WAIT = { page: 20000 };

/**
 * The settings of the pack, `worldParameters.express` in cucumber.js, with their defaults (those of the pack's demo):
 * - `signIn`, `register`: the addresses of the sign-in and register forms (`/login`, `/register`);
 * - `fields`: the labels of their fields (`{ username: 'User name', password: 'Password' }`);
 * - `signInButton`, `registerButton`, `signOut`: the names of their buttons (`Sign in`, `Register`, `Sign out`);
 * - `flash`: the selector of a flash message (`.flash`);
 * - `sessionCookie`: the name of the session cookie (`connect.sid`, express-session's own default).
 */
function settings(world) {
  const own = (world.parameters && world.parameters.express) || {};
  return {
    signIn: own.signIn || '/login',
    register: own.register || '/register',
    fields: { username: 'User name', password: 'Password', ...(own.fields || {}) },
    signInButton: own.signInButton || 'Sign in',
    registerButton: own.registerButton || 'Register',
    signOut: own.signOut || 'Sign out',
    flash: own.flash || '.flash',
    sessionCookie: own.sessionCookie || 'connect.sid',
  };
}

/** The app's address, the launch URL of cucumber.js, without a trailing slash. */
function base(world) {
  const url = (world.parameters && world.parameters.launchUrl) || world.launchUrl || '';
  if (!url) {
    throw friendly({ message: 'No launch URL is set, so the HTTP app has no address.', hint: 'Set worldParameters.launchUrl in cucumber.js, or LAUNCH_URL in the environment.' });
  }
  return String(url).replace(/\/+$/, '');
}

/** A path of the app as a whole address; a whole address as written. */
function absolute(world, where) {
  const text = String(where || '');
  if (/^https?:\/\//i.test(text)) return text;
  return `${base(world)}/${text.replace(/^\/+/, '')}`;
}

/** An account of the users registry in cucumber.js (`worldParameters.users`), by the name a scenario gives it. */
function user(world, handle) {
  const users = (world.parameters && world.parameters.users) || {};
  const entry = users[handle];
  const variable = `EXPRESS_${String(handle).toUpperCase().replace(/[^A-Z0-9]+/g, '_')}_PASSWORD`;
  if (!entry) {
    throw friendly({
      message: `The account "${handle}" is not in worldParameters.users. Known accounts: ${Object.keys(users).join(', ') || '(none)'}.`,
      hint: `Add it in cucumber.js: users: { ${handle}: { username: '…', password: process.env.${variable} } }.`,
    });
  }
  if (!entry.username || !entry.password) {
    throw friendly({
      message: `The account "${handle}" has no ${entry.username ? 'password' : 'user name'} in worldParameters.users.`,
      hint: `Set worldParameters.users.${handle}.username and .password in cucumber.js, the password from the environment (${variable}).`,
    });
  }
  return { handle, username: String(entry.username), password: String(entry.password) };
}

function escapeRegex(text) {
  return String(text).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** A password no account has, made for one try and never shown. */
function wrongPassword() {
  return `wrong-${Math.random().toString(36).slice(2)}-${Date.now()}`;
}

/** Click and wait for the page that answers it: a form's answer is a redirect to a new page. */
async function sendAndWait(page, clickable) {
  await Promise.all([page.waitForEvent('load', { timeout: WAIT.page }), clickable.click()]);
}

/** The flash messages the page shows. */
async function flashes(world) {
  return world.page.locator(settings(world).flash).allInnerTexts().catch(() => []);
}

/** Fill a form of the app with an account's user name and a password, and send it with its button. */
async function sendForm(world, where, button, username, password) {
  const own = settings(world);
  const page = world.page;
  await gotoUrl(page, absolute(world, where));
  await page.getByLabel(own.fields.username, { exact: true }).fill(username);
  await page.getByLabel(own.fields.password, { exact: true }).fill(password);
  await sendAndWait(page, page.getByRole('button', { name: button, exact: true }));
}

/** The session cookie's Set-Cookie line the app sent last in the scenario, or null. */
function sessionCookieLine(world) {
  return world.expressSessionCookie || null;
}

// The pages a scenario loads, and the session cookie the app sets, kept for the steps that read them.
Before(function () {
  this.expressPage = null;
  this.expressSessionCookie = null;
  this.expressAnswer = null;
  const page = this.page;
  if (!page) return;
  const name = settings(this).sessionCookie;
  page.on('response', async (r) => {
    try {
      if (r.request().isNavigationRequest() && r.frame() === page.mainFrame()) {
        this.expressPage = { status: r.status(), url: r.url(), headers: await r.allHeaders() };
        this.expressAnswer = null;
      }
      for (const h of await r.headersArray()) {
        if (h.name.toLowerCase() !== 'set-cookie') continue;
        for (const line of h.value.split(/\n/)) {
          if (line.startsWith(`${name}=`) && !/^[^=]+=;|Expires=Thu, 01 Jan 1970/i.test(line)) this.expressSessionCookie = line;
        }
      }
    } catch (e) { /* the page is gone */ }
  });
});

/**
 * Send a request outside the page (the browser's own cookies and transport), and keep its answer for the steps that
 * read it: { status, headers, text, url, method }.
 */
async function request(world, method, where, options = {}) {
  const url = absolute(world, where);
  const res = await world.page.context().request.fetch(url, { method, maxRedirects: 0, failOnStatusCode: false, ...options });
  const answer = { status: res.status(), headers: res.headers(), text: await res.text(), url, method };
  world.expressAnswer = answer;
  return answer;
}

/** The answer kept last: a request this pack sent, or else the page loaded last. */
function lastAnswer(world) {
  return world.expressAnswer;
}

/** The text of Express's own answer page: its <pre>, or the whole text. */
function preText(html) {
  const m = String(html || '').match(/<pre>([\s\S]*?)<\/pre>/i);
  const text = m ? m[1] : String(html || '').replace(/<[^>]*>/g, ' ');
  return text.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
}

module.exports = {
  WAIT, settings, base, absolute, user, escapeRegex, wrongPassword, sendAndWait, flashes, sendForm, sessionCookieLine,
  request, lastAnswer, preText, failure,
};
