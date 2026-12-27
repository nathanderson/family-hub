# Spec Delta

## MODIFIED Requirements

### Requirement: Our Week screen
The Our Week screen SHALL show seven days on one screen without scrolling, starting with today, with each day's events in order.

#### Scenario: Seven days
- **WHEN** someone opens Our Week on a Friday
- **THEN** it shows Friday through the following Thursday, with Friday marked as today

#### Scenario: Day without events
- **WHEN** one of the seven days has no events
- **AND** no dinner is planned for it
- **THEN** the day still appears, with a note that nothing is planned

#### Scenario: Day with only a dinner
- **WHEN** a day has a dinner and no events
- **THEN** the day shows its dinner without a note that nothing is planned

#### Scenario: Day with only a dinner while a calendar is unavailable
- **WHEN** a day has a dinner and no events, but events could be missing because a calendar is unavailable
- **THEN** the day shows its dinner with a note that there are no events to show

#### Scenario: Usual week
- **WHEN** there is room for every event's details
- **THEN** each event shows its end time and place as well as its start time, title and calendar

#### Scenario: Busy week
- **WHEN** the details do not all fit
- **THEN** the busiest days change to one line for each event, with its start time, title and calendar
- **AND** no more days change than necessary

#### Scenario: More events than fit
- **WHEN** the events do not fit even with one line each
- **THEN** the fullest days show a count of the events they leave out
- **AND** today leaves out events that have ended before any others

#### Scenario: Midnight
- **WHEN** midnight passes
- **THEN** the week moves on to start with the new day, without waiting for new calendar data
