# Design

## Context

See proposal.md for motivation. This change assumes `add-family-calendar` is in place, which provides the navigation bar, the return to Home, the space on the home screen and six named colors.

What matters in the existing code:

- The hub only reads and serves data. It stores nothing and has no endpoint that changes anything.
- The display polls `GET /api/state` every 30 seconds and applies date rules itself.
- `src/server/app.ts` serves one page at `/` and hashed files under `/assets/`. The version that triggers reloads on the frame is a hash of that page.

## Goals / Non-Goals

**Goals:**

- Due dates computed in one tested place.
- A phone page that is quick to use and small to maintain.

**Non-Goals:**

- iCal recurrence rules for chores, offline changes with later syncing, or accounts and permissions.

## Decisions

### SQLite built into Node.js

Chores live in `data/hub.db`, opened with `node:sqlite` in WAL mode. Git ignores the folder. The module needs no flag in Node 24 and 26 but is still labeled a release candidate, so all use of it stays in one file. `PRAGMA user_version` tracks the schema, and each upgrade runs in a transaction at startup.

*Alternatives:* `better-sqlite3` is mature but compiles native code on each Node upgrade, which is a likely way for an unattended Mac to break. A JSON file needs hand-written protection against partial writes.

### Data

```
person      id, name, color
chore       id, name, person_id?, part_of_day?, schedule (JSON), carry_over, starts_on
completion  chore_id, due_on, completed_at      primary key (chore_id, due_on)
```

A schedule is one of:

```
{ "every": "day" }
{ "every": "week", "weeks": 2, "on": ["tue"] }
{ "every": "month", "day": 31 }
{ "every": "once", "date": "2027-01-05" }
```

`starts_on` anchors "every 2 weeks" and moves to today when the schedule changes, which is what clears overdue days. For schedules of every 2 weeks or more, the page asks for the first date.

Removing a chore removes its completions. Removing a person clears `person_id` on their chores.

### The hub works out what is due

Pure functions take a schedule, a start date, the completions and a date, and answer whether the chore is due and since when it is overdue. They use calendar dates only, never instants, so daylight saving cannot affect them. "Today" comes from the household's time zone.

`/api/state` gains:

```
chores: { date, manageable: boolean, items: [{ id, dueOn, name, person?, partOfDay?, overdueSince?, done }] }
```

`manageable` is false until a chore exists, which separates "none set up" from "none today". `person` holds a name and color.

The display compares `date` with its own date. When they differ, as after midnight during an outage, it shows that chores are unavailable instead of yesterday's list.

*Alternative:* sending rules to the display, as weather does with dates, would let it roll over alone. It would still not know what others had checked off, so it could mislead.

### Overdue chores are one row

For a chore that carries over, the row's `dueOn` is the latest due date up to today, and `overdueSince` is the first due date after the last completion. Completing the row records `dueOn`, and earlier dates count as settled because they precede a completion. Undoing it deletes that record and the chore is overdue again, as before.

### Completions name a date

`PUT /api/chores/:id/completions/:date` marks a chore done and `DELETE` undoes it. Both can be repeated safely, and a touch just before midnight counts for the day that was on screen. The hub accepts only dates it currently lists for that chore.

The display shows the change at once, then confirms it with the response, which is the new state. If the request fails or takes 10 seconds, it reverts and shows a message. A poll that began before the touch is ignored, so it cannot flip the chore back.

### The phone page is a second build entry

Vite builds `manage.html` beside `index.html`, sharing types, tokens and the date functions. The hub serves it at `/manage`. The frame's bundle does not grow, and a change to the phone page alone does not reload the frame.

It uses plain React and native form controls. Colors come from the same tokens, but its sizes suit a phone: 16 px text and larger, so iOS does not zoom in on fields, and controls at least 44 px high.

The management API is `GET /api/manage` for everything the page needs, and `POST`, `PUT` and `DELETE` on `/api/people` and `/api/chores`. The hub validates every request with the same functions the page uses for its messages.

### Protecting changes without a sign-in

Anyone on the home network can manage chores, by choice. Other websites must not be able to, using a browser at home. Every request that changes data must:

- have an `Origin` header matching the address it was sent to, which browsers set and pages cannot forge
- be addressed to an IP address, `localhost` or a `.local` name, which stops a website that points its own domain at the hub

*Alternative:* a shared PIN would also keep out visitors on the Wi-Fi, at the cost of one more thing to remember. It can be added later without changing the rest.

## Risks / Trade-offs

- [Children or guests on the Wi-Fi can change chores] → Accepted for a household list. The setup guide suggests a guest network.
- [`node:sqlite` may still change] → One file uses it, `package-lock.json` does not pin Node, and the setup guide already covers restarting after an upgrade. The tests run against the installed version.
- [Lost data if the Mac's disk fails] → The setup guide covers Time Machine and a one-line manual copy using SQLite's own backup, which is safe while the hub runs.
- [Accidental touches when people pass or clean the screen] → Touching again undoes it.
- [The home screen becomes crowded with both events and chores] → Each list shows what fits with a count of the rest. The design work comes first and includes a busy day.

## Migration Plan

1. Deploy. The hub creates `data/hub.db` on first start.
2. Open `/manage` on a phone and add people and chores.

To roll back, check out the earlier version. It ignores `data/hub.db`, and the chores are there again after updating.
