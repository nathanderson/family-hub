# Tasks

## 1. Stored calendars

- [x] 1.1 Close the data folder to other accounts in `openStore`, and create the trial run's data folder in `scripts/deploy.ts` with the same mode; verify tests cover a new folder, one that was readable by everyone, a folder reached through a link and the trial run's
- [x] 1.2 Add the `calendar` and `calendar_import` tables with a schema upgrade, and store functions to list, add, change and remove calendars; verify store tests cover upgrading a file with meals, people, links and tasks without losing any, names that differ only by case, order, and removing a person who has calendars
- [x] 1.3 Copy calendars from the configuration once, and stop `loadConfig` from validating them; verify tests cover order and links, a second start, a removed calendar, an empty list, a failure partway, invalid calendars before copying (refused, without an address in the message) and after it (ignored), and old colors
- [x] 1.4 Remove `calendars` from `config.example.json`, and describe in `README.md` and `docs/setup.md` where calendars are kept, that backups hold secret addresses, and the steps for updating and rolling back; verify the rollback steps with a copy of the data and the previous version

## 2. Feeds and endpoints

- [x] 2.1 Return the feed's own name from `readFeed`, and give failures a kind; verify tests cover a folded and an escaped name, no name, a long one, one with an email address, and each kind of failure without an address in its message
- [x] 2.2 Let `RefreshingCache` start with a value, and add the module that starts, replaces and stops feeds; verify tests with a fake clock cover the first request after a given value, a stopped feed that makes no more requests, one stopped during a request, and a log message after a rename
- [x] 2.3 Have `main.ts` and `buildApp` take calendars from the store and events from the running feeds; verify the existing API tests pass with stored calendars, and that adding, replacing and removing shows in `/api/state` and `/api/health` without a restart
- [x] 2.4 Add the endpoints for checking and managing calendars, with name validation shared with the phone page, and remove `/api/calendar-links`; verify tests cover every scenario of "Managing calendars", "Removing a calendar", "Valid calendar entries" and "Checked addresses", a person removed meanwhile, repeated removal, and requests from other websites
- [x] 2.5 Keep addresses out of every answer and the log; verify a test sends a valid, a refused and an unreachable address and a malformed body, and finds the address in no response and no log line
- [x] 2.6 Have the preview read calendars from `data/hub.db`, and update its description in `docs/setup.md`; verify `npm run preview` shows the stored calendars, leaves the file unchanged, and explains a missing or older file

## 3. Phone page and display

- [x] 3.1 Let `ask` take a longer time limit, and let a problem point to any field; verify the tests for meals, people and tasks still pass, and that a check of 15 seconds is not reported as an unreachable hub
- [x] 3.2 Build adding a calendar in two steps; verify component tests cover a suggested name, none, a name already typed, going back, each refusal with the entry kept, sending twice, choosing a person, and no people yet
- [x] 3.3 Build the list with editing, replacing an address and confirming a removal; verify component tests cover each change alone, a feed name with its site, only the site, a failed replacement, keeping a calendar, a calendar removed by another phone, and where the focus goes
- [x] 3.4 Give the address of the phone page on the display when there are no calendars; verify the tests for Home and Our Week cover it at both frame sizes without anything cut off
- [x] 3.5 Rewrite the calendar sections of `docs/setup.md` for the phone page, including where to find Google's secret address and that saved addresses are not shown; verify by following them with a new, empty hub
- [x] 3.6 Verify in browser tests at 360 and 430 px wide, with touch and with a keyboard only, that a calendar served by the test is added, renamed, linked, given another address and removed, and that the display follows each time

## 4. Integration checks

- [x] 4.1 Run `npm run check` with outside network access blocked; verify everything passes
- [ ] 4.2 Deploy to the hub (needs the owner); verify all five calendars are listed with their people and events, that another account cannot open `data/hub.db`, and that a calendar added from a phone appears on the frame within one minute and is gone after it is removed
