# Each scenario fails at its last step by design. They change nothing on the demo but the account the suite has.
@must-fail
Feature: The HTTP app, asserted wrong
  Each scenario asserts something about the HTTP app that is not true, at its last step.

  Scenario: An account the run does not have
    Fails with: The account "nobody" is not in worldParameters.users.
    Given I am signed in to the HTTP app as "nobody"

  Scenario: Another flash message
    Fails with: Expected the HTTP app to say "Sign in first.", but it says "Wrong user name or password."
    Given the HTTP app has the account "tester"
    When I try to sign in to the HTTP app as "tester" with a wrong password
    Then the HTTP app should say "Sign in first."

  Scenario: Signed in, taken for signed out
    Fails with: Expected no account to be signed in to the HTTP app
    Given the HTTP app has the account "tester"
    And I am signed in to the HTTP app as "tester"
    Then I should not be signed in to the HTTP app

  Scenario: Another status
    Fails with: Expected the HTTP app to answer 403 "Forbidden", but it answered 404
    When I go to "/webship-no-such-page"
    Then the HTTP app should answer 403 "Forbidden"

  Scenario: A redirect elsewhere
    Fails with: Expected the HTTP app to redirect /account to /register, but it answered 302 to /login
    Then the HTTP app should redirect "/account" to "/register"

  Scenario: Another cache time
    Fails with: Expected the HTTP app to serve /app.css with max-age=60
    Then the HTTP app should cache "/app.css" for 60 seconds

  Scenario: A file that is served, taken for one that is not
    Fails with: Expected the HTTP app not to serve /app.css, but it answered 200
    Then the HTTP app should not serve "/app.css"

  Scenario: A header the app sends, taken for absent
    Fails with: Expected the HTTP app not to send the header X-Powered-By, but it sent "Express"
    When I ask the HTTP app for "/api/greeting" as "application/json"
    Then the HTTP app should not send the header "X-Powered-By"

  Scenario: Another refusal of the body parser
    Fails with: Expected the HTTP app to answer 413 "Payload Too Large", but it answered 400 "Bad Request"
    When I send the HTTP app the JSON "{bad" at "/api/echo"
    Then the HTTP app should answer 413 "Payload Too Large"

  Scenario: A session cookie over http, taken for Secure
    Fails with: Expected the HTTP app's session cookie to be Secure, but it is not
    Given the HTTP app has the account "tester"
    And I am signed in to the HTTP app as "tester"
    Then the HTTP app's session cookie should be Secure

  Scenario: Another SameSite
    Fails with: Expected the HTTP app's session cookie to have SameSite "Strict", but it has "Lax".
    Given the HTTP app has the account "tester"
    And I am signed in to the HTTP app as "tester"
    Then the HTTP app's session cookie should have SameSite "Strict"
