# Tasks

## 1. Design

- [ ] 1.1 Add chore rows (to do, done, overdue, with and without a person) and phone form controls to the design system; verify contrast is at least 4.5:1 for text, done and overdue are distinguishable without color, and chore rows are at least 72 px high
- [ ] 1.2 Design the home screen with events and chores (usual, busy, all done, none due), the Chores screen (usual, overdue, none set up, change not saved, unavailable) and the phone page (chore list, chore form, people, errors); verify the owner has approved them, with the home screen viewed on the frame if it is available

## 2. Schedules and storage

- [ ] 2.1 Implement schedules and overdue rules as pure functions over calendar dates; verify unit tests cover every schedule type, every second week across a new year, short months, a leap day, several missed days, and a changed schedule
- [ ] 2.2 Implement the SQLite store with versioned upgrades and the `data` folder ignored by Git; verify tests cover data surviving a reopen, removing a person or chore, and an unreadable file stopping the hub without being changed
- [ ] 2.3 Verify durability with a test that checks off a chore, kills the hub process with `SIGKILL`, restarts it and finds the chore still done

## 3. Hub API

- [ ] 3.1 Refuse changes from other websites and unexpected host names; verify tests cover a matching origin, another origin, no origin, and a foreign host name
- [ ] 3.2 Add chores to `/api/state` and the completion endpoints; verify tests cover repeated requests, undo, clearing several missed days, and dates that are not listed
- [ ] 3.3 Add the management endpoints with shared validation; verify tests cover each invalid entry and that the error names its field

## 4. Display

- [ ] 4.1 Show chores on the home screen and add the Chores screen and its navigation destination; verify component tests cover each designed state and that screenshots match the designs
- [ ] 4.2 Implement checking off with immediate feedback and reverting; verify tests cover success, failure, a slow hub, a poll already under way, and quick repeated touches
- [ ] 4.3 Handle the day change with and without the hub; verify tests cover midnight in both cases
- [ ] 4.4 Extend the browser tests to all three screens; verify a busy day fits at 1080 x 1920 and 1080 x 1800, with minimum text sizes and 72 px touch targets

## 5. Phone page

- [ ] 5.1 Add the second build entry and serve it at `/manage`; verify tests show that changing only the phone page leaves the display's version unchanged
- [ ] 5.2 Build the chore list and form, with the schedule in words and suggested handling of missed chores; verify component tests cover adding, changing, removing, validation messages, and keeping entries when a save fails
- [ ] 5.3 Build people management; verify component tests cover adding, renaming, recoloring, and removing a person who has chores
- [ ] 5.4 Verify the page in browser tests at 360 and 430 px wide, with touch and with a keyboard only, and that a chore added there appears on the display
- [ ] 5.5 Document the phone page, backups and restoring in `docs/setup.md`; verify the backup command by restoring its copy while the hub was running

## 6. Integration checks

- [ ] 6.1 Run `npm run check` with outside network access blocked; verify everything passes
- [ ] 6.2 Set up the family's real chores from a phone and use the frame for a week (needs the owner); verify the days, overdue chores and touch behave as expected

## Workflow follow-up

- Implement and archive `add-family-calendar` first, because this change uses its navigation bar, home layout and colors.
