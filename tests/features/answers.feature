# Express's own answers: its 404, its error handler (no stack trace in production), the body parsers' refusals and
# content negotiation's.
Feature: Express's own answers
  The app refuses with Express's own pages, and shows no stack trace.

  Scenario: A page the app does not have
    When I go to "/webship-no-such-page"
    Then the HTTP app should answer 404 "Cannot GET /webship-no-such-page"

  Scenario: A page that fails shows no stack trace
    When I go to "/boom"
    Then the HTTP app should answer 500 "Internal Server Error"
    And the HTTP app should show no stack trace

  Scenario: The body parser refuses malformed JSON and a body over its limit
    When I send the HTTP app the JSON "{bad" at "/api/echo"
    Then the HTTP app should answer 400 "Bad Request"
    And the HTTP app should show no stack trace
    When I send the HTTP app a JSON body of 2000 bytes at "/api/echo"
    Then the HTTP app should answer 413 "Payload Too Large"

  Scenario: Content negotiation refuses a type the app does not offer
    When I ask the HTTP app for "/api/greeting" as "text/plain"
    Then the HTTP app should answer 406 "Not Acceptable"
    When I ask the HTTP app for "/api/greeting" as "application/json"
    Then the HTTP app should send the header "Content-Type" with "application/json; charset=utf-8"
