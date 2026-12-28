# Design

## Context

See proposal.md for motivation. This change assumes three others are in place:

- `add-family-calendar` provides the navigation bar, the return to Home and the space on the home screen.
- `add-meal-plan` provides the SQLite store with versioned upgrades, the checks on requests that change data, the phone page at `/manage` with its address, and changes that show at once and revert when they fail.
- `add-family-members` provides people with their names and colors, and the sections of the phone page.

The display polls `GET /api/state` every 30 seconds and applies date rules itself.

## Goals / Non-Goals

**Goals:**

- Due dates computed in one tested place.
- Chores that are quick to set up on the phone page.

**Non-Goals:**

- iCal recurrence rules for chores, offline changes with later syncing, or accounts and permissions.

## Decisions

### Data

A schema upgrade adds three tables. `person` already exists:

```
chore         id, name, turns?, turns_from, part_of_day?, schedule (JSON), carry_over, starts_on
chore_person  chore_id, person_id, position           primary key (chore_id, person_id)
completion    chore_id, due_on, since, completed_on   primary key (chore_id, due_on)
```

A schedule is one of:

```
{ "every": "day" }
{ "every": "week", "weeks": 2, "on": ["tue"] }
{ "every": "month", "day": 31 }
{ "every": "once", "date": "2027-01-05" }
```

`starts_on` anchors "every 2 weeks" and moves to today when the schedule changes, which is what clears overdue days. For schedules of every 2 weeks or more, the page asks for the first date. `starts_on` also moves to the next due date when a chore changes from starting fresh to carrying over, so that days it had dropped do not turn up as overdue.

Removing a chore removes its completions. Removing a person takes them off their chores in the transaction that removes the person. A chore without people is for anyone.

### Turns are worked out from the date

A chore has a list of people. Two or more take turns, and `turns` is `chore`, `week`, `twoWeeks` or `month`. The person for a due date is the number of turns since `turns_from`, modulo the number of people. Nothing is stored when a turn passes, so an outage cannot upset the order.

- Weeks start on Sunday, as they do for "every 2 weeks".
- `turns_from` is the first due date after the turns are set, so the first person always gets the first turn.
- Only turns at least as long as the time between due dates are offered. A chore every 2 weeks with weekly turns would always fall to the same one of two people.
- An overdue chore belongs to the person of `overdueSince`. `since` on the completion keeps that when it is done. The next turn goes by the calendar, so someone else's turn may pass while it is overdue.
- `/api/manage` lists the people starting with whoever is next. Saving the same order leaves the turns alone, and any other order starts with its first person.

*Alternative:* one chore for each person, every 3 weeks. It needs no code, but takes three entries for one job, and all of them have to be changed when someone joins or leaves.

*Trade-off:* changing the order while a chore is overdue can change whose it is.

### The hub works out what is due

Pure functions take a schedule, a start date, the completions and a date, and answer whether the chore is due and since when it is overdue. They use calendar dates only, never instants, so daylight saving cannot affect them. "Today" comes from the household's time zone.

`/api/state` gains:

```
chores: { date, exist: boolean, listed: [{ id, dueOn, name, personId, partOfDay, overdueSince, done }] }
```

`exist` is false until a chore is set up, which separates "none set up" from "none today". `personId`, `partOfDay` and `overdueSince` are null when there is none. `personId` is whose turn it is, as the id of one of the people that `/api/state` already lists.

The display compares `date` with its own date. When they differ, as after midnight during an outage, it shows that chores are unavailable instead of yesterday's list.

*Alternative:* sending rules to the display, as weather does with dates, would let it roll over alone. It would still not know what others had checked off, so it could mislead.

### Overdue chores are one row

For a chore that carries over, the row's `dueOn` is the latest due date up to today, and `overdueSince` is the first due date after the last completion. Completing the row records `dueOn`, and earlier dates count as settled because they precede a completion. Undoing it deletes that record and the chore is overdue again, as before.

### Completions name a date

`PUT /api/chores/:id/completions/:date` marks a chore done and `DELETE` undoes it. Both can be repeated safely, and a touch just before midnight counts for the day that was on screen. The hub accepts only dates it currently lists for that chore.

The display shows the change at once and reverts it on failure, in the same way as choosing a dinner.

### The phone page gains a section

Chores joins the row of sections that `add-family-members` introduced.

`GET /api/manage` also returns chores. `POST`, `PUT` and `DELETE` work on `/api/chores` as they do on `/api/meals`, with the same shared validation and the same checks on where a request comes from.

## Risks / Trade-offs

- [Children or guests on the Wi-Fi can change chores] → Accepted for a household list. The setup guide suggests a guest network.
- [Accidental touches when people pass or clean the screen] → Touching again undoes it.
- [The home screen becomes crowded with both events and chores] → Each list shows what fits with a count of the rest. The design work comes first and includes a busy day.

## Migration Plan

1. Run `npm run deploy`. It copies the data to `data/backups`, and the new version adds the tables when it starts.
2. Open the phone page and add chores.

To roll back, follow "Going back to an earlier version" in the setup guide and restore the copy that the deploy made, because the earlier version refuses data from a newer one. Chores added since then are lost.
