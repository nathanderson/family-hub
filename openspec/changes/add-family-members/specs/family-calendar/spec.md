# Spec Delta

## MODIFIED Requirements

### Requirement: Calendar feeds
The hub SHALL read calendars in iCal format from the web addresses in its configuration file, each with a name. Having no calendars configured SHALL be valid.

#### Scenario: Several calendars
- **WHEN** a Google calendar's secret address and a team's public feed are configured
- **THEN** events from both appear together in one schedule

#### Scenario: Subscription address
- **WHEN** a configured address begins with `webcal://`
- **THEN** the hub reads it over a secure web connection

#### Scenario: No calendars
- **WHEN** no calendars are configured
- **THEN** the hub starts, and the display says that no calendars are set up

### Requirement: Invalid calendar settings
The hub SHALL refuse to start when a calendar's settings are invalid, and SHALL identify the calendar and the setting without printing its address.

#### Scenario: Same name twice
- **WHEN** two calendars have the same name, ignoring case
- **THEN** the hub exits with a message giving the name and saying that each calendar needs its own

#### Scenario: Unknown color
- **WHEN** a calendar still has a color, as earlier versions required, whether or not it was one on offer
- **THEN** the hub starts and ignores the color

### Requirement: Feed address privacy
The hub SHALL NOT include calendar feed addresses in anything it sends to displays or writes to its log.

#### Scenario: Feed fails
- **WHEN** a feed cannot be retrieved
- **THEN** the log names the calendar and the reason, but not the address

#### Scenario: Display requests data
- **WHEN** a display requests data from the hub
- **THEN** the response contains calendar names but no feed addresses

### Requirement: Limited event details
The hub SHALL send displays only each event's title, time, place, calendar and people.

#### Scenario: Event with notes and guests
- **WHEN** an event has a description, guests or attachments
- **THEN** none of them is sent to displays

### Requirement: Same event on several calendars
The display SHALL show an event once when several calendars contain the same occurrence, using the calendar listed first in the configuration. The event SHALL belong to the people of every linked calendar that contains it.

#### Scenario: Both parents invited
- **WHEN** two family members' calendars contain the same invitation
- **THEN** the event appears once

#### Scenario: Both calendars linked
- **WHEN** the same invitation is on a calendar linked to Nathan and on one linked to Lindsey
- **THEN** the event appears once, as both Nathan's and Lindsey's

#### Scenario: Only one calendar linked
- **WHEN** the invitation "Reese recital" is on a calendar linked to Nathan and on one that is not linked
- **THEN** the event appears once, as Nathan's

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
- **THEN** each event shows its end time and place as well as its start time, title and people, or its calendar when it has no people

#### Scenario: Busy week
- **WHEN** the details do not all fit
- **THEN** the busiest days change to one line for each event, with its start time, title and people, or its calendar when it has no people
- **AND** no more days change than necessary

#### Scenario: More events than fit
- **WHEN** the events do not fit even with one line each
- **THEN** the fullest days show a count of the events they leave out
- **AND** today leaves out events that have ended before any others

#### Scenario: Midnight
- **WHEN** midnight passes
- **THEN** the week moves on to start with the new day, without waiting for new calendar data

### Requirement: Event presentation
Each listed event SHALL show its title, its time or "All day", and its people as both colors and names. An event with no people SHALL show its calendar's name and a neutral color instead. It SHALL show its place, when it has one, wherever its details are shown. Where an event has a single line, a long title MAY take the place of these names.

#### Scenario: One person
- **WHEN** an event is Reese's
- **THEN** its bar has Reese's color, and Reese's name takes the place of the calendar's

#### Scenario: Several people
- **WHEN** an event is Reese's and Colby's and others are in the family
- **THEN** its bar is split evenly between their colors, and both names are shown, in the order of the list of people

#### Scenario: Everyone
- **WHEN** an event belongs to every person in the list, and the list has at least three people
- **THEN** it has one neutral bar and the word "Everyone" in place of the names

#### Scenario: Nobody
- **WHEN** an event belongs to nobody
- **THEN** it has a neutral bar, distinct from the one for everyone, and its calendar's name

#### Scenario: Day in full
- **WHEN** an event with people is listed on a day in full
- **THEN** its calendar's name is shown as well as its people

#### Scenario: Event over several days
- **WHEN** an event spans several days
- **THEN** it appears on each day it covers

#### Scenario: Overnight event
- **WHEN** an event runs from 10:00 PM to 6:00 AM
- **THEN** the first day shows when it starts and the second shows when it ends

#### Scenario: Long title
- **WHEN** a title on the home screen or Our Week is too long for its space
- **THEN** it is cut off with an ellipsis and does not push other content off the screen

#### Scenario: Long title on a single line
- **WHEN** an event on one line has no room for both its title and the names of its people or calendar
- **THEN** the title gets the whole line and the colors of its bar stay
- **AND** the day in full shows the names
