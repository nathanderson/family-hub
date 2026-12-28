# Spec Delta

## Purpose

Shows the family which chores are due today and lets anyone check them off on the wall display.

## ADDED Requirements

### Requirement: Chore schedules
The system SHALL support chores due every day, on chosen weekdays every one or more weeks, on a day of each month, or once on a date, using the household's time zone.

#### Scenario: Every other week
- **WHEN** recycling is due on Tuesdays every 2 weeks, starting on a given Tuesday
- **THEN** it is due that Tuesday and every second Tuesday after it, and not on those between

#### Scenario: Short month
- **WHEN** a chore is due on the 31st of each month and the month has 30 days
- **THEN** it is due on the 30th

#### Scenario: Not due
- **WHEN** a chore is not due today and is not overdue
- **THEN** the display does not list it

### Requirement: Taking turns
Several people SHALL be able to take turns with a chore, in an order that repeats. A turn SHALL last one time that the chore is due, a week, two weeks or a month. Weeks change on Sunday and months on the 1st, whether or not the chore was done.

#### Scenario: A week each
- **WHEN** Reese, Colby and Noa take turns feeding the dog every day, a week each
- **THEN** the display shows Reese's name for a week, Colby's from the next Sunday, Noa's from the Sunday after, and then Reese's again

#### Scenario: Every chore
- **WHEN** turns last one time and the chore is due every Tuesday
- **THEN** each Tuesday is the next person's

#### Scenario: Missed turn
- **WHEN** a chore that carries over was missed in Reese's turn and Colby's turn has started
- **THEN** the overdue chore stays Reese's until it is done
- **AND** the turns after that are the same as if it had been done on time

### Requirement: Part of the day
A chore SHALL optionally belong to the morning, afternoon or evening, and the display SHALL list chores in that order, followed by those for any time.

#### Scenario: Feeding the dog twice
- **WHEN** there is a morning chore and an evening chore for feeding the dog
- **THEN** both are listed, each with its part of the day, and are checked off separately

### Requirement: Chores on the home screen
The home screen SHALL list today's chores with those left to do first.

#### Scenario: More chores than fit
- **WHEN** there are more chores than fit
- **THEN** the home screen shows a count of the rest, and touching the count opens the Chores screen

#### Scenario: All done
- **WHEN** every chore for today is done
- **THEN** the home screen says so

#### Scenario: None due
- **WHEN** no chores are due today
- **THEN** the home screen says that there are no chores today

### Requirement: Chores screen
The display SHALL have a Chores screen, reached from the navigation bar, that lists every overdue chore and every chore due today, done or not.

#### Scenario: Open the Chores screen
- **WHEN** someone touches Chores in the navigation bar
- **THEN** all of today's chores are listed, and the list scrolls if it does not fit

#### Scenario: No chores yet
- **WHEN** no chores have been set up
- **THEN** the screen shows the address of the page for adding them

### Requirement: Chore presentation
Each listed chore SHALL show its name, whether it is done, its part of the day when set, and its person's name and color when it has one. For a chore with turns, that is the person whose turn it is.

#### Scenario: Chore for anyone
- **WHEN** a chore has no person
- **THEN** it is listed without a name

#### Scenario: Done chore
- **WHEN** a chore is done
- **THEN** it is marked by a check mark as well as by color, and stays listed until the day ends

### Requirement: Checking off a chore
Touching a chore on the display SHALL mark it done, and touching a done chore SHALL mark it as not done.

#### Scenario: Check off
- **WHEN** someone touches a chore that is not done
- **THEN** it shows as done immediately
- **AND** other open displays show it as done within one minute

#### Scenario: Touched by mistake
- **WHEN** someone touches a done chore
- **THEN** it returns to the list as not done

#### Scenario: Touched twice on two displays
- **WHEN** the same chore is marked done on two displays at nearly the same time
- **THEN** it is recorded as done, without an error

### Requirement: Completion not saved
The display SHALL NOT keep showing a change that the hub did not save.

#### Scenario: Hub unreachable
- **WHEN** someone touches a chore and the hub cannot be reached
- **THEN** the chore returns to its earlier state within 15 seconds, with a short message that the change was not saved

### Requirement: Missed chores
Each chore SHALL be set either to start fresh, so that a missed one is dropped when its day ends, or to carry over, so that it stays listed as overdue until done.

#### Scenario: Starts fresh
- **WHEN** feeding the dog is set to start fresh and was not checked off yesterday
- **THEN** today shows only today's chore

#### Scenario: Carries over
- **WHEN** taking out the trash is set to carry over, was due Tuesday and was not done
- **THEN** it is listed on Wednesday as overdue since Tuesday

#### Scenario: Missed more than once
- **WHEN** a chore that carries over has been missed several times
- **THEN** it is listed once, as overdue since the first missed day
- **AND** marking it done clears every missed day

### Requirement: Day change
The display SHALL move to the new day's chores at midnight in the household's time zone, without a reload or a touch.

#### Scenario: Midnight
- **WHEN** midnight passes
- **THEN** within one minute the display lists the new day's chores and drops chores done the day before

#### Scenario: Midnight while the hub is unreachable
- **WHEN** midnight passes and the display cannot reach the hub
- **THEN** the display does not present the previous day's chores as today's
