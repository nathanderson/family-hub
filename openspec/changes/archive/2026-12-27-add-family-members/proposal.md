# Proposal

## Why

The first question people bring to the wall is "who is this for?", and today an event answers only "which calendar is it from?". Once the hub knows who is in the family, a color can always mean a person, for events now and for chores next.

## What Changes

- Keep a list of family members, each with a name and a color of their own, managed on the phone page.
- Link a calendar to a person on the phone page, optionally, so that all of its events are theirs.
- Give events from calendars that are not linked to the people named in their titles, so "Reese FCW game" is Reese's.
- Show an event's people by color: a split bar for several people, and "Everyone" when it is for the whole family. Home and an opened day name them beside the event.
- Name everyone in a legend on Our Week, which leaves its rows more room. Touching a name shows only that person's events, on the week and on a day opened from it.
- **BREAKING**: Remove colors from calendars. An event with no person has a neutral bar and its calendar's name. A `color` left in `config.json` is ignored, so existing files keep working.
- **BREAKING**: Require calendar names to be different from each other, because links refer to them.
- Divide the phone page into sections for meals, people and calendars.

Not included: nicknames, linking a calendar to several people, assigning single events by hand, filtering on Home or by several people at once, remembering a filter, photos, sign-in, and adding calendars or editing their addresses on the phone page.

## Capabilities

### New Capabilities

- `family-members`: The people in the family, their colors, the calendars linked to them, and how the hub decides whose an event is.

### Modified Capabilities

- `family-calendar`: Calendars have no color and need different names. Events show their people, or their calendar when they have none. An event on several calendars belongs to the people of all of them. Our Week has a legend that also filters.
- `management-page`: The page has sections.

## Impact

- **Order**: Builds on `add-family-calendar` and `add-meal-plan`. `add-chores` depends on this change for people and for the sections of the phone page.
- **Code**: The stored data gains people and calendar links. The configuration, event rows, Our Week and phone page change.
- **API**: `/api/state` gains people, and events say whose they are. Calendars lose their color. New endpoints manage people and calendar links.
- **Design system**: The six calendar colors become colors for people. New are the split bar, the neutral bars, the legend, a color picker and the phone page's sections.
- **Documentation**: `config.example.json` and `docs/setup.md` no longer give calendars a color.
- **Dependencies**: None.
