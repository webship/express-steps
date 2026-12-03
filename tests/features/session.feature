# The session cookie, as the app sets it.
Feature: The session cookie
  The session cookie is HttpOnly and SameSite Lax; served over http, it is not Secure.

  Scenario: The session cookie's flags
    Given the HTTP app has the account "tester"
    And I am signed in to the HTTP app as "tester"
    Then the HTTP app's session cookie should be HttpOnly
    And the HTTP app's session cookie should have SameSite "Lax"
    And the HTTP app's session cookie should not be Secure
