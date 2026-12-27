# family-calendar Specification

## Purpose

Combines the family's calendars into one view-only schedule on the wall, so that anyone can see what is happening today and over the coming week.

## Requirements

### Requirement: Calendar feeds
The hub SHALL read calendars in iCal format from the web addresses in its configuration file, each with a name and a color. Having no calendars configured SHALL be valid.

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

#### Scenario: Unknown color
- **WHEN** a calendar has a color that is not on offer
- **THEN** the hub exits with a message naming the calendar and listing the available colors

### Requirement: Feed address privacy
The hub SHALL NOT include calendar feed addresses in anything it sends to displays or writes to its log.

#### Scenario: Feed fails
- **WHEN** a feed cannot be retrieved
- **THEN** the log names the calendar and the reason, but not the address

#### Scenario: Display requests data
- **WHEN** a display requests data from the hub
- **THEN** the response contains calendar names and colors but no feed addresses

### Requirement: Limited event details
The hub SHALL send displays only each event's title, time, place and calendar.

#### Scenario: Event with notes and guests
- **WHEN** an event has a description, guests or attachments
- **THEN** none of them is sent to displays

### Requirement: Correct event times
The hub SHALL show each event at its actual time in the household's time zone.

#### Scenario: Event in another time zone
- **WHEN** a game is set for 6:00 PM Central time and the household is on Eastern time
- **THEN** it is shown at 7:00 PM

#### Scenario: Event with no time zone
- **WHEN** a feed gives an event a time without a time zone
- **THEN** the time is shown as written

#### Scenario: Time zone named but not defined
- **WHEN** a feed names a standard time zone without including its definition
- **THEN** the event is still shown at the right time

### Requirement: Repeating events
The hub SHALL show every occurrence of a repeating event, including changes made to single occurrences.

#### Scenario: One occurrence moved
- **WHEN** one week's practice is moved to another day
- **THEN** it appears at its new time and not at its usual one

#### Scenario: One occurrence cancelled
- **WHEN** one week's practice is deleted or marked as cancelled
- **THEN** it does not appear that week, and other weeks are unaffected

#### Scenario: Across a daylight saving change
- **WHEN** a weekly 4:00 PM event continues past a daylight saving change
- **THEN** it is still shown at 4:00 PM

### Requirement: Same event on several calendars
The display SHALL show an event once when several calendars contain the same occurrence, using the calendar listed first in the configuration.

#### Scenario: Both parents invited
- **WHEN** two family members' calendars contain the same invitation
- **THEN** the event appears once

### Requirement: Today on the home screen
The home screen SHALL list today's events that have not ended: all-day events first, then the others by start time.

#### Scenario: Event ends
- **WHEN** an event's end time passes
- **THEN** it leaves the home screen's list within one minute

#### Scenario: Nothing left
- **WHEN** no events remain today
- **THEN** the home screen says there is nothing else today

#### Scenario: More events than fit
- **WHEN** today has more events than fit
- **THEN** the earliest are shown with a count of the rest
- **AND** touching the count opens today in full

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

### Requirement: Legible up close
The Our Week screen SHALL render its information at 24 CSS pixels or larger, because it is read by someone standing at the display.

#### Scenario: Text sizes
- **WHEN** Our Week is shown in a 1080 x 1920 or 1080 x 1800 viewport
- **THEN** every event title is at least 28 CSS pixels and all other information at least 24

### Requirement: One day in full
Touching a day on Our Week SHALL open that day with all its events, their full titles and their places.

#### Scenario: Open a day
- **WHEN** someone touches anywhere on Saturday
- **THEN** all of Saturday's events are listed with nothing cut off
- **AND** one touch leads back to the week

#### Scenario: Full day
- **WHEN** the day holds more than fits on the screen
- **THEN** its list can be scrolled by touch

#### Scenario: Day passes while open
- **WHEN** midnight passes while the day that ended is open
- **THEN** the week is shown instead

### Requirement: Event presentation
Each listed event SHALL show its title, its time or "All day", and its calendar as both a color and a name. It SHALL show its place, when it has one, wherever its details are shown. Where an event has a single line, a long title MAY take the place of the calendar's name.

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
- **WHEN** an event on one line has no room for both its title and its calendar's name
- **THEN** the title gets the whole line and the calendar's color stays
- **AND** the day in full shows the name

### Requirement: Calendar refresh
The hub SHALL refresh each calendar at least every 15 minutes while its source is reachable, regardless of how many displays are open.

#### Scenario: Event added on a phone
- **WHEN** a calendar's source includes a new event in its feed
- **THEN** the display shows it within 17 minutes without user action

### Requirement: Calendar failures
The display SHALL keep showing a calendar's last retrieved events when it cannot be refreshed, and SHALL name the calendar once it has gone 2 hours without a successful refresh.

#### Scenario: One feed fails
- **WHEN** one calendar's source is unreachable and the others work
- **THEN** the others keep updating and all events stay visible

#### Scenario: Long failure
- **WHEN** a calendar has not been refreshed for more than 2 hours
- **THEN** Our Week names it and says when it was last updated
- **AND** the home screen shows a short notice

#### Scenario: Never retrieved
- **WHEN** a calendar has not been retrieved since the hub started
- **THEN** the display names it as unavailable and does not claim that the day is empty

#### Scenario: Display loses the hub
- **WHEN** the display cannot reach the hub for a day
- **THEN** it still shows the events it had already received for the days now on screen
