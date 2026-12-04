'use strict';

// Accounts: registering and signing in and out through the app's own forms, what it says in its flash messages, and
// who it says is signed in. Each form's answer is a redirect to a new page, waited for before anything is read.

const { Given, When, Then } = require('@cucumber/cucumber');
const { failure, gotoUrl } = require('webship-js/tests/step-definitions/webship');
const h = require('./express-support');

/**
 * The app has an account of the users registry (`worldParameters.users`): registered through its register form when
 * it is not there yet. An answer that says the name is taken counts as there.
 *
 * Example #1: Given the HTTP app has the account "tester"
 * Example #2: And the HTTP app has the account "other"
 * Example #3: Given the HTTP app has the account "editor"
 * Example #4: And the HTTP app has the account "tester"
 * Example #5: * the HTTP app has the account "admin"
 *
 */
Given(/^the HTTP app has the account "([^"]+)"$/, async function (handle) {
  const who = h.user(this, handle);
  const own = h.settings(this);
  await this.page.context().clearCookies();
  await h.sendForm(this, own.register, own.registerButton, who.username, who.password);
  const said = await h.flashes(this);
  const back = new URL(this.page.url()).pathname === new URL(h.absolute(this, own.register)).pathname;
  if (back && !said.some((s) => /taken|already|exists/i.test(s))) {
    throw failure(this.page, `The HTTP app did not register "${handle}" (${who.username}): it says ${said.length ? `"${said.join('", "')}"` : 'nothing'}.`, {
      hint: 'Check the account in worldParameters.users (its password from the environment) and the form\'s labels in worldParameters.express.fields.',
    });
  }
  await this.page.context().clearCookies();
});

/**
 * Sign an account of the users registry in through the app's sign-in form, after signing out whoever is signed in (the
 * session's cookies cleared). Waits for the app's answer; a refusal says the app's flash message.
 *
 * Example #1: Given I am signed in to the HTTP app as "tester"
 * Example #2: Given we are signed in to the HTTP app as "other"
 * Example #3: And I am signed in to the HTTP app as "tester"
 * Example #4: Given I am signed in to the HTTP app as "editor"
 * Example #5: And we are signed in to the HTTP app as "admin"
 *
 */
Given(/^(?:I am|we are) signed in to the HTTP app as "([^"]+)"$/, async function (handle) {
  const who = h.user(this, handle);
  const own = h.settings(this);
  await this.page.context().clearCookies();
  await h.sendForm(this, own.signIn, own.signInButton, who.username, who.password);
  if (new URL(this.page.url()).pathname === new URL(h.absolute(this, own.signIn)).pathname) {
    const said = await h.flashes(this);
    throw failure(this.page, `The HTTP app did not sign "${handle}" (${who.username}) in${said.length ? `: it says "${said.join('", "')}"` : ''}.`, {
      hint: `Check worldParameters.users.${handle} in cucumber.js (its password from the environment), and that the account is there: Given the HTTP app has the account "${handle}"`,
    });
  }
});

/**
 * Try to sign an account in with a password it does not have (made by the step for one try, never shown): the form
 * sent, its answer waited for, nothing checked.
 *
 * Example #1: When I try to sign in to the HTTP app as "tester" with a wrong password
 * Example #2: When we try to sign in to the HTTP app as "other" with a wrong password
 * Example #3: And I try to sign in to the HTTP app as "tester" with a wrong password
 * Example #4: Given I try to sign in to the HTTP app as "editor" with a wrong password
 * Example #5: And we try to sign in to the HTTP app as "admin" with a wrong password
 *
 */
When(/^(?:I|we) try to sign in to the HTTP app as "([^"]+)" with a wrong password$/, async function (handle) {
  const who = h.user(this, handle);
  const own = h.settings(this);
  await h.sendForm(this, own.signIn, own.signInButton, who.username, h.wrongPassword());
});

/**
 * Sign out with the app's sign-out button, and wait for the page that answers it.
 *
 * Example #1: When I sign out of the HTTP app
 * Example #2: When we sign out of the HTTP app
 * Example #3: And I sign out of the HTTP app
 * Example #4: Given I sign out of the HTTP app
 * Example #5: And we sign out of the HTTP app
 *
 */
When(/^(?:I|we) sign out of the HTTP app$/, async function () {
  const own = h.settings(this);
  const button = this.page.getByRole('button', { name: own.signOut, exact: true });
  if (!(await button.count())) {
    throw failure(this.page, `The HTTP app shows no "${own.signOut}" button: nobody is signed in on this page.`, {
      hint: 'Sign in first: Given I am signed in to the HTTP app as "tester"',
    });
  }
  await h.sendAndWait(this.page, button.first());
});

/**
 * The app's flash message on the page, as a whole.
 *
 * Example #1: Then the HTTP app should say "Wrong user name or password."
 * Example #2: Then the HTTP app should say "Sign in first."
 * Example #3: And the HTTP app should say "Signed in as webship-tester."
 * Example #4: Then the HTTP app should say "Registered webship-other. Sign in now."
 * Example #5: And the HTTP app should say "Wrong user name or password."
 *
 */
Then(/^the HTTP app should say "([^"]+)"$/, async function (text) {
  const said = (await h.flashes(this)).map((s) => s.trim());
  if (!said.includes(text)) {
    throw failure(this.page, `Expected the HTTP app to say "${text}", but it says ${said.length ? `"${said.join('", "')}"` : 'nothing'}.`, {
      hint: `A flash message is said once, on the page after the form: check it right after. Its selector is worldParameters.express.flash (${h.settings(this).flash}).`,
    });
  }
});

/**
 * Who the app says is signed in: the page shows the sign-out button and the account's user name, or no sign-out
 * button at all (the page reloaded first).
 *
 * Example #1: Then I should be signed in to the HTTP app as "tester"
 * Example #2: Then I should not be signed in to the HTTP app
 * Example #3: And we should be signed in to the HTTP app as "other"
 * Example #4: And we should not be signed in to the HTTP app
 * Example #5: * I should be signed in to the HTTP app as "tester"
 *
 */
Then(/^(?:I|we) should (?:be signed in to the HTTP app as "([^"]+)"|not be signed in to the HTTP app)$/, async function (handle) {
  const own = h.settings(this);
  const page = this.page;
  await gotoUrl(page, h.absolute(this, '/'));
  const button = await page.getByRole('button', { name: own.signOut, exact: true }).count();
  if (!handle) {
    if (button) throw failure(page, `Expected no account to be signed in to the HTTP app, but the page has its "${own.signOut}" button.`, { hint: 'Sign out first: When I sign out of the HTTP app' });
    return;
  }
  const who = h.user(this, handle);
  const text = await page.locator('body').innerText();
  if (!button || !text.includes(who.username)) {
    throw failure(page, `Expected "${handle}" (${who.username}) to be signed in to the HTTP app, but ${button ? 'the page does not name it' : 'nobody is'}.`, {
      hint: `Sign in first: Given I am signed in to the HTTP app as "${handle}"`,
    });
  }
});
