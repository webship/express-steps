'use strict';

// The demo app of @webship-js/express-steps: a small Express app, this pack's own (MIT), that shows what Express itself
// does, on the line of Express the build installs (5.3.0 or 4.22.3). Run by .github/scripts/build-demo.sh.
//
// - accounts: register and sign in through forms (passwords hashed with scrypt, kept in memory while it runs), a
//   session cookie (express-session) and a flash message carried by the session;
// - Express's own pages: its 404 ("Cannot GET /…"), its error handler (no stack trace in production), its redirects;
// - express.static: ETag, 304 on revalidation, Cache-Control max-age, dotfiles ignored;
// - the body parsers: 400 for malformed JSON, 413 for a body over its limit;
// - res.format: 406 for a type it does not offer.
//
// The session secret is read from the file SESSION_SECRET_FILE names (made at build time, 0600), never from the code.

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const express = require('express');
const session = require('express-session');

const secretFile = process.env.SESSION_SECRET_FILE;
if (!secretFile || !fs.existsSync(secretFile)) {
  console.error('Set SESSION_SECRET_FILE to the file of the session secret.');
  process.exit(1);
}
const secret = fs.readFileSync(secretFile, 'utf8').trim();

const app = express();
const accounts = new Map();

// Behind a TLS proxy (a router, an ingress), the proxy's X-Forwarded-Proto says the request came over HTTPS: trusted
// from the one proxy in front, so the session cookie below is Secure there, and not on plain http.
app.set('trust proxy', 1);

const page = (title, body, who) => `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>${title} - Webship demo</title>
<link rel="icon" href="data:,"><link rel="stylesheet" href="/app.css"></head>
<body><header><a href="/">Webship demo</a> ${who ? `<span class="who">Signed in as ${who}</span>
<form method="post" action="/logout"><button type="submit">Sign out</button></form>` : '<a href="/login">Sign in</a> <a href="/register">Register</a>'}</header>
<main>${body}</main></body></html>`;

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const hash = (password, salt = crypto.randomBytes(16).toString('hex')) => `${salt}:${crypto.scryptSync(password, salt, 32).toString('hex')}`;
const matches = (password, stored) => {
  const [salt, digest] = stored.split(':');
  return crypto.timingSafeEqual(Buffer.from(digest, 'hex'), crypto.scryptSync(password, salt, 32));
};

app.use(express.static(path.join(__dirname, 'public'), { maxAge: '1h', dotfiles: 'ignore' }));
app.use(session({
  name: 'webship.sid',
  secret,
  resave: false,
  saveUninitialized: false,
  // secure: 'auto': Secure when the request came over HTTPS (req.secure, through trust proxy), not on plain http.
  cookie: { httpOnly: true, sameSite: 'lax', secure: 'auto' },
}));
app.use(express.urlencoded({ extended: false, limit: '2kb' }));

// The flash message of the request before, said once.
app.use((req, res, next) => {
  res.locals.flash = req.session && req.session.flash;
  if (req.session && req.session.flash) delete req.session.flash;
  next();
});
const flash = (req, text) => { req.session.flash = text; };
const said = (res) => (res.locals.flash ? `<p class="flash" role="status">${esc(res.locals.flash)}</p>` : '');

app.get('/', (req, res) => {
  res.send(page('Home', `${said(res)}<h1>Webship demo</h1><p>${req.session.user ? `Welcome back, ${esc(req.session.user)}.` : 'Sign in to see your account.'}</p>`, req.session.user && esc(req.session.user)));
});

const form = (title, action, button) => `<h1>${title}</h1>
<form method="post" action="${action}">
<label for="username">User name</label><input id="username" name="username" autocomplete="username" required>
<label for="password">Password</label><input id="password" name="password" type="password" required>
<button type="submit">${button}</button></form>`;

app.get('/register', (req, res) => res.send(page('Register', said(res) + form('Register', '/register', 'Register'))));
app.post('/register', (req, res) => {
  const { username = '', password = '' } = req.body || {};
  if (!username.trim() || password.length < 8) { flash(req, 'A user name and a password of 8 characters or more, please.'); return res.redirect('/register'); }
  if (accounts.has(username)) { flash(req, `The user name ${username} is taken.`); return res.redirect('/register'); }
  accounts.set(username, hash(password));
  flash(req, `Registered ${username}. Sign in now.`);
  res.redirect('/login');
});

app.get('/login', (req, res) => res.send(page('Sign in', said(res) + form('Sign in', '/login', 'Sign in'))));
app.post('/login', (req, res, next) => {
  const { username = '', password = '' } = req.body || {};
  const stored = accounts.get(username);
  if (!stored || !matches(password, stored)) { flash(req, 'Wrong user name or password.'); return res.redirect('/login'); }
  req.session.regenerate((err) => {
    if (err) return next(err);
    req.session.user = username;
    flash(req, `Signed in as ${username}.`);
    res.redirect('/account');
  });
});
app.post('/logout', (req, res, next) => {
  req.session.destroy((err) => {
    if (err) return next(err);
    res.clearCookie('webship.sid');
    res.redirect('/');
  });
});

app.get('/account', (req, res) => {
  if (!req.session.user) { flash(req, 'Sign in first.'); return res.redirect('/login'); }
  res.send(page('Account', `${said(res)}<h1>Your account</h1><p>You are ${esc(req.session.user)}.</p>`, esc(req.session.user)));
});

// A page that fails: Express's own error handler answers it (no stack trace with NODE_ENV=production).
app.get('/boom', () => { throw new Error('Webship demo failure'); });

// JSON: express.json's refusals (400 malformed, 413 over the limit) go to Express's own error handler.
app.post('/api/echo', express.json({ limit: '1kb' }), (req, res) => res.json({ received: req.body }));

// Content negotiation: JSON or HTML; any other type is refused with 406.
app.get('/api/greeting', (req, res) => {
  res.format({
    'application/json': () => res.json({ greeting: 'Hello from the Webship demo' }),
    'text/html': () => res.send(page('Greeting', '<h1>Hello from the Webship demo</h1>')),
  });
});

const port = Number(process.env.PORT || 3000);
const server = app.listen(port, () => {
  console.log(`The Webship demo (Express ${require('express/package.json').version}) listens on ${port}.`);
  // Its accounts are kept in memory: every start begins with none.
  console.log('No accounts yet (they are kept in memory, so every start begins with none): register them at /register.');
});

// A stop closes the server: what is being answered is finished, idle keep-alive connections are closed (they would
// hold the server open), then the process ends.
process.on('SIGTERM', () => {
  console.log('SIGTERM: closing the server.');
  server.close(() => process.exit(0));
  server.closeIdleConnections();
  setTimeout(() => process.exit(0), 5000).unref();
});
