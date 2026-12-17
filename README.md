# express-steps

<!-- links:start -->
**Links:** [npm](https://www.npmjs.com/package/@webship-js/express-steps) · [GitHub](https://github.com/webship/express-steps) · [Issues](https://github.com/webship/express-steps/issues) · [Releases](https://github.com/webship/express-steps/releases) · [Docs](https://webship.co/docs/webship-js/2.0.x/express-step-definitions) · [Webship-js](https://webship.co/docs/webship-js/2.0.x)
<!-- links:end -->

<p align="center"><img src="https://raw.githubusercontent.com/webship/express-steps/2.0.x/assets/logo.svg" alt="Express logo" width="96"></p>

Cucumber step definitions for web apps built with Express, for [webship-js](https://webship.co/docs/webship-js/2.0.x),
a BDD browser automation harness built on Playwright and Cucumber-js.

An Express app answers a form with a redirect to a new page, refuses with Express's own pages (a page titled "Error"
whose `<pre>` is the status's text), serves its files through express.static with a cache time and an ETag, and keeps
who is signed in in a session cookie. The steps do what a person does on its pages and read what Express answers,
waiting for the page that answers each form, never for a fixed time:

- **accounts:** registered (or found there), signed in and out through the app's forms, a sign-in tried with a wrong
  password, the flash message the app shows, and who it says is signed in;
- **Express's own answers:** its 404 ("Cannot GET /…"), its error handler's 500 with no stack trace shown, the body
  parsers' refusals (400 for malformed JSON, 413 for a body over the limit), content negotiation's 406, and redirects;
- **static files:** the cache time (Cache-Control max-age), the ETag answered with 304, and dotfiles not served;
- **headers:** a header sent with its value, or not sent (`X-Powered-By`);
- **the session cookie:** HttpOnly, Secure (exactly when served over HTTPS) and SameSite, read from the Set-Cookie
  header the app sent, not from the browser, which reports a cookie with no SameSite as "Lax".

No step phrase names the framework: a scenario reads `Given I am signed in to the HTTP app as "tester"` and
`Then the HTTP app should answer 404 "Cannot GET /webship-no-such-page"`.

## Requirements

- Node.js 24 or newer.
- webship-js 2.0.20 or newer.
- An Express app: Express 5.3 and 4.22 are the two lines this pack is proven on, with its own demo app. The answer,
  static, header and cookie steps fit any Express app; the account steps fit an app whose forms are named in the
  settings.

## Install

```bash
npm install --save-dev webship-js @webship-js/express-steps
```

List its step definitions in `cucumber.js`, after webship-js's own, and name the accounts in its world parameters,
their passwords from the environment:

```js
require: [
  'node_modules/webship-js/tests/step-definitions/**/*.js',
  'node_modules/@webship-js/express-steps/tests/step-definitions/**/*.js',
  'tests/step-definitions/**/*.js',
],
worldParameters: {
  launchUrl: 'http://127.0.0.1:3000',
  users: {
    tester: { username: 'webship-tester', password: process.env.EXPRESS_TESTER_PASSWORD },
  },
  express: {
    signIn: '/login',
    sessionCookie: 'connect.sid',
  },
},
```

In the [Webship Workspace](https://webship.co/docs/webship-workspace/1.0.x) (container-based, DDEV by default), the [`@webship.co/workspace-express`](https://webship.co/docs/webship-workspace/1.0.x/plugins/express) plugin builds a site and wires this pack into its tests: see [its Install section](https://github.com/webship/workspace-express#install).

## Quick start

```gherkin
Feature: The app
  Scenario: A page that fails shows no stack trace
    When I go to "/boom"
    Then the HTTP app should answer 500 "Internal Server Error"
    And the HTTP app should show no stack trace

  Scenario: The session cookie
    Given the HTTP app has the account "tester"
    And I am signed in to the HTTP app as "tester"
    Then the HTTP app's session cookie should be HttpOnly
    And the HTTP app's session cookie should have SameSite "Lax"
```

## From nothing to a green run

```bash
git clone https://github.com/webship/express-steps && cd express-steps
npm ci && npx playwright install chromium
export EXPRESS_TESTER_PASSWORD="$(openssl rand -hex 24)" EXPRESS_OTHER_PASSWORD="$(openssl rand -hex 24)"
bash .github/scripts/build-demo.sh 5.3.0     # http://127.0.0.1:8720   (4.22.3: http://127.0.0.1:8721)
npx cucumber-js                              # LINE=4.22.3 for the other line
npm run test:must-fail
bash .github/scripts/remove-demo.sh 5.3.0
```

The demo is this pack's own small app (`demo/`, MIT) on the line's exact packages (`demo/packages.json`: Express and
express-session 1.19.0), installed in Node 24's official image by its digest and run in production mode, node as the
container's main process under an init; a stop closes its server. Its session secret is made at the build into a
file only you can read, never in the code. It keeps its accounts in memory while it runs.

### What the suite tests

Four features, ten scenarios: accounts (signed in and out, a wrong password, a page that needs an account), Express's
own answers (its 404, a failing page with no stack trace, the body parser's 400 and 413, content negotiation's 406),
static files and headers (an hour's cache and a 304, a dotfile, `X-Powered-By`), and the session cookie's flags (Secure
exactly when served over HTTPS).
Eleven must-fail scenarios check that each assertion fails when it should, with its message and a hint.

## Settings

`worldParameters.express` in `cucumber.js`. The defaults are those of the pack's demo, but the cookie's:

| Setting | Default | What it is |
| --- | --- | --- |
| `signIn`, `register` | `/login`, `/register` | The addresses of the sign-in and register forms. |
| `fields` | `{ username: 'User name', password: 'Password' }` | The labels of their fields. |
| `signInButton`, `registerButton`, `signOut` | `Sign in`, `Register`, `Sign out` | The names of their buttons. |
| `flash` | `.flash` | The selector of a flash message. |
| `sessionCookie` | `connect.sid` | The name of the session cookie (express-session's default; `webship.sid` in the demo). |

## Steps

19 step definitions; each has five examples in its JSDoc block.

### `express-accounts.steps.js` (6)

- `Given the HTTP app has the account "<account>"`: registered through the form when it is not there yet; a name
  taken counts as there.
- `Given I am signed in to the HTTP app as "<account>"`: the session's cookies cleared first.
- `When I try to sign in to the HTTP app as "<account>" with a wrong password`: a wrong password made by the step.
- `When I sign out of the HTTP app`
- `Then the HTTP app should say "<message>"`: the flash message, as a whole.
- `Then I should be signed in to the HTTP app as "<account>"` / `Then I should not be signed in to the HTTP app`

### `express-answers.steps.js` (7)

- `Then the HTTP app should answer <status> "<text>"`: the status and the text of Express's own page, of the request
  this pack sent last in the scenario, or else of the page loaded last.
- `Then the HTTP app should show no stack trace`
- `Then the HTTP app should redirect "<path>" to "<path>"`: a 3xx and its Location, not followed.
- `When I send the HTTP app the JSON "<raw>" at "<path>"` / `When I send the HTTP app a JSON body of <n> bytes at "<path>"`
- `When I ask the HTTP app for "<path>" as "<type>"`: its Accept.
- `Then the HTTP app should send the header "<name>"` (`with "<value>"`) / `should not send the header "<name>"`

### `express-static.steps.js` (3)

- `Then the HTTP app should cache "<path>" for <n> seconds`
- `Then the HTTP app should answer "<path>" again with 304`: asked again with its ETag.
- `Then the HTTP app should not serve "<path>"`: 404.

### `express-session.steps.js` (3)

- `Then the HTTP app's session cookie should be HttpOnly` / `Secure` (or `should not be`)
- `Then the HTTP app's session cookie should have SameSite "<Lax|Strict|None>"` / `should have no SameSite`
- `Then the HTTP app's session cookie should be Secure when it is served over HTTPS`: Secure on an https address, not
  on plain http.

## Users and roles

The accounts this suite signs in as, each with a real role of Express (the build makes them with its own tools).

| User | Role in Express | What they can do |
| --- | --- | --- |
| `tester` | user | Registers and signs in |
| `other` | user | Second account |

Roles as Express documents them: https://expressjs.com/

## The accounts

The demo starts with none: the suite registers `tester` and `other` itself (`Given the HTTP app has the account
"…"`), their passwords from `EXPRESS_TESTER_PASSWORD` and `EXPRESS_OTHER_PASSWORD`. CI makes them for each run and
masks them; they are never in the code or on a command line. A wrong password is made by the step for one try. A
failure says the account and the app's message, never a password.

## What a run leaves behind

The two accounts, in the demo's memory while it runs. The must-fail scenarios only read, or are refused.

## The console

The suite runs in webship-js's `fail` mode. A page loaded with a 4xx or 5xx logs it as an error, so the suite lets
through exactly the two its scenarios load on purpose, by status and address (`IGNORED` in `cucumber.js`): the 404
of `/webship-no-such-page` and the 500 of the demo's `/boom`. The requests the pack sends itself never reach the
console.

## Phrases shared with other packs

None. Every phrase says "the HTTP app". Checked before the release against the 71 published packs and the Superset,
Flask and Vaultwarden packs: no example or feature step of this pack matches another pack's definition, and no step
of theirs matches one of this pack's.

## Findings

From the exploration and the runs on both lines:

1. **Express's own pages read the same on 5.3 and 4.22:** a page titled "Error", its `<pre>` "Cannot GET /…" (404),
   "Internal Server Error" (500, no stack in production), "Bad Request" (malformed JSON), "Payload Too Large" (over
   the body parser's limit), "Not Acceptable" (res.format).
2. **A form's answer is a redirect** ("Found. Redirecting to /login" for a client that does not follow it).
3. **express.static** sends `Cache-Control: public, max-age=<seconds>` and a weak ETag, answers 304 for it, and
   ignores dotfiles (404).
4. **Every answer carries `X-Powered-By: Express`** unless the app disables it.
5. **The session cookie** is HttpOnly and SameSite Lax as express-session is told. The demo trusts the one proxy in
   front (`app.set('trust proxy', 1)`) and sets `cookie.secure: 'auto'`, so the cookie is Secure behind a TLS proxy
   (DDEV's router, an ingress) and not on plain http, where a browser would never send a Secure cookie back.
6. **Measured** (Node 24.23.0's image): the packages in a few seconds; up in under 1 s; a stop in 0.2–0.5 s, exit 0
   ("SIGTERM: closing the server.", idle keep-alive connections closed too, which would otherwise hold the server
   open until a timeout); the suite in about 6 s.

## Testing this package

```bash
npm run test:examples   # every example of every step matches its own definition only; every feature step one
npm run test:paths      # a feature or a scenario named on the command line runs alone
npx cucumber-js --dry-run
```

CI, for each line (5.3.0 and 4.22.3), builds the demo from nothing and runs the suite twice and then the must-fail
assertions.

## Sponsor

Webship-js, its step packs, Webship Workspace and its plugins are free and open source. If they help your team, please [sponsor Webship](https://webship.co/sponsor). Sponsorship keeps them working with every new release of the platforms they test.

## License

MIT

## Logo

The logo is Simple Icons' Express icon (`icons/express.svg` of simple-icons 16.39.0, CC0-1.0), in the colour the set
lists for it (`#0A0A0A`); its path is unmodified. It names the framework the pack tests. Express and its mark are the
OpenJS Foundation's. It is not covered by this package's licence.
