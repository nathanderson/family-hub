# Proposal

## Why

The family's events are spread across several Google calendars and subscribed feeds such as sports schedules, so nobody sees the whole day in one place. The hub now shows time and weather on the wall; adding a combined calendar gives it its main purpose.

## What Changes

- Read any number of iCal feeds, including Google Calendar's secret addresses and public or team subscriptions, and combine them. Each feed has a name and color set in the hub's configuration.
- Show the rest of today's events on the home screen.
- Add a Calendar screen listing all events for four days, starting with today.
- Add navigation between Home and Calendar, with a return to Home when nobody is using the display.
- Say when a calendar could not be updated.
- Move the daily weather forecast from the home screen to the Calendar screen, beside the day it describes, and shrink the clock and current weather. This makes room for events now and chores later.

The calendar is view-only. Events are still added and changed on phones, in Google Calendar or wherever a feed comes from.

Not included: adding or editing events on the frame, Google sign-in, month or week grids, reminders, choosing calendars on screen, and chores, which are the `add-chores` change.

## Capabilities

### New Capabilities

- `family-calendar`: Reading and combining calendar feeds, how events are shown on the home and Calendar screens, and how old or missing calendar data is presented.
- `screen-navigation`: Moving between the display's screens by touch and returning to the home screen.

### Modified Capabilities

- `weather`: The daily forecast covers the days on the Calendar screen and appears there instead of on the home screen.

`weather` is introduced by `add-hub-dashboard`, which has to be archived before this change is.

## Impact

- **Code**: The configuration, server state, home screen layout and unit, component and browser tests all change. A feed reader and a second screen are new.
- **Design system**: Smaller clock and temperature styles, calendar colors, and components for events, day headings and navigation.
- **API**: `/api/state` gains calendar data beside `weather`.
- **Dependency**: `ical.js`, which has no dependencies of its own.
- **Privacy**: Event titles, times and places become visible to anyone on the home network. Feed addresses act as passwords and stay on the hub.
