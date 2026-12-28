# Tasks

## 1. Design

- [x] 1.1 Rename the design system's calendar colors as colors for people, and add the split bar, the neutral bars for everyone and nobody, the color picker and the phone page's sections; verify contrast is at least 4.5:1 for names and 3:1 for bars on `ground` and `surface`, and that a chosen color and the current section are marked by more than color
- [x] 1.2 Design event rows for one person, several, everyone and nobody on Home, Our Week (detailed and one line) and a day in full, the legend on Our Week (usual, busy, one person's events, a day opened from there, six people, with a notice), and the phone page's People (none, some, six, adding, editing, removing, errors) and Calendars (linked, not linked, none configured); verify the owner has approved them

## 2. People, links and calendars on the hub

- [x] 2.1 Add people and calendar links to the store with a schema upgrade; verify tests cover upgrading a file that holds meals and dinners without losing them, a repeated name or color, and removing a person who has linked calendars
- [x] 2.2 Remove colors from calendar settings and require different names, and update `config.example.json` and the calendar section of `docs/setup.md`; verify tests cover a file with old colors, an unknown color, two names that differ only by case, and that no message contains an address
- [x] 2.3 Implement whose an event is as a pure function, and have `combineEvents` collect every calendar of an event; verify unit tests cover each scenario of "Events of a linked calendar", "Events that name people" and "Same event on several calendars", as well as accented names, names of two words and names with punctuation
- [x] 2.4 Add people to `/api/state` and to its events, and remove calendar colors; verify API tests cover a person and a link added after the feed was read, and that addresses still appear in no response
- [x] 2.5 Add the endpoints for people and calendar links with validation shared with the phone page; verify tests cover each invalid entry and that the error names its field, a seventh person, an unknown calendar or person, repeated requests, and requests from other websites

## 3. Display

- [x] 3.1 Show people on event rows in place of calendar colors; verify component tests cover one person, several, everyone, two people in a family of two, and nobody, each on Home, on Our Week without names, and on a day in full with the calendar's name
- [x] 3.2 Add the legend to Our Week and to a day in full, with a notice on its own line; verify component tests cover five people, six, long names, no people, and a notice
- [x] 3.3 Show one person's events when they are touched in the legend; verify tests cover shared events, everyone's, nobody's, details regained, counts, a day with none, an unavailable calendar, opening a day and going back, touching again, someone else, a removed person, the return to Home, and use while the hub is unreachable
- [x] 3.4 Extend the browser tests with events for several people and the legend; verify the fullest week still fits at 1080 x 1920 and 1080 x 1800 and at 100% and 130% text, also with a legend and a notice, a long title on one line keeps its bar, the legend's buttons are at least 72 px high and nothing in it overlaps with six people, and screenshots match the designs

## 4. Phone page

- [x] 4.1 Divide the phone page into Meals, People and Calendars; verify tests cover moving between them, the back button, opening a section by its address, and Meals opening without one
- [x] 4.2 Build the People section; verify component tests cover adding several in a row, renaming, recoloring, a full list, confirming a removal that names linked calendars, each message, and keeping entries when a save fails
- [x] 4.3 Build the Calendars section; verify component tests cover linking, unlinking, no calendars, no people yet, and a link that was not saved
- [x] 4.4 Verify the page in browser tests at 360 and 430 px wide, with touch and with a keyboard only, and that a person added and linked there appears on the display's events
- [x] 4.5 Document people, linking and how names in titles are matched in `docs/setup.md`, with the steps for updating and rolling back; verify the rollback steps with a copy made by the documented command

## 5. Integration checks

- [x] 5.1 Run `npm run check` with outside network access blocked; verify everything passes
- [x] 5.2 Add Nathan, Lindsey, Reese, Colby and Noa and link the family's real calendars from a phone (needs the owner); verify a week of events shows the right people and is easy to read on the frame

## Workflow follow-up

- Implement and archive this change before `add-chores`, which builds on its people and on the sections of the phone page.
