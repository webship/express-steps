# The session cookie, as the app sets it.
Feature: The session cookie
  The session cookie is HttpOnly and SameSite Lax, and Secure exactly when the app is served over HTTPS.

  Scenario: The session cookie's flags
    Given the HTTP app has the account "tester"
    And I am signed in to the HTTP app as "tester"
    Then the HTTP app's session cookie should be HttpOnly
    And the HTTP app's session cookie should have SameSite "Lax"
    And the HTTP app's session cookie should be Secure when it is served over HTTPS
