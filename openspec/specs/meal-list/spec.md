# meal-list Specification

## Purpose

Lets the family keep the list of meals they choose dinners from, using a phone instead of typing on the wall display.

## Requirements

### Requirement: Adding meals
The page SHALL list all meals in alphabetical order and let someone add one by name.

#### Scenario: Add a meal
- **WHEN** someone adds "Pasta bake"
- **THEN** the display offers it within one minute

#### Scenario: Add several
- **WHEN** someone has just added a meal
- **THEN** they can type the next one without touching anything else first

#### Scenario: Name already in the list
- **WHEN** someone adds "tacos" and "Tacos" is already in the list
- **THEN** nothing is added, and the page says that it is already there

#### Scenario: Empty or very long name
- **WHEN** someone adds a name that is empty or longer than 60 characters
- **THEN** nothing is added, and the page says what to correct

### Requirement: Renaming meals
The page SHALL let someone rename a meal, and days that have it SHALL show the new name.

#### Scenario: Correct a name
- **WHEN** "Tacoes" is planned for Tuesday and is renamed "Tacos"
- **THEN** Tuesday shows "Tacos" within one minute

### Requirement: Removing meals
The page SHALL let someone remove a meal after confirming it, without changing dinners already planned.

#### Scenario: Remove a planned meal
- **WHEN** a meal planned for Friday is removed
- **THEN** Friday keeps it, and the display no longer offers it for other days

#### Scenario: Add it again
- **WHEN** someone adds a meal with the name of one removed earlier
- **THEN** it is offered again
