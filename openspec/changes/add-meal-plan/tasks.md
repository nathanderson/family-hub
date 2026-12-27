# Tasks

## 1. Design and network check

- [ ] 1.1 Open the running hub on a phone over Wi-Fi, by the Mac's `.local` name and by its IP address (needs the owner); verify the home screen appears, and if not, find the cause and record the fix in `docs/setup.md` before starting group 5
- [x] 1.2 Add to the design system: a dinner row, a dinner control, a meal to choose (usual and current), a message that a change was not saved, and phone form controls; verify contrast is at least 4.5:1 for text, the current meal is marked by more than color, and display controls are at least 72 px high
- [x] 1.3 Design Our Week with dinners (usual, busy, only a dinner), an opened day (with and without a dinner, not saved), choosing (usual, long list, no meals) and the phone page (list, adding, renaming, removing, errors); verify they fit at 100% and 130% text, and that the owner has approved them

## 2. Storage

- [x] 2.1 Implement the SQLite store with versioned upgrades and the `data` folder ignored by Git; verify tests cover data surviving a reopen, an upgrade, and a damaged or newer file stopping the hub without being changed
- [x] 2.2 Store meals and dinners; verify tests cover names differing only by case, renaming and removing a planned meal, adding a removed one again, and replacing and clearing a dinner
- [x] 2.3 Verify durability with a test that sets a dinner, kills the hub process with `SIGKILL`, restarts it and finds the dinner still there

## 3. Hub API

- [x] 3.1 Refuse changes from other websites and unexpected host names; verify tests cover a matching origin, another origin, no origin, a foreign host name, and the development server
- [x] 3.2 Add meals, dinners and the page's address to `/api/state`, and the dinner endpoints; verify tests cover repeated requests, dates outside the week, midnight in the household's time zone, and a meal that is no longer listed
- [x] 3.3 Add the endpoints for managing meals with shared validation; verify tests cover each invalid entry and that the error names its field
- [x] 3.4 Give the preview an empty store in memory; verify a dinner set in the preview does not reach `data/hub.db`

## 4. Display

- [x] 4.1 Show changes at once, confirm them with the response and revert on failure; verify tests cover success, failure, a slow hub, a poll already under way, and quick repeated touches
- [x] 4.2 Show dinners on Our Week and leave room for them in `fitWeek`; verify unit tests show that a dinner is never hidden, component tests cover a day with only a dinner, with and without an unavailable calendar, and midnight without the hub
- [x] 4.3 Add the dinner control to an opened day and the view for choosing; verify component tests cover each designed state, going back, clearing, midnight, and the return to Home
- [x] 4.4 Extend the browser tests; verify the fullest week with seven dinners fits without scrolling at 1080 x 1920 and 1080 x 1800 and at 100% and 130% text, a long list scrolls under fixed controls, touch targets are at least 72 px, and screenshots match the designs
- [x] 4.5 Check the family's real week of August 30 with seven dinners at 130% text; verify no event is hidden, or agree with the owner on what gives way

## 5. Phone page

- [x] 5.1 Add the second build entry and serve it at `/manage`; verify tests show that changing only the phone page leaves the display's version unchanged
- [x] 5.2 Build the meal list with adding, renaming and removing; verify component tests cover adding several in a row, each message, confirming a removal, and keeping the entry when a save fails
- [x] 5.3 Verify the page in browser tests at 360 and 430 px wide, with touch and with a keyboard only, and that a meal added there can be chosen on the display
- [x] 5.4 Document the phone page, its address, backups and restoring in `docs/setup.md`; verify the backup command by restoring its copy made while the hub was running

## 6. Integration checks

- [x] 6.1 Run `npm run check` with outside network access blocked; verify everything passes
- [ ] 6.2 Add the family's meals from a phone and plan a real week on the frame (needs the owner); verify choosing by touch and reading Our Week work as expected

## Workflow follow-up

- Archive `add-family-calendar` before archiving this change, because this one modifies its `family-calendar` capability.
- Implement and archive this change before `add-chores`, which builds on its storage and phone page.
