# Tasks

## 1. Dinner on the home screen

- [x] 1.1 Give `DinnerRow` a wall size with text of 32 px or larger, and keep Our Week as it is; verify the existing dinner and week tests pass unchanged
- [x] 1.2 Show today's dinner in the Today section, after the event list and outside `[data-list]`; verify component tests cover a planned dinner, none today while tomorrow has one, a day without events, a dinner cleared, and midnight
- [x] 1.3 Measure the shared space again when a dinner appears or goes; verify a browser test plans and clears today's dinner while the home screen is full, and that nothing is cut off either time
- [x] 1.4 Extend the browser tests of the home screen; verify the busiest one, with the longest dinner name, fits without scrolling at 1080 x 1920 and 1080 x 1800 and at 100% and 130% text, the row lines up with the events, and its text is 32 px or larger
- [x] 1.5 Say in `docs/setup.md` that Home shows today's dinner; verify it matches the display

## 2. Integration checks

- [x] 2.1 Run the types, unit tests, build and browser tests; verify everything passes
- [x] 2.2 Look at screenshots of the home screen with a dinner on a quiet day and on a busy one; verify it reads as a dinner and not as an event
