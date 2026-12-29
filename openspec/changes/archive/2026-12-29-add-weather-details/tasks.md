# Tasks

## 1. Hub

- [x] 1.1 Request the new details and add them to the weather in `src/shared/api.ts`, with null for what is missing; verify unit tests cover a complete response, each detail missing or invalid without losing the rest, and the wind's unit for both temperature units
- [x] 1.2 Convert sunrise, sunset and the hours to times with an offset; verify tests cover a usual day and both nights when the clocks change
- [x] 1.3 Say in `README.md` and on the About screen that numbers are rounded, not only temperatures; verify the credit still names the source, the license and the grouping

## 2. Closing a screen

- [x] 2.1 Add the close button to `Screen` and use it on About, which returns to where it was opened from; verify component tests cover Home, Our Week, a day, a day that has passed at midnight, the navigation bar and the 2 minutes
- [x] 2.2 Extend the browser tests of About; verify the X is 72 px or larger, overlaps nothing with or without a notice, and the screen still fits at both heights and both text sizes

## 3. Weather screen

- [x] 3.1 Make the weather on Home open the new view, with a chevron, and not when weather is unavailable; verify component tests cover both and the browser tests of Home still fit
- [x] 3.2 Build the Weather screen with today's details; verify component tests cover complete data, a dash for each missing detail, both units and both clock formats
- [x] 3.3 Add the coming hours; verify tests cover the next full hour, hours past midnight, day and night icons, data that is 5 hours old, and fewer than six hours
- [x] 3.4 Add the three days after today; verify tests cover the names of the days, midnight while the screen is open, and a forecast that ends early
- [x] 3.5 Cover old and unavailable weather, closing, the way to About and back, and the 2 minutes; verify with component tests
- [x] 3.6 Extend the browser tests; verify the widest values fit without scrolling at 1080 x 1920 and 1080 x 1800 and at 100% and 130% text, all text is 32 px or larger, and controls are at least 72 px

## 4. Integration checks

- [x] 4.1 Run the types, unit tests, build and browser tests; verify everything passes
- [x] 4.2 Compare the Weather screen with a real response from Open-Meteo; verify every number, time and icon matches it
- [x] 4.3 Look at screenshots of Home, Weather and About; verify the X is in the same place on both screens
- [x] 4.4 Use it on the frame (needs the owner); verify it opens and closes by touch and can be read from where people stand
