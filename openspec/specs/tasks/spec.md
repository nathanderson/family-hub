# tasks Specification

## Purpose

Shows the family what there is to do, both what is due today and what has no due date, and lets anyone check it off on the wall display.

## Requirements

### Requirement: Task schedules
The system SHALL support tasks due every day, on chosen weekdays every one or more weeks, on a day of each month, once on a date, or without a due date, using the household's time zone.

#### Scenario: Sunday evenings
- **WHEN** taking out the trash is due every Sunday in the evening, and Reese, Colby and Noa take turns
- **THEN** each Sunday lists it for the evening, with the next person's name

#### Scenario: Every other week
- **WHEN** recycling is due on Tuesdays every 2 weeks, starting on a given Tuesday
- **THEN** it is due that Tuesday and every second Tuesday after it, and not on those between

#### Scenario: Short month
- **WHEN** a task is due on the 31st of each month and the month has 30 days
- **THEN** it is due on the 30th

#### Scenario: Not due
- **WHEN** a task is not due today and is not overdue
- **THEN** the display does not list it

### Requirement: Tasks without a due date
A task without a due date SHALL be listed every day until it is done, and SHALL NOT become overdue. Such a task has no part of the day and no turns.

#### Scenario: Not done for a while
- **WHEN** fixing the gate has no due date and was added two weeks ago
- **THEN** the display lists it, not as overdue, after the other tasks that are left to do today

#### Scenario: Done
- **WHEN** a task without a due date is marked done
- **THEN** it stays listed as done until the day ends, and is not listed after that

### Requirement: Taking turns
Several people SHALL be able to take turns with a task, in an order that repeats. A turn SHALL last one time that the task is due, a week, two weeks or a month. Weeks change on Sunday and months on the 1st, whether or not the task was done.

#### Scenario: A week each
- **WHEN** Reese, Colby and Noa take turns feeding the dog every day, a week each
- **THEN** the display shows Reese's name for a week, Colby's from the next Sunday, Noa's from the Sunday after, and then Reese's again

#### Scenario: Every time
- **WHEN** turns last one time and the task is due every Tuesday
- **THEN** each Tuesday is the next person's

#### Scenario: Missed turn
- **WHEN** a task that carries over was missed in Reese's turn and Colby's turn has started
- **THEN** the overdue task stays Reese's until it is done
- **AND** the turns after that are the same as if it had been done on time

### Requirement: Part of the day
A task SHALL optionally belong to the morning, afternoon or evening, and the display SHALL list tasks in that order, followed by those for any time, and then those without a due date.

#### Scenario: Feeding the dog twice
- **WHEN** there is a morning task and an evening task for feeding the dog
- **THEN** both are listed, each with its part of the day, and are checked off separately

### Requirement: Tasks on the home screen
The home screen SHALL list today's tasks with those left to do first.

#### Scenario: More tasks than fit
- **WHEN** there are more tasks than fit
- **THEN** the home screen shows a count of the rest, and touching the count opens the Tasks screen

#### Scenario: All done
- **WHEN** every task for today is done
- **THEN** the home screen says so

#### Scenario: None due
- **WHEN** no tasks are due today
- **THEN** the home screen says that there are no tasks today

### Requirement: Tasks screen
The display SHALL have a Tasks screen, reached from the navigation bar, that lists every overdue task, every task due today and every task without a due date, done or not.

#### Scenario: Open the Tasks screen
- **WHEN** someone touches Tasks in the navigation bar
- **THEN** all of today's tasks are listed, and the list scrolls if it does not fit

#### Scenario: No tasks yet
- **WHEN** no tasks have been set up
- **THEN** the screen shows the address of the page for adding them

### Requirement: Task presentation
Each listed task SHALL show its name, whether it is done, its part of the day when set, and its person's name and color when it has one. For a task with turns, that is the person whose turn it is.

#### Scenario: Task for anyone
- **WHEN** a task has no person
- **THEN** it is listed without a name

#### Scenario: Done task
- **WHEN** a task is done
- **THEN** it is marked by a check mark as well as by color, and stays listed until the day ends

### Requirement: Checking off a task
Touching a task on the display SHALL mark it done, and touching a done task SHALL mark it as not done.

#### Scenario: Check off
- **WHEN** someone touches a task that is not done
- **THEN** it shows as done immediately
- **AND** other open displays show it as done within one minute

#### Scenario: Touched by mistake
- **WHEN** someone touches a done task
- **THEN** it returns to the list as not done

#### Scenario: Touched twice on two displays
- **WHEN** the same task is marked done on two displays at nearly the same time
- **THEN** it is recorded as done, without an error

### Requirement: Completion not saved
The display SHALL NOT keep showing a change that the hub did not save.

#### Scenario: Hub unreachable
- **WHEN** someone touches a task and the hub cannot be reached
- **THEN** the task returns to its earlier state within 15 seconds, with a short message that the change was not saved

### Requirement: Missed tasks
Each task SHALL be set either to start fresh, so that a missed one is dropped when its day ends, or to carry over, so that it stays listed as overdue until done.

#### Scenario: Starts fresh
- **WHEN** feeding the dog is set to start fresh and was not checked off yesterday
- **THEN** today shows only today's task

#### Scenario: Carries over
- **WHEN** taking out the trash is set to carry over, was due Tuesday and was not done
- **THEN** it is listed on Wednesday as overdue since Tuesday

#### Scenario: Missed more than once
- **WHEN** a task that carries over has been missed several times
- **THEN** it is listed once, as overdue since the first missed day
- **AND** marking it done clears every missed day

### Requirement: Day change
The display SHALL move to the new day's tasks at midnight in the household's time zone, without a reload or a touch.

#### Scenario: Midnight
- **WHEN** midnight passes
- **THEN** within one minute the display lists the new day's tasks and drops tasks done the day before

#### Scenario: Midnight while the hub is unreachable
- **WHEN** midnight passes and the display cannot reach the hub
- **THEN** the display does not present the previous day's tasks as today's
