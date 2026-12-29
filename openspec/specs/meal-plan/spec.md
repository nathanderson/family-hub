# meal-plan Specification

## Purpose

Shows the family what is for dinner each day of the week, and lets anyone choose it at the wall display without typing.

## Requirements

### Requirement: Dinner on Our Week
Our Week SHALL show the dinner of each day that has one, in the same place within every day, and marked by more than color as a dinner instead of an event.

#### Scenario: Planned day
- **WHEN** tacos are planned for Tuesday
- **THEN** Tuesday on Our Week shows tacos as its dinner

#### Scenario: Day without a dinner
- **WHEN** no dinner is planned for a day
- **THEN** Our Week shows nothing about dinner on that day

#### Scenario: Busy week
- **WHEN** the week holds more events than fit
- **THEN** every planned dinner is still shown, and the week still fits on one screen without scrolling

#### Scenario: Long name
- **WHEN** a meal's name is too long for its line on Our Week
- **THEN** it is cut off with an ellipsis there, and shown in full on the opened day

### Requirement: Choosing a dinner
An opened day SHALL show its dinner, or that none is planned, and SHALL let someone choose one from the list of meals or change it, without typing.

#### Scenario: Choose
- **WHEN** someone opens Tuesday, touches its dinner and touches tacos
- **THEN** Tuesday is shown again with tacos as its dinner
- **AND** other open displays show it within one minute

#### Scenario: Change
- **WHEN** a day already has a dinner and someone touches it
- **THEN** the list opens with the current meal marked, and touching another replaces it

#### Scenario: Same meal twice
- **WHEN** someone chooses a meal that another day already has
- **THEN** both days have it

#### Scenario: Leave without choosing
- **WHEN** someone goes back from the list
- **THEN** the day's dinner is unchanged

#### Scenario: Full day
- **WHEN** a day has more events than fit
- **THEN** its dinner can be reached without scrolling

### Requirement: Clearing a dinner
The list SHALL let someone clear a day's dinner.

#### Scenario: Clear
- **WHEN** someone chooses to have no dinner planned for a day
- **THEN** the day no longer has a dinner, and the meal stays in the list

### Requirement: Finding a meal
The list to choose from SHALL show meals in alphabetical order.

#### Scenario: Long list
- **WHEN** there are more meals than fit on the screen
- **THEN** the list scrolls by touch, while the ways to go back and to clear the dinner stay in place

#### Scenario: No meals yet
- **WHEN** the list has no meals
- **THEN** the screen shows the address of the page for adding them

### Requirement: Choice not saved
The display SHALL NOT keep showing a dinner that the hub did not save.

#### Scenario: Hub unreachable
- **WHEN** someone chooses a dinner and the hub cannot be reached
- **THEN** the day returns to its earlier dinner within 15 seconds, with a short message that the change was not saved

#### Scenario: Meal removed meanwhile
- **WHEN** someone chooses a meal that was removed from the list a moment ago
- **THEN** the choice is not saved, the message says so, and the list no longer offers that meal

### Requirement: Dinners belong to dates
A dinner SHALL belong to one date in the household's time zone, and only dates shown on Our Week can be planned.

#### Scenario: Next week
- **WHEN** a week has passed since tacos were planned for a Tuesday
- **THEN** the new Tuesday has no dinner until someone chooses one

#### Scenario: Midnight while the hub is unreachable
- **WHEN** midnight passes and the display cannot reach the hub
- **THEN** each dinner stays with its own date as the week moves on

### Requirement: Dinner on the home screen
The home screen SHALL show today's dinner, when there is one, below today's events and above the tasks, marked by more than color as a dinner instead of an event.

#### Scenario: Dinner planned today
- **WHEN** tacos are planned for today
- **THEN** the home screen shows tacos as the dinner, below today's events

#### Scenario: No dinner today
- **WHEN** no dinner is planned for today, whether or not other days have one
- **THEN** the home screen shows nothing about dinner

#### Scenario: Nothing else on the calendar
- **WHEN** no events remain today and a dinner is planned
- **THEN** the home screen says there is nothing else today, and shows the dinner below that

#### Scenario: Busy day
- **WHEN** today has more events and tasks than fit
- **THEN** the dinner is still shown in full height, the hidden events and tasks are counted, and the home screen does not scroll

#### Scenario: Long name
- **WHEN** the meal's name is too long for its line
- **THEN** it is cut off with an ellipsis

#### Scenario: Dinner changed
- **WHEN** someone chooses, changes or clears today's dinner
- **THEN** the home screen shows the new state when it is next opened, and other open displays do within one minute

#### Scenario: Midnight
- **WHEN** midnight passes in the household's time zone
- **THEN** the home screen shows the new day's dinner, or nothing about dinner if it has none
