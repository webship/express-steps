# Accounts of the HTTP app: registered through its form, signed in and out, a wrong password refused, and the flash
# message it says. Passwords come from the environment.
Feature: Accounts of the HTTP app
  An account registers, signs in and out through the app's forms, and a wrong password is refused.

  Background:
    Given the HTTP app has the account "tester"

  Scenario: Signed in and out
    Given I am signed in to the HTTP app as "tester"
    Then the HTTP app should say "Signed in as webship-tester."
    And I should be signed in to the HTTP app as "tester"
    When I sign out of the HTTP app
    Then I should not be signed in to the HTTP app

  Scenario: A wrong password
    When I try to sign in to the HTTP app as "tester" with a wrong password
    Then the HTTP app should say "Wrong user name or password."
    And I should not be signed in to the HTTP app

  Scenario: A page that needs an account sends a visitor to the sign-in form
    Then the HTTP app should redirect "/account" to "/login"
    When I go to "/account"
    Then the HTTP app should say "Sign in first."
