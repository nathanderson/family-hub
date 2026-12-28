# Spec Delta

## ADDED Requirements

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
