# Design

## Context

See proposal.md for motivation. What shapes the approach:

- `main.ts` creates one `RefreshingCache` for each configured calendar at startup and hands `buildApp` a fixed list. Nothing can add or stop a feed later.
- `calendar_link` refers to calendars by name, because they had no other identity that lasts.
- An earlier design kept addresses out of the stored data because they are secrets. `data/` and its files are readable by every account on the computer, and `config.json` is not.
- Upgrades in `store.ts` are SQL only and cannot see the configuration.
- A deploy tries the new version with copies of the data and the configuration, then starts it with the real ones.
- The phone page gives up on a request after 10 seconds, but a feed has 20 to answer.
- All five of the household's feeds, two from Google, name themselves with `X-WR-CALNAME`. Google's addresses contain only opaque ids.

## Goals / Non-Goals

**Goals:**

- One home for calendars, with no way for the file and the stored data to disagree.
- A saved address leaves the hub only as a request to its own site.

**Non-Goals:**

- Protecting calendars from administrators of the computer, or encrypting the stored data.
- Editing `config.json` from the hub.

## Decisions

### Data

One schema upgrade adds:

```
calendar         id, name, key (unique), url, person_id (nullable, references person)
calendar_import  imported_on
```

Calendars are listed by `id`, which is the order they were added. `key` is the same as for people. Removing a person sets `person_id` to null in the same transaction that changes their tasks.

*Alternative:* the hub rewriting `config.json`. The file could stay the only home, but the hub would then overwrite edits made by hand, and a failed write could keep it from starting. The owner chose the stored data.

### Copying from the configuration

At startup, after the store is open, the hub checks for a row in `calendar_import`. Without one it validates `calendars` from the file with today's rules and then, in one transaction, adds the calendars in order, sets each person from `calendar_link`, empties `calendar_link` and adds the row. The row is added even when there are no calendars, so a new hub never copies later.

`loadConfig` therefore stops validating `calendars` and passes them on as they are. The copying step throws the same `ConfigError`. Once the row exists, the setting is accepted with any value and not looked at, because leftovers must not stop the hub. If any are left, the hub logs once at startup that they are no longer used.

Names longer than the page allows are copied as they are, and need shortening only when they are next edited. Links to names that are not in the file are dropped, since nothing could refer to them any more. `calendar_link` stays, empty, because upgrades run before the copying and cannot drop it safely.

Development has its own `data/dev.db`, which copies from the file in the same way.

*Alternative:* copying whenever the list is empty would need no marker, but would bring back calendars after someone removes the last one.

### Private files

`openStore` sets the folder that holds the data to `0700` before it opens the file. That covers the database, SQLite's `-wal` and `-shm` files and `data/backups`, both existing and new, without tracking the mode of each. `chmod` follows the link from a deployed version to the real folder. If it fails, the hub does not start, with a `StoreError` that says why.

The trial run in `deploy.ts` creates its temporary `data` folder with the same mode, because it is filled before the hub opens it.

### Feeds that come and go

A new server module owns the running feeds, as a map from calendar id to `RefreshingCache`. It can start one with a value that has already been retrieved, replace one, and stop one. `RefreshingCache` gains an optional first value, with which it waits one interval before its next request.

`buildApp` receives this module in place of the fixed list, and tests can still pass in feeds of their own. Each answer takes the list from the store and the events from the map, so an event's `calendar` index always matches the list beside it.

Log messages look up the calendar's current name when they are written. A request that is under way when its feed is stopped changes nothing and logs nothing.

### Checking an address

`readFeed` also returns the feed's own name: `X-WR-CALNAME`, or else `NAME`, unfolded and unescaped, cut to 40 characters. A name that contains an email address counts as none, because main Google calendars can be named after their account.

Failures get a kind (no answer, refused with a status, not a calendar, too large) so that the page can explain them. The log keeps today's messages. None includes the address.

The feed's name is kept in memory with its events and not stored. After a restart it returns with the first retrieval.

### API

| Request | Body | What it does |
|---|---|---|
| `POST /api/calendar-checks` | `address` | Retrieves the address and answers `{ site, feedName }`. Saves nothing |
| `POST /api/calendars` | `name`, `address`, `personId` or null | Checks, saves and starts the feed |
| `PUT /api/calendars/:id` | `name`, `personId` or null, optional `address` | Without `address`, saves at once and requests nothing |
| `DELETE /api/calendars/:id` | | Can be repeated |

All but the first answer with the manage state, whose calendars become `{ id, name, personId, site, feedName }`. The endpoints of `/api/calendar-links` are removed. A refusal can point to `address`.

Addresses travel only in bodies, never in paths. Malformed bodies need care: the JSON parser's own message can quote them, so the hub answers and logs a message of its own.

Saving retrieves the address again after a check. Two requests a few seconds apart are cheaper than having the hub remember what each phone has checked. What saving retrieves becomes the feed's first value, so its events are there at the display's next poll.

Name, person and calendar are validated before the retrieval, so that a plain mistake is reported at once, and again after it, because another phone can save in between. From there to the end nothing waits: the calendar is stored and its feed replaced in one step.

The phone page allows these requests 30 seconds, longer than the hub allows the feed.

### Phone page

```
Calendars                          Edit Family
+-------------------------------+  +-------------------------------+
| Add a calendar                |  | Name    [ Family            ] |
| Address [                   ] |  | Person  [ Nobody          v ] |
|         [ Continue ]          |  | Address Anderson Family       |
+-------------------------------+  |         Calendar              |
| Family      o Nobody   [edit] |  |         calendar.google.com   |
| NYCFC       * Reese    [edit] |  |         [ Replace address ]   |
+-------------------------------+  | [ Save ]  [ Cancel ]          |
                                   | [ Remove calendar ]           |
                                   +-------------------------------+
```

Adding takes two steps. Continue checks the address and then shows the name, filled in from the feed, and the person. Going back to the address keeps what was entered. While the hub checks, the button says so and the form cannot be sent twice.

Choosing a person moves from the list into the edit form, so that each calendar has one place for changes. The rows use `useEditing`, as people and meals do. `Problem` names the field it belongs to in place of `inName`.

With no calendars the display gives the address of the phone page, which it already receives as `manageUrl`.

### Preview

The preview reads names and addresses from `data/hub.db`, opened read-only, and puts them into its in-memory store without people. If the file is missing or from before this version, it says to start or deploy the hub first.

## Risks / Trade-offs

- [Anyone on the home Wi-Fi can remove a calendar, and its address is then gone] → The same holds for meals, people and tasks. Addresses can be copied again from Google or the team's site, and are in the backups.
- [Anyone on the home Wi-Fi can have the hub request an address, including one on its own computer or network] → They learn only whether it answers and whether it is a calendar, and see its events if it is. Requests from other websites are still refused. Blocking private addresses would also block a calendar server at home, and redirects could get around it.
- [Addresses are now in every backup, also in those copied elsewhere by hand] → The setup guide says to treat them like passwords, and how to reset an address.
- [Addresses in `config.json` go out of date and mislead] → The hub's log says that they are not used, and the guide says when to delete them.
- [A working address cannot be saved while its site is down] → The page says that the site did not answer. A calendar that never worked would be harder to notice.

## Migration Plan

1. Deploy. The trial run copies the calendars into its own copy of the data, which shows that the real copying will work.
2. On first start the hub closes the data folder to other accounts and copies the calendars with their links.
3. Check the list on the phone page.
4. Once the version has proved itself, delete `calendars` from `config.json`.

To roll back, put back the copy of the data from before the deploy, as the setup guide describes, because earlier versions refuse the newer data. They read calendars from `config.json` again, so keep them there until step 4. Calendars added on the phone since then have to be added to the file.
