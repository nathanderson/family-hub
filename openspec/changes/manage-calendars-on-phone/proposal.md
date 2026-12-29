# Proposal

## Why

Adding, renaming or removing a calendar means editing `config.json` on the hub's computer and restarting the hub. Everything else the family manages is on the phone page, where calendars can only be linked to people.

## What Changes

- Add, edit and remove calendars on the phone page. Changes take effect without a restart.
- Check an address before saving it, and say what is wrong if it does not lead to a calendar.
- Suggest a name for a new calendar from the one its feed gives itself.
- Tell calendars apart on the phone page by the site and the feed's own name. A saved address is never shown again, only replaced, because the page has no sign-in.
- Keep a calendar's link to a person when it is renamed.
- **BREAKING**: Keep calendars in the stored data instead of `config.json`. The hub copies them, with their links, the first time it starts with this version. After that it ignores `calendars` in the file.
- Keep other accounts on the hub's computer from reading the stored data and its backups, which now hold secret addresses.

Not included: changing the order of calendars, showing or copying a saved address, signing in to Google or another service, pausing a calendar, linking a calendar to several people, and a sign-in for the phone page.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `family-calendar`: Calendars are managed on the phone page and kept in the stored data. Those in the configuration file are copied once. Addresses are checked before they are saved, and are never sent to phones either.
- `family-members`: Links to people belong to the calendars in the list, last through renaming and end when a calendar is removed.
- `stored-data`: Other accounts on the computer cannot read the stored data.

## Impact

- **Code**: The store gains calendars. The hub starts and stops feeds while it runs. The Calendars section of the phone page is rebuilt. The preview reads calendars from the stored data.
- **API**: New endpoints check an address and manage calendars. They replace `/api/calendar-links`. `/api/manage` gains each calendar's id, site and feed name. `/api/state` keeps its shape.
- **Data**: One schema upgrade. Earlier versions refuse the upgraded data, so going back needs the backup that each deploy makes.
- **Documentation**: `docs/setup.md`, `README.md` and `config.example.json` no longer describe calendars as part of the configuration.
- **Dependencies**: None.
