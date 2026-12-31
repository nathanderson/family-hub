# family-members Specification

## Purpose

Records who is in the family and works out which events are whose, so that the display can show at a glance who something is for.

## Requirements

### Requirement: Managing people
The phone page SHALL let someone add, rename, recolor and remove people. No people SHALL be a valid state.

#### Scenario: Add a person
- **WHEN** someone adds Reese and picks a color
- **THEN** Reese is listed on the phone page in that color
- **AND** the wall display uses the name and color within one minute

#### Scenario: Rename a person
- **WHEN** someone corrects a person's name
- **THEN** the person's calendars stay linked
- **AND** events are matched against the new name

#### Scenario: No people
- **WHEN** no people have been added
- **THEN** the display shows every event with its calendar's name and a neutral bar

### Requirement: A color for each person
Each person SHALL have one of six named colors, and no two people SHALL have the same one. The list therefore holds at most six people.

#### Scenario: Color in use
- **WHEN** someone picks a color for a new person
- **THEN** the page offers only colors that nobody else has

#### Scenario: Taken in the meantime
- **WHEN** someone saves a color that another phone has just given to someone else
- **THEN** nothing is saved, and the page says whose color it is

#### Scenario: Six people
- **WHEN** six people are listed
- **THEN** the page says that the list is full instead of offering to add another

### Requirement: Invalid people
The hub SHALL reject a person without a name, with a name that is too long, or with the name of someone already listed, ignoring case. The page SHALL say what to correct without losing what was entered.

#### Scenario: Same name
- **WHEN** someone adds "reese" and Reese is already listed
- **THEN** nothing is saved, and the page says that Reese is already in the list

### Requirement: Removing a person
The page SHALL let someone remove a person after confirming it, and SHALL first name the calendars linked to that person.

#### Scenario: Person with a calendar
- **WHEN** someone confirms removing a person who has a linked calendar
- **THEN** the calendar is no longer linked and its events stay on the display
- **AND** those events belong to the people named in their titles, if any

### Requirement: Linking calendars to people
The phone page SHALL list the calendars with whose each one is, and let someone link each to one person or to nobody, when adding it or later. It SHALL NOT show calendar addresses.

#### Scenario: Link a calendar
- **WHEN** someone links the calendar "FCW Schedule" to Reese
- **THEN** within one minute the display shows all of its events as Reese's

#### Scenario: Link removed
- **WHEN** someone sets a linked calendar back to nobody
- **THEN** its events belong to the people named in their titles, if any

#### Scenario: Calendars reordered
- **WHEN** the calendars are put in a different order in the configuration file before the hub copies them
- **THEN** each stays linked to the same person

#### Scenario: Calendar renamed
- **WHEN** someone changes the name of a calendar that is linked to Reese
- **THEN** it stays linked to Reese

#### Scenario: Calendar removed and added again
- **WHEN** a linked calendar is removed and one with the same name is added later
- **THEN** the new one is linked only to whoever was chosen when adding it

#### Scenario: Person removed in the meantime
- **WHEN** someone links a calendar to a person whom another phone has just removed
- **THEN** nothing is saved, and the page says that the person is no longer in the list

#### Scenario: No people
- **WHEN** no people have been added
- **THEN** calendars can still be added, changed and removed, and the page says that they can be linked once there are people

#### Scenario: No calendars
- **WHEN** the list of calendars is empty
- **THEN** the page says so and offers to add one

### Requirement: Events of a linked calendar
Every event of a linked calendar SHALL belong to that calendar's person, whatever its title says.

#### Scenario: Title names someone else
- **WHEN** a calendar linked to Nathan has the event "Reese dentist"
- **THEN** the event is Nathan's and not Reese's

### Requirement: Events that name people
An event that is on no linked calendar SHALL belong to every person whose whole name appears in its title as separate words, ignoring case. An event that names nobody SHALL belong to nobody.

#### Scenario: One name
- **WHEN** a calendar that is not linked has the event "Reese FCW game"
- **THEN** the event is Reese's

#### Scenario: Several names
- **WHEN** the title is "Reese & Colby dentist"
- **THEN** the event is both Reese's and Colby's

#### Scenario: Possessive
- **WHEN** the title is "REESE'S recital" or "Reese’s recital"
- **THEN** the event is Reese's

#### Scenario: Name inside another word
- **WHEN** the title is "Noah's party" and Noa is in the family
- **THEN** the event is not Noa's

#### Scenario: Person added later
- **WHEN** someone adds Noa while the event "Noa swim" is already on the display
- **THEN** the event is shown as Noa's within one minute
