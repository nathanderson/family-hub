# Spec Delta

## MODIFIED Requirements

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
