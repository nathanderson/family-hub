# Tasks

## 1. Design

- [x] 1.1 Add task rows (to do, done, overdue, with and without a person) and the phone page's schedule controls to the design system; verify contrast is at least 4.5:1 for text, done and overdue are distinguishable without color, and task rows are at least 72 px high
- [x] 1.2 Design the home screen with events and tasks (usual, busy, all done, none due), the Tasks screen (usual, overdue, none set up, change not saved, unavailable) and the phone page (task list, task form, errors); verify the owner has approved them, with the home screen viewed on the frame if it is available

## 2. Schedules and storage

- [x] 2.1 Implement schedules and overdue rules as pure functions over calendar dates; verify unit tests cover every schedule type, every second week across a new year, short months, a leap day, several missed days, and a changed schedule
- [x] 2.2 Add tasks and completions to the store with a schema upgrade; verify tests cover upgrading a file that holds meals, dinners, people and calendar links without losing them, removing a task, and removing a person who has tasks

- [x] 2.3 Add turns to the rules, the storage and the API; verify tests cover each length of turn, every schedule passing nobody by, a missed turn, changes that must keep the turns, and removing people until one and none are left

## 3. Hub API

- [x] 3.1 Add tasks to `/api/state` and the completion endpoints; verify tests cover repeated requests, undo, clearing several missed days, and dates that are not listed
- [x] 3.2 Add the endpoints for managing tasks with shared validation; verify tests cover each invalid entry and that the error names its field and that requests from other websites are refused

## 4. Display

- [x] 4.1 Show tasks on the home screen and add the Tasks screen and its navigation destination; verify component tests cover each designed state and that screenshots match the designs
- [x] 4.2 Implement checking off with the feedback and reverting that dinners use; verify tests cover success, failure, undo and quick repeated touches on several tasks
- [x] 4.3 Handle the day change with and without the hub; verify tests cover midnight in both cases
- [x] 4.4 Extend the browser tests to all three screens; verify a busy day fits at 1080 x 1920 and 1080 x 1800, with minimum text sizes and 72 px touch targets

## 5. Phone page

- [x] 5.1 Add the Tasks section to the phone page; verify tests cover reaching it from the other sections and opening it by its address
- [x] 5.2 Build the task list and form, with the schedule in words and suggested handling of missed tasks, and with taking turns; verify component tests cover adding with and without a person, with turns and their order, the lengths offered for each schedule, changing, removing, validation messages, and keeping entries when a save fails
- [x] 5.3 Say how many tasks are affected when removing a person; verify component tests cover a person with tasks, with none, with turns, and with both tasks and linked calendars
- [x] 5.4 Verify the page in browser tests at 360 and 430 px wide, with touch and with a keyboard only, and that a task added there appears on the display
- [x] 5.5 Add tasks to the phone page section of `docs/setup.md`, and say in "Updating" what the first version with tasks changes; verify going back to the version before with the copy that `npm run deploy` makes

## 6. Integration checks

- [x] 6.1 Run `npm run check` with outside network access blocked; verify everything passes
- [ ] 6.2 Set up the family's real tasks from a phone and use the frame for a week (needs the owner); verify the days, overdue tasks and touch behave as expected

## 7. After the first use

- [x] 7.1 Rename chores to tasks in the screens, code, API and stored data; verify a test upgrades data with chores, turns and completions, and that a copy of the family's data upgrades without losses
- [x] 7.2 Add tasks without a due date, and leave finished one-time tasks out of the phone page; verify tests cover listing, checking off, undoing, the next day, and the phone form
- [x] 7.3 Offer days of the week as a choice of when a task is due; verify a test sets up a task for Sunday evenings with turns, and browser tests pass at both phone widths
- [ ] 7.4 Update the design system and the screen designs to say tasks

## Workflow follow-up

- Implement and archive `add-family-calendar`, `add-meal-plan` and then `add-family-members` first. This change uses the navigation bar and home layout of the first, the storage and phone page of the second, and the people and phone page sections of the third.
