# management-page Specification

## Purpose

Gives the family one page, opened on a phone at home, for managing the lists that the wall display uses, and protects those lists from other websites.

## Requirements

### Requirement: Phone page
The hub SHALL serve a page for managing household lists, usable on a phone on the home network without a sign-in.

#### Scenario: Open on a phone
- **WHEN** someone opens the page on a phone 360 CSS pixels wide
- **THEN** every function is usable without zooming or scrolling sideways

#### Scenario: Not on the wall
- **WHEN** someone uses the wall display
- **THEN** nothing on it opens the management page

#### Scenario: Page updated
- **WHEN** an update of the hub changes only this page
- **THEN** the wall display does not reload

### Requirement: Page address
Wherever the display says how to reach the page, it SHALL show an address that works from other devices on the home network.

#### Scenario: Display connected by cable
- **WHEN** the display itself reaches the hub as `localhost`
- **THEN** the address it shows names the hub's computer instead

### Requirement: Entries not saved
The page SHALL say when something was not saved and why, and SHALL keep what was entered.

#### Scenario: Invalid entry
- **WHEN** the hub rejects an entry
- **THEN** the page points to what needs correcting

#### Scenario: Hub unreachable
- **WHEN** someone saves and the hub cannot be reached
- **THEN** the page says it was not saved and keeps the entry

### Requirement: Changes only from the hub's own pages
The hub SHALL refuse requests to change data that come from other websites.

#### Scenario: Another website
- **WHEN** a website open on a device in the home sends the hub a request to change a list
- **THEN** the hub refuses it and nothing changes

### Requirement: Sections of the phone page
The phone page SHALL have a section for each kind of thing it manages, including meals, people and calendars, each reachable from the others with one touch.

#### Scenario: Move between sections
- **WHEN** someone is looking at meals and touches People
- **THEN** the people are shown, and People is marked as the current section by more than color

#### Scenario: Back button
- **WHEN** someone moves from Meals to People and uses the phone's back button
- **THEN** the meals are shown again

#### Scenario: Page opened without a section
- **WHEN** someone opens the address that the display shows for managing meals
- **THEN** the meals are shown
