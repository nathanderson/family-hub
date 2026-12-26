# Tasks

## 1. Design

- [ ] 1.1 Add to the design system: smaller clock and temperature styles, six named calendar colors, and components for event rows, day headings and the navigation bar; verify each color has at least 4.5:1 contrast where used for text and 3:1 for marks on `ground` and `surface`, and that `tests/fixtures/design-tokens.json` and `tokens.css` match it
- [ ] 1.2 Design the home screen (usual day, nothing left, more than fits, calendar notice, no calendars) and the Calendar screen (usual, full, empty days, failed calendar, no weather) at 1080 x 1920, with the usual day also at 1080 x 1800; verify the owner has approved them, viewed on the frame if it is available

## 2. Reading calendars

- [ ] 2.1 Add the `calendars` setting with validation and an entry in `config.example.json`; verify unit tests cover none, several, `webcal://`, a missing name, an unknown color and a bad address, and that no message contains an address
- [ ] 2.2 Turn `WeatherCache` into a generic `RefreshingCache` that records its last success; verify the existing weather tests pass and new ones show that one failing cache does not affect another
- [ ] 2.3 Implement the feed reader with time zone resolution; verify tests, run in a different system time zone, cover another zone, no zone, a zone without a definition, and all-day events
- [ ] 2.4 Expand repeating events over eight days; verify tests cover a moved occurrence, a deleted one, a cancelled one, daylight saving changes, and an event that began years ago
- [ ] 2.5 Remove duplicates and unneeded details, and skip unreadable events; verify tests cover a shared invitation, descriptions and guests being absent, and one broken event among good ones
- [ ] 2.6 Fetch feeds with a timeout and size limit, and add calendars and events to `/api/state`; verify API tests cover working, failing and never-retrieved feeds, and that addresses appear in neither responses nor logs
- [ ] 2.7 Document in `docs/setup.md` how to find and reset Google's secret address, add a sports feed, protect `config.json`, and what others on the network can see; verify the steps against Google Calendar's current settings pages

## 3. Display

- [ ] 3.1 Implement grouping by day, ended events, all-day and multi-day events, and calendar freshness as pure functions; verify unit tests cover midnight, overnight events, the 2-hour limit and an unavailable calendar
- [ ] 3.2 Add the navigation bar, the return to Home after 2 minutes, and version reloads that wait for the display to be idle; verify tests cover touch, scrolling restarting the timer, use while the hub is unreachable, and a delayed reload
- [ ] 3.3 Rebuild the home screen with the smaller clock and weather and today's events; verify component tests cover each designed state and that the count opens the Calendar screen
- [ ] 3.4 Build the Calendar screen with forecasts beside the day headings; verify component tests cover each designed state and that screenshots match the designs
- [ ] 3.5 Extend the browser tests to both screens; verify no overlap at 1080 x 1920 and 1080 x 1800, minimum text sizes, 72 px touch targets, and that a full calendar scrolls while the navigation bar stays put

## 4. Integration checks

- [ ] 4.1 Run `npm run check` with outside network access blocked; verify everything passes
- [ ] 4.2 Connect the family's real calendars (needs the owner); verify a sample of events, including a repeating one, matches Google Calendar, and record how long a new event takes to appear
- [ ] 4.3 Use it on the frame for a day (needs the owner); verify touch, scrolling and readability from across the room

## Workflow follow-up

- Archive `add-hub-dashboard` before archiving this change, because this one modifies its `weather` capability.
