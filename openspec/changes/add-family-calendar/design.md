# Design

## Context

See proposal.md for motivation. This builds on `add-hub-dashboard`, whose code is in place:

- `src/server/weather-cache.ts` refreshes in the background, keeps the last good result and retries after failures.
- `GET /api/state` (`src/server/app.ts`) returns everything the display needs. The display polls it every 30 seconds.
- Dates, freshness and reload rules on the display are pure functions of the current time.
- `src/server/config.ts` rejects settings it does not know, so an older hub will not start with a `calendars` setting.
- The home screen fills its height with the clock, current weather, outlook and forecast. The 304 px clock leaves no room for events.

## Goals / Non-Goals

**Goals:**

- One path for every kind of calendar.
- A home layout that chores can join without being redrawn again.

**Non-Goals:**

- A general recurrence engine, a calendar database, or writing to calendars.
- Splitting `/api/state` into several endpoints.

## Decisions

### iCal feeds for everything

Google Calendar offers each calendar as a secret iCal address, which is the same format sports feeds use. A calendar is therefore a name, a color and an address:

```json
"calendars": [
  { "name": "Family", "color": "teal", "url": "https://calendar.google.com/calendar/ical/.../basic.ics" }
]
```

`webcal://` becomes `https://`. Plain `http://` is accepted, because some team sites offer nothing else.

*Alternative:* the Google Calendar API updates faster and could write events, but it needs a cloud project, a sign-in flow and stored tokens, and sports feeds would still need this path. Some work and school accounts do not offer the secret address; those calendars cannot be added this way.

### `ical.js` reads the feeds, and the hub resolves time zones

A trial with `ical.js` 2.2.1 handled weekly repeats, a deleted occurrence, a moved occurrence and a daylight saving change correctly. It also showed a trap: when a feed names a time zone without defining it, the library treats the time as having no zone, and converting it uses the computer's own zone.

So the hub never relies on that conversion. It resolves an event's zone in this order: the definition in the feed; the name, if `Intl` knows it; the feed's `X-WR-TIMEZONE`; the household's zone. Times with no zone at all use the household's zone, as the spec requires. A small function converts a wall-clock time in a named zone to an instant.

*Alternative:* `node-ical` covers the same ground, but brings two dependencies and hides which zone it assumed.

### The hub expands a week of events

Each successful refresh expands repeating events into plain occurrences for eight days, starting with today:

```
calendars: [{ name, color, lastUpdated: ISO time | null }]
events:    [{ id, calendar: index, title, place?, start, end, allDay }]
```

Timed events carry instants. All-day events carry calendar dates, because turning them into instants shifts them by a day in some zones. As iCal does, their end date is the day after the last day.

The display needs only four days. The rest let it roll past midnight and survive a long outage without new data. The display groups events by day, filters ended ones and works out what fits.

Descriptions, guests and links are dropped on the hub, and cancelled events are removed.

### Duplicates match on event and start

The same invitation keeps its iCal `UID` on every calendar. Occurrences with the same `UID` and original start are one event, and the calendar listed first wins. Matching on title and time would merge events that merely look alike.

### One generic background cache

`WeatherCache` already does what a feed needs. It becomes a generic `RefreshingCache<T>` that also records when it last succeeded, with one instance for weather and one for each calendar. A slow or broken feed cannot hold up the rest. Feeds have a 20-second timeout and a 10 MB limit, and refresh every 10 minutes.

Results stay in memory. After a hub restart during an internet outage, calendars show as unavailable until it ends.

### Errors name the calendar, never the address

`fetch` errors can include the address. The feed reader replaces them with its own messages, and a test checks that a failing feed's address reaches neither the log nor the API.

### Screens are component state

With two screens, a `useState` value is enough. The display always loads on Home, so there is no address to restore and no router. The idle timer restarts on any pointer or scroll event. A reload for a new version waits until the display has been idle, so it does not interrupt someone.

### Home gives up the forecast and a smaller clock

```
Home                             Calendar
+---------------------------+    +---------------------------+
| 10:42 AM       48  icon   |    | Today, Fri Dec 25  54/37  |
| Friday, Dec 25   54 / 37  |    |  All day  Christmas       |
+---------------------------+    |  4:00 PM  Dinner, Gma's   |
| Today                     |    | Saturday           51/39  |
|  All day  Christmas       |    |  9:00 AM  Game, Field 2   |
|  4:00 PM  Dinner, Gma's   |    | Sunday             47/38  |
|  +2 more                  |    |  Nothing planned          |
| (chores join here later)  |    | Monday             52/34  |
+---------------------------+    +---------------------------+
| notice             credit |    | notice             credit |
|     Home     Calendar     |    |     Home     Calendar     |
+---------------------------+    +---------------------------+
```

The clock stays at 160 px or more and the temperature at 56 px or more, as the specs require. The precipitation chance stays on Home. Final sizes come from the design work, which is the first task group, because this replaces a layout that was already approved.

### Calendar colors are named

The configuration uses color names from a fixed set of six in the design system, chosen to read clearly on both backgrounds and to differ in lightness as well as hue. Free hex values would allow unreadable choices. Every event also shows its calendar's name, so color is never the only cue. Chores will use the same set for people.

## Risks / Trade-offs

- [Google decides how often its iCal feed reflects changes, and it can lag behind the app] → The hub refreshes every 10 minutes and cannot do better. The setup guide says so, and a real calendar is timed before release. If the delay is unacceptable, that is the reason to consider the API.
- [Anyone on the home network can read events, guests included] → Only titles, times and places are sent. The setup guide says this and suggests a guest Wi-Fi network for visitors.
- [Someone with a secret address can read that whole calendar] → `config.json` is ignored by Git. The setup guide sets it to be readable by its owner only and explains how to reset an address in Google Calendar.
- [Feeds in the wild break the standard] → One unreadable event is skipped and counted in the log instead of failing its whole calendar.
- [A clock near 200 px is less striking than 304 px] → The owner approves the new design on the frame first.

## Migration Plan

1. Deploy this version. It runs without a `calendars` setting.
2. Add calendars to `config.json` and restart the hub.

To roll back, remove `calendars` from `config.json` first, because the earlier version rejects it.
