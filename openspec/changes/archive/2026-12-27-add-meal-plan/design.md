# Design

## Context

See proposal.md for motivation. What matters in the existing code:

- The hub only reads and serves data. It stores nothing and has no endpoint that changes anything.
- The display polls `GET /api/state` every 30 seconds and applies date rules itself, so it can move past midnight without the hub.
- `src/server/app.ts` serves one page at `/` and hashed files under `/assets/`. The version that triggers reloads on the frame is a hash of that page.
- `src/web/week-fit.ts` fits seven days on one screen from measured row heights. It first puts the busiest days on one line per event, then cuts the fullest days to a count.
- Screens are component state. A day opened from Our Week is a view with a date.
- The frame reaches the hub as `localhost` over USB. It could not reach the Mac over Wi-Fi, and the cause is not known.

## Goals / Non-Goals

**Goals:**

- Groundwork that chores can use without changing it: storage, checks on requests that change data, the phone page, and changes shown at once and undone on failure.
- Three touches from Our Week to a planned dinner.

**Non-Goals:**

- Offline changes with later syncing, or accounts and permissions.
- A general way to attach things to days. Dinner is the only one.

## Decisions

### SQLite built into Node.js

Data lives in `data/hub.db`, opened with `node:sqlite` in WAL mode with `synchronous = FULL`, so a saved change survives a power cut. Git ignores the folder. The module needs no flag in Node 24 and 26 but is still labeled a release candidate, so all use of it stays in one file. `PRAGMA user_version` tracks the schema, and each upgrade runs in a transaction at startup. A higher version than the hub knows stops it.

*Alternatives:* `better-sqlite3` is mature but compiles native code on each Node upgrade, which is a likely way for an unattended Mac to break. A JSON file would do for meals, but needs hand-written protection against partial writes and would be replaced when chores arrive.

### Data

```
meal     id, name, listed
dinner   date, meal_id          primary key (date)
```

Names are unique without regard to case. Removing a meal sets `listed` to false instead of deleting it, so planned days keep it. Adding a removed name lists the same meal again. Renaming needs no extra work, because dinners refer to the meal.

Old dinners are kept. They are tiny, and would allow showing when a meal was last planned.

### State and endpoints

`/api/state` gains:

```
meals:   [{ id, name }]                      listed meals, in order
dinners: [{ date, meal: { id, name } }]      today and the next seven days
manageUrl                                    for the empty list
```

The seventh day after today is included for the same reason as with events: the week stays complete just after midnight. It can only have a dinner once it has been on Our Week, so it is normally empty.

`PUT /api/dinners/:date` with a meal's id sets a dinner and `DELETE` clears it. Both can be repeated safely. The hub accepts only the seven dates now on Our Week in the household's time zone, and only listed meals, except the meal the day already has.

The phone page uses `GET /api/manage` for everything it needs, and `POST`, `PUT` and `DELETE` on `/api/meals`. The hub validates every request with the same functions the page uses for its messages.

### Changes show at once and are confirmed

The display shows a choice immediately, then replaces its state with the response, which is the new state. If the request fails or takes 10 seconds, it reverts and shows a message in the strip above the navigation bar. A poll that began before the touch is ignored, so it cannot bring the old dinner back. This lives beside the polling in `hub.ts` and does not know about dinners, so chores can use it.

### Dinner is the last line of a day

On Our Week, dinner follows the day's events, with the word "Dinner" where events have their time and an icon in place of the color bar. It is always one line. `fitWeek` counts it as part of what a day must show, so it takes room from events and is never one of those hidden. Events that do not fit are counted above it.

*Alternatives:* under the forecast in the left column, dinner would cost no height, but it has room for only about ten letters. As an all-day event at the top, it would look like one.

A prototype of the designs, with seven dinners added to the family's real week of August 30, hid no events at either height or text size. At 1080 x 1920 and 130% text, four days dropped to one line per event instead of two.

On an opened day, dinner is a full-width control between the heading and the events. It stays put when the events scroll.

### Choosing is a view of its own

Touching the dinner opens the meals for that date, in two columns of large touch targets, with the current one marked. "No dinner planned" and the way back stay in place above the list. A touch saves and returns to the day. About 26 meals fit before the list scrolls. As a view with a date, it returns to the week if its day passes, and to Home when nobody is using it, like an opened day.

*Alternative:* a panel over the day would keep it in sight, but would leave less room for the meals and need its own way to close.

### The phone page is a build of its own

`vite.manage.config.ts` builds `manage.html` into `dist/manage`, sharing types, tokens and validation as source. One build with two entries would also put their common code in shared files, and then a change to the phone page could rename a file that the display names. The hub serves it at `/manage`. The frame's bundle does not grow, and a change to the phone page alone does not reload the frame.

It uses plain React and native form controls. Colors come from the same tokens, but its sizes suit a phone: 16 px text and larger, so iOS does not zoom in on fields, and controls at least 44 px high. It starts with only Meals, and has no navigation until chores add a second section.

### The page's address comes from the computer's name

The hub builds `manageUrl` from the Mac's local host name and its port, such as `http://mac-mini.local:5173/manage`. The address the display uses would be wrong, because over USB that is `localhost`. The setup guide also explains how to use the IP address for phones that cannot open `.local` names.

### Protecting changes without a sign-in

Anyone on the home network can change meals and dinners, by choice. Other websites must not be able to, using a browser at home. Every request that changes data must:

- have an `Origin` header matching the address it was sent to, which browsers set and pages cannot forge
- be addressed to an IP address, `localhost` or a `.local` name, which stops a website that points its own domain at the hub

*Alternative:* a shared PIN would also keep out visitors on the Wi-Fi, at the cost of one more thing to remember. It can be added later without changing the rest.

### The preview keeps its hands off

`npm run preview` runs a second hub with a moved clock. It uses an empty store in memory, so trying things there cannot change real dinners.

## Risks / Trade-offs

- [Phones may not reach the Mac, as the frame could not] → The first task group checks this with a phone before anything is built. The hub already answers on the network, so the check needs no new code.
- [Dinners take room from events on Our Week] → The design work includes the family's real busy week, and tests cover the fullest one.
- [Dinners can only be planned up to six days ahead] → Accepted: planning on a Sunday covers through Saturday. Looking further ahead would need Our Week itself to do so.
- [Children or guests on the Wi-Fi can change meals] → Accepted for a household list. The setup guide suggests a guest network.
- [`node:sqlite` may still change] → One file uses it, and the tests run against the installed version.
- [Lost data if the Mac's disk fails] → The setup guide covers Time Machine and a one-line manual copy using SQLite's own backup, which is safe while the hub runs.

## Migration Plan

1. Deploy. The hub creates `data/hub.db` on first start.
2. Open the phone page and add meals.

To roll back, check out the earlier version. It ignores `data/hub.db`, and the meals are there again after updating.
