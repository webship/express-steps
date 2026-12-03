# express-steps

Cucumber step definitions for web apps built with Express, for [webship-js](https://webship.co/docs/webship-js/2.0.x),
a BDD browser automation harness built on Playwright and Cucumber-js.

An Express app answers with its own pages and headers: its default 404 ("Cannot GET /…"), its error handler (with or
without a stack trace), its redirects, express.static's caching (ETag, 304, Cache-Control), its body parsers'
refusals (400, 413), its content negotiation (406), and the session cookie it sets. The steps do what a person does
on its pages and read those answers as they come. No step phrase names the framework.

The steps, their features, the demo on two lines of Express and CI come with the first release, `2.0.0`.
