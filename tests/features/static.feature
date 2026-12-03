# express.static: caching, ETag and 304, and dotfiles not served; and the header Express adds.
Feature: Static files and headers
  express.static serves the app's files with a cache time and an ETag, and never its dotfiles.

  Scenario: A stylesheet cached for an hour and answered 304 when unchanged
    Then the HTTP app should cache "/app.css" for 3600 seconds
    And the HTTP app should answer "/app.css" again with 304
    And the HTTP app should send the header "X-Powered-By" with "Express"

  Scenario: A dotfile is not served
    Then the HTTP app should not serve "/.webship-hidden"
