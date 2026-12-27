# Spec Delta

## Purpose

Lets the family set up chores and who does them from a phone, without typing on the wall display.

## ADDED Requirements

### Requirement: Chores section
The phone page SHALL have a section for chores, reachable from the other sections with one touch.

#### Scenario: Move between sections
- **WHEN** someone is looking at meals and touches Chores
- **THEN** the chores are shown

### Requirement: Adding and changing chores
The page SHALL let someone add a chore and change its name, person, schedule, part of the day and what happens when it is missed.

#### Scenario: Add a chore
- **WHEN** someone saves a new chore that is due today
- **THEN** it appears on the wall display within one minute

#### Scenario: Suggested handling of missed chores
- **WHEN** someone picks a daily schedule for a new chore
- **THEN** starting fresh is preselected, and carrying over is preselected for every other schedule

#### Scenario: Schedule in words
- **WHEN** someone sets a schedule
- **THEN** the page states it in words with the next date, such as "Every 2 weeks on Tuesday, next on January 5"

#### Scenario: No person chosen
- **WHEN** someone saves a chore without choosing a person
- **THEN** it is saved as a chore for anyone

#### Scenario: Schedule changed
- **WHEN** the schedule of an overdue chore is changed
- **THEN** the new schedule applies from today and the chore is no longer overdue

### Requirement: Removing chores
The page SHALL let someone remove a chore after confirming it.

#### Scenario: Remove
- **WHEN** someone confirms removing a chore
- **THEN** it leaves the wall display within one minute

### Requirement: Chores of a removed person
Removing a person SHALL keep their chores, for anyone to do.

#### Scenario: Remove a person with chores
- **WHEN** someone removes a person who has chores
- **THEN** the page says how many chores are affected before confirming
- **AND** those chores remain, with no person

### Requirement: Invalid entries
The hub SHALL reject invalid chores, and the page SHALL say what to correct without losing what was entered.

#### Scenario: No weekday chosen
- **WHEN** someone saves a weekly chore without choosing a weekday
- **THEN** nothing is saved and the page points to the weekdays
