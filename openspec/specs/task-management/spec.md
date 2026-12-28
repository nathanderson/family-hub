# task-management Specification

## Purpose

Lets the family set up tasks and who does them from a phone, without typing on the wall display.

## Requirements

### Requirement: Tasks section
The phone page SHALL have a section for tasks, reachable from the other sections with one touch.

#### Scenario: Move between sections
- **WHEN** someone is looking at meals and touches Tasks
- **THEN** the tasks are shown

### Requirement: Adding and changing tasks
The page SHALL let someone add a task and change its name, person or people who take turns, schedule, part of the day and what happens when it is missed.

#### Scenario: Add a task
- **WHEN** someone saves a new task that is due today
- **THEN** it appears on the wall display within one minute

#### Scenario: No due date chosen
- **WHEN** someone adds a task with only a name
- **THEN** it is saved for anyone, without a due date

#### Scenario: Days of the week
- **WHEN** someone chooses when a task is due
- **THEN** days of the week are one of the choices, and choosing it shows the seven days

#### Scenario: Suggested handling of missed tasks
- **WHEN** someone picks a daily schedule for a new task
- **THEN** starting fresh is preselected, and carrying over is preselected for every other schedule with a date

#### Scenario: Schedule in words
- **WHEN** someone sets a schedule
- **THEN** the page states it in words with the next date, such as "Every 2 weeks on Tuesday, next on January 5"

#### Scenario: No person chosen
- **WHEN** someone saves a task without choosing a person
- **THEN** it is saved as a task for anyone

#### Scenario: Schedule changed
- **WHEN** the schedule of an overdue task is changed
- **THEN** the new schedule applies from today and the task is no longer overdue

### Requirement: Setting up turns
The page SHALL let someone choose at least two people to take turns, their order, and how long a turn lasts. It SHALL offer only lengths with which nobody is passed by.

#### Scenario: Choose who takes turns
- **WHEN** someone chooses Take turns and touches Reese, Colby and Noa
- **THEN** they are numbered in that order, and the page states the turns in words, starting with Reese

#### Scenario: Task every two weeks
- **WHEN** a task is due every 2 weeks
- **THEN** weekly turns are not offered, because with two people every turn would fall to the same one

#### Scenario: Only one person
- **WHEN** someone saves a task with turns and only one person
- **THEN** nothing is saved and the page points to the people

#### Scenario: Something else changes
- **WHEN** someone changes only the name of a task with turns
- **THEN** whose turn it is stays the same

### Requirement: Finished tasks
The page SHALL stop listing a task that does not repeat on the day after it was done or dropped.

#### Scenario: Done yesterday
- **WHEN** a task without a due date was marked done yesterday
- **THEN** neither the page nor the display lists it

### Requirement: Removing tasks
The page SHALL let someone remove a task after confirming it.

#### Scenario: Remove
- **WHEN** someone confirms removing a task
- **THEN** it leaves the wall display within one minute

### Requirement: Tasks of a removed person
Removing a person SHALL keep their tasks, for anyone to do. Tasks with turns SHALL go on with the others.

#### Scenario: Remove a person with tasks
- **WHEN** someone removes a person who has tasks
- **THEN** the page says how many tasks are affected before confirming
- **AND** those tasks remain, with no person

#### Scenario: Remove a person who takes turns
- **WHEN** someone removes Noa, who takes turns with Reese and Colby
- **THEN** Reese and Colby go on taking turns, and whose turn it is changes only if it was Noa's

#### Scenario: One person left
- **WHEN** only one person is left of those who took turns
- **THEN** the task is that person's, without turns

### Requirement: Invalid entries
The hub SHALL reject invalid tasks, and the page SHALL say what to correct without losing what was entered.

#### Scenario: No weekday chosen
- **WHEN** someone saves a weekly task without choosing a weekday
- **THEN** nothing is saved and the page points to the weekdays
