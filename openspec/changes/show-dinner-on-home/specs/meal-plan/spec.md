# Spec Delta

## ADDED Requirements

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
