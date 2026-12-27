# Design

## Context

See proposal.md for motivation. What shapes the approach:

- Calendars are in `config.json`, because their addresses are secrets. The hub reads the file only when it starts. Displays and events refer to a calendar by its position in the list.
- What the family enters is in SQLite, with versioned upgrades, and is managed at `/manage`.
- `combineEvents` keeps the first copy of an event that is on several calendars and forgets the others.
- The six named colors were chosen for calendars, to be told apart and read on both backgrounds.

## Goals / Non-Goals

**Goals:**

- One tested place that decides whose an event is.
- Color means a person everywhere on the display.

**Non-Goals:**

- Moving calendars or their addresses out of `config.json`.
- Guessing at people from nicknames, guests or places.

## Decisions

### Data

A schema upgrade adds two tables:

```
person         id, name, key (unique), color (unique)
calendar_link  calendar_key (primary key), person_id
```

`key` ignores case and how accents are encoded, as it does for meals. People are listed in the order they were added, so a family can use its own order. Removing a person deletes their links in the same transaction.

The unique color also holds when two phones save at once. The form offers only free colors, so two people swap colors by way of a free one.

*Alternative:* allowing shared colors would lift the limit of six people, but then a color would no longer say who. More people would need more colors in the design system.

### Links refer to calendars by name

A calendar's position changes when the file is edited, and its address is secret, so the link uses its name. The hub refuses to start with two calendars of the same name.

Renaming a calendar in the file loses its link, and the phone page then shows it linked to nobody. Links to names that are not configured are kept, so a calendar that is taken out and put back is still linked.

*Alternative:* a `person` setting in `config.json` would need a restart for each change and could name someone who is not in the list.

### Calendars lose their color

`color` leaves the calendar's settings, the API and the display. The configuration check still accepts the key and ignores its value, whatever it is, because every existing file has it and an update must not stop the hub. Other unknown keys are still refused.

`CALENDAR_COLORS` becomes `PERSON_COLORS`, with the same six names and values.

### The hub decides whose an event is, when it answers

`combineEvents` also collects every calendar that contains each event. A pure function then takes those calendars, the title, the links and the people:

1. If any of the calendars is linked, the event belongs to the people they are linked to.
2. If not, it belongs to the people named in its title.

This runs for each `/api/state` answer and not when a feed is read, so a new person or link takes effect at the display's next poll, without waiting for calendars to refresh.

A name matches when the characters on either side of it are not letters or digits in any script. Both texts are normalized and lowercased first, and the name is taken literally, not as a pattern. JavaScript's `\b` is not used, because it treats accented letters as the ends of words.

### API

`/api/state` gains `people` and changes calendars and events:

```
people:    [{ id, name, color }]
calendars: [{ name, lastUpdated }]
events:    [{ ..., calendar: index, people: [person id] }]
```

`people` in an event follows the order of the list. `calendar` stays, for the name and for sorting.

`GET /api/manage` gains `people` and `calendars: [{ name, personId | null }]`. `POST`, `PUT` and `DELETE` work on `/api/people` as they do on `/api/meals`. `PUT /api/calendar-links/:name` with a `personId` links a calendar and `DELETE` unlinks it. All use the existing check on where a request comes from. A refusal can now point to `color` as well as `name`.

### Event rows

| Event belongs to | Bar | Label |
|---|---|---|
| One person | Their color | Their name |
| Several | Equal parts, top to bottom, in list order | Names, each in its color |
| Everyone, of three or more | `ink` | Everyone |
| Nobody | `ink-muted` | The calendar's name |

The display decides on "Everyone", since it is only a way of showing the people. With two people, both names are as short and say more.

A row keeps its height, so `fitWeek` does not change. On one line the names give way to a long title, as the calendar's name does now, and the bar stays. A day in full adds the calendar's name, so that where an event comes from can always be found.

### Sections of the phone page

Meals, People and Calendars are sections with a row of links between them. The open one is in the address after `#`, so that the back button and bookmarks work. Without one, Meals opens, which keeps the address on the display correct. `add-chores` adds its section to the same row.

## Risks / Trade-offs

- [A name that is also a word, such as Will or May, matches titles it should not] → Linking the calendar avoids it. None of this family's names is affected.
- [On a linked calendar, an event that is really for someone else shows as the calendar's person] → This is the rule the owner chose. The phone page says to leave shared calendars linked to nobody.
- [Until people are added, every event is neutral, which is plainer than today] → The setup guide has adding people follow directly after the update.
- [Events from different calendars without a person look alike] → The calendar's name is beside them wherever there is room.
- [Five or six colors in a one-line bar are thin] → It happens only when most but not all of a large family is named. The names are in the day in full.

## Migration Plan

1. Back up `data/hub.db`, as the setup guide describes.
2. Make sure that calendars in `config.json` have different names. Colors can be deleted or left.
3. Deploy. The hub adds the new tables on first start.
4. Add the family's people on the phone page, and link calendars.

To roll back, restore the backup, because the earlier version refuses data from a newer one. The earlier version also needs a color for each calendar, so keep the colors in `config.json` until the new version has proved itself.
