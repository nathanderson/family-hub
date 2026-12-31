# Spec Delta

## ADDED Requirements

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

## MODIFIED Requirements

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
