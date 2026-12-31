# family-calendar Specification

## Purpose

Combines the family's calendars into one view-only schedule on the wall, so that anyone can see what is happening today and over the coming week.

## Requirements

### Requirement: Calendar feeds
The hub SHALL read calendars in iCal format from the web addresses in its list of calendars, each with a name. Having no calendars SHALL be valid.

#### Scenario: Several calendars
- **WHEN** a Google calendar's secret address and a team's public feed are in the list
- **THEN** events from both appear together in one schedule

#### Scenario: Subscription address
- **WHEN** an address begins with `webcal://`
- **THEN** the hub reads it over a secure web connection

#### Scenario: No calendars
- **WHEN** the list is empty
- **THEN** the hub starts, and the display says that no calendars are set up and gives the address of the phone page

### Requirement: Invalid calendar settings
The hub SHALL refuse to start when calendars that it has yet to copy from its configuration file are invalid, and SHALL identify the calendar and the setting without printing its address.

#### Scenario: Same name twice
- **WHEN** two calendars to be copied have the same name, ignoring case
- **THEN** the hub exits with a message giving the name and saying that each calendar needs its own
- **AND** none are copied

#### Scenario: Unknown color
- **WHEN** a calendar still has a color, as earlier versions required, whether or not it was one on offer
- **THEN** the hub starts and ignores the color

### Requirement: Feed address privacy
The hub SHALL NOT include calendar feed addresses in anything it sends to displays or phones, or writes to its log. It MAY send the phone page the name of the site that an address is on.

#### Scenario: Feed fails
- **WHEN** a feed cannot be retrieved
- **THEN** the log names the calendar and the reason, but not the address

#### Scenario: Display requests data
- **WHEN** a display requests data from the hub
- **THEN** the response contains calendar names but no feed addresses

#### Scenario: Calendar opened for editing
- **WHEN** someone opens a saved calendar on the phone page
- **THEN** the page offers to replace its address, and neither shows nor receives the saved one

#### Scenario: Address refused
- **WHEN** an address that someone entered fails the check
- **THEN** neither the hub's answer nor its log contains the address

### Requirement: Limited event details
The hub SHALL send displays only each event's title, time, place, calendar and people.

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
The display SHALL show an event once when several calendars contain the same occurrence, using the calendar that comes first in the list. The event SHALL belong to the people of every linked calendar that contains it.

#### Scenario: Both parents invited
- **WHEN** two family members' calendars contain the same invitation
- **THEN** the event appears once

#### Scenario: Both calendars linked
- **WHEN** the same invitation is on a calendar linked to Nathan and on one linked to Lindsey
- **THEN** the event appears once, as both Nathan's and Lindsey's

#### Scenario: Only one calendar linked
- **WHEN** the invitation "Reese recital" is on a calendar linked to Nathan and on one that is not linked
- **THEN** the event appears once, as Nathan's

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
- **THEN** each event shows its end time and place as well as its start time, title and the colors of its people, or its calendar when it has no people

#### Scenario: Busy week
- **WHEN** the details do not all fit
- **THEN** the busiest days change to one line for each event, with its start time, title and the colors of its people, or its calendar when it has no people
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
Each listed event SHALL show its title, its time or "All day", and its people as colors. The home screen and a day in full SHALL name its people beside it, and Our Week SHALL name them in its legend. An event with no people SHALL show its calendar's name and a neutral color instead. It SHALL show its place, when it has one, wherever its details are shown. Where an event has a single line, a long title MAY take the place of the calendar's name or the word "Everyone".

#### Scenario: One person
- **WHEN** an event is Reese's
- **THEN** its bar has Reese's color
- **AND** on the home screen, Reese's name takes the place of the calendar's

#### Scenario: Several people
- **WHEN** an event is Reese's and Colby's and others are in the family
- **THEN** its bar is split evenly between their colors, in the order of the list of people
- **AND** on the home screen and on a day in full, both names are shown in that order

#### Scenario: Everyone
- **WHEN** an event belongs to every person in the list, and the list has at least three people
- **THEN** it has one neutral bar and the word "Everyone", on Our Week as well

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
- **WHEN** an event on one line has no room for both its title and its calendar's name
- **THEN** the title gets the whole line and the colors of its bar stay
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

### Requirement: Legend of people
Our Week SHALL show every person's name beside their color, in the order of the list of people, whenever there are people. The legend SHALL NOT need scrolling.

#### Scenario: Usual family
- **WHEN** someone opens Our Week and five people are listed
- **THEN** all five names are shown with their colors, each large enough to touch

#### Scenario: More than fits
- **WHEN** six people are listed, or names are too long to fit side by side
- **THEN** every person is still in the legend, and the longest names are cut off with an ellipsis

#### Scenario: No people
- **WHEN** no people have been added
- **THEN** there is no legend

#### Scenario: Notice
- **WHEN** Our Week shows a notice, such as that the hub cannot be reached
- **THEN** both the notice and the legend are shown in full, and all seven days still fit

### Requirement: One person's events
Touching a person in the legend SHALL show only the events that belong to them, on Our Week and on a day opened from it. The person SHALL be marked by more than color, and dinners SHALL stay.

#### Scenario: Show one person
- **WHEN** someone touches Reese in the legend
- **THEN** Our Week shows Reese's events, including those shared with others and those for everyone
- **AND** no other events, including those that belong to nobody

#### Scenario: Room for details
- **WHEN** one person's events leave more room than the whole family's
- **THEN** days are fitted anew, so that events regain their end times and places, and counts of hidden events include only that person's

#### Scenario: Day without that person's events
- **WHEN** Reese's events are shown and Reese has none on Tuesday
- **THEN** Tuesday says that there is nothing for Reese, and still shows its dinner

#### Scenario: Calendar unavailable
- **WHEN** Reese's events are shown, Reese has none on Tuesday, and events could be missing because a calendar is unavailable
- **THEN** Tuesday says that there are no events to show, and not that there is nothing for Reese

#### Scenario: Open a day
- **WHEN** someone opens Saturday while Reese's events are shown
- **THEN** Saturday lists only Reese's events, with Reese still marked in the legend
- **AND** going back to the week keeps showing Reese's events

#### Scenario: Someone else
- **WHEN** someone touches Colby while Reese's events are shown
- **THEN** Colby's events are shown instead

### Requirement: Return to everyone's events
The display SHALL show everyone's events again when the marked person is touched, when Our Week is left for another screen, and when that person is removed from the list.

#### Scenario: Touch again
- **WHEN** someone touches Reese while Reese's events are shown
- **THEN** all events are shown

#### Scenario: Left alone
- **WHEN** nobody touches the display for 2 minutes while one person's events are shown
- **THEN** the home screen is shown with everyone's events
- **AND** Our Week shows all events when it is next opened

### Requirement: Managing calendars
The phone page SHALL let someone add a calendar, change its name, person or address, and remove it. New calendars SHALL go to the end of the list.

#### Scenario: Add a calendar
- **WHEN** someone adds a calendar with a name and an address that leads to a calendar
- **THEN** it is listed on the phone page
- **AND** the wall display shows its events within one minute, without a restart of the hub

#### Scenario: Rename a calendar
- **WHEN** someone changes only a calendar's name
- **THEN** the display uses the new name within one minute, and its events stay visible
- **AND** the name is saved even if the calendar's source cannot be reached

#### Scenario: Replace an address
- **WHEN** someone gives a calendar another address that leads to a calendar
- **THEN** the display shows the events from the new address in place of the earlier ones within one minute
- **AND** the calendar keeps its name, person and place in the list

#### Scenario: Restart
- **WHEN** the hub restarts after calendars were added, changed or removed
- **THEN** the list is as the family left it

### Requirement: Removing a calendar
The phone page SHALL let someone remove a calendar after confirming it.

#### Scenario: Confirmed
- **WHEN** someone confirms removing a calendar
- **THEN** its events leave the display within one minute, except those that are also on another calendar
- **AND** the hub stops requesting its address

#### Scenario: Not confirmed
- **WHEN** someone chooses to remove a calendar and then to keep it
- **THEN** nothing changes

#### Scenario: Last one
- **WHEN** the last calendar is removed
- **THEN** the display and the phone page say that no calendars are set up

### Requirement: Valid calendar entries
The hub SHALL reject a calendar without a name, with a name longer than 40 characters, or with the name of another calendar, ignoring case. The page SHALL say what to correct without losing what was entered.

#### Scenario: Name in use
- **WHEN** someone adds "family" and a calendar named Family is in the list
- **THEN** nothing is saved, and the page says that Family is already in the list

#### Scenario: Taken in the meantime
- **WHEN** another phone saves a calendar with the same name while an address is being checked
- **THEN** only the first is saved, and the page says that the name is already in the list

### Requirement: Checked addresses
The hub SHALL retrieve a new or replaced address before saving it, and SHALL save it only if it returns a calendar. The page SHALL give the reason if it does not.

#### Scenario: Not a calendar
- **WHEN** someone enters the address of an ordinary web page
- **THEN** nothing is saved, and the page says that the address does not lead to a calendar and where to find one that does

#### Scenario: No answer
- **WHEN** the address does not answer within 20 seconds
- **THEN** nothing is saved, and the page says that the calendar did not answer, and not that the hub cannot be reached

#### Scenario: Replacement does not work
- **WHEN** someone replaces a calendar's address with one that fails the check
- **THEN** the calendar keeps its earlier address and events

#### Scenario: Empty calendar
- **WHEN** the address returns a calendar without events
- **THEN** it can be saved

### Requirement: Recognizing calendars
The phone page SHALL show, for the calendar being edited, the site that its address is on and the name that its feed gives itself, if it has one. It SHALL leave out a feed name that contains an email address.

#### Scenario: Two Google calendars
- **WHEN** two calendars are on `calendar.google.com` and their feeds are named "Anderson Family Calendar" and "Nathan Tennis"
- **THEN** each shows its own feed name along with the site

#### Scenario: Feed without a name
- **WHEN** a feed does not name itself, or has not been retrieved since the hub started
- **THEN** only the site is shown

#### Scenario: Feed named after an account
- **WHEN** a feed's name is an email address
- **THEN** only the site is shown

### Requirement: Suggested name
When someone adds a calendar, the page SHALL offer the feed's own name as the calendar's name, to be changed or accepted before saving. A feed's name SHALL NOT change the name of a calendar that is already saved.

#### Scenario: Accept the suggestion
- **WHEN** someone enters the address of a feed named "GU19 NAL"
- **THEN** the page fills in "GU19 NAL" as the name before anything is saved

#### Scenario: No suggestion
- **WHEN** the feed has no name that can be shown
- **THEN** the name is left empty for the person to enter

#### Scenario: Name already entered
- **WHEN** someone has typed a name before the address is checked
- **THEN** the page keeps what they typed

### Requirement: Calendars from the configuration file
The hub SHALL copy the calendars in its configuration file into the list once, with their order and their links to people. After that it SHALL ignore calendars in the file, and SHALL never change the file.

#### Scenario: First start
- **WHEN** a hub with five configured calendars, some linked to people, first starts with this version
- **THEN** the same five are listed in the same order with the same links, without anyone doing anything

#### Scenario: Removed calendar stays removed
- **WHEN** someone removes a copied calendar on the phone page and the hub restarts
- **THEN** it is not copied again

#### Scenario: File changed later
- **WHEN** calendars in the file are changed, made invalid or deleted after they were copied
- **THEN** the hub starts, and its list of calendars stays as it was

#### Scenario: Copying fails
- **WHEN** the hub stops while it is copying
- **THEN** it copies all of them the next time it starts, and none twice
