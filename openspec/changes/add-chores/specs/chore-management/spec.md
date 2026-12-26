# Spec Delta

## Purpose

Lets the family set up chores and the people who do them from a phone, without typing on the wall display.

## ADDED Requirements

### Requirement: Phone page
The hub SHALL serve a page for managing chores and people, usable on a phone on the home network without a sign-in.

#### Scenario: Open on a phone
- **WHEN** someone opens the page on a phone 360 CSS pixels wide
- **THEN** every function is usable without zooming or scrolling sideways

#### Scenario: Not on the wall
- **WHEN** someone uses the wall display
- **THEN** nothing on it leads to the management page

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

#### Scenario: Schedule changed
- **WHEN** the schedule of an overdue chore is changed
- **THEN** the new schedule applies from today and the chore is no longer overdue

### Requirement: Removing chores
The page SHALL let someone remove a chore after confirming it.

#### Scenario: Remove
- **WHEN** someone confirms removing a chore
- **THEN** it leaves the wall display within one minute

### Requirement: Managing people
The page SHALL let someone add, rename, recolor and remove people.

#### Scenario: Remove a person with chores
- **WHEN** someone removes a person who has chores
- **THEN** the page says how many chores are affected before confirming
- **AND** those chores remain, for anyone to do

### Requirement: Invalid entries
The hub SHALL reject invalid chores and people, and the page SHALL say what to correct without losing what was entered.

#### Scenario: No weekday chosen
- **WHEN** someone saves a weekly chore without choosing a weekday
- **THEN** nothing is saved and the page points to the weekdays

#### Scenario: Hub unreachable
- **WHEN** someone saves and the hub cannot be reached
- **THEN** the page says it was not saved and keeps the entries

### Requirement: Changes only from the hub's own pages
The hub SHALL refuse requests to change data that come from other websites.

#### Scenario: Another website
- **WHEN** a website open on a device in the home sends the hub a request to change a chore
- **THEN** the hub refuses it and nothing changes
