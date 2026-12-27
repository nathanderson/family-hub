# Proposal

## Why

"What's for dinner?" depends on what else is happening that day, and Our Week already shows that. Planning dinners there puts both in one place, chosen from meals the family already makes.

This comes before chores because it is smaller and needs the same groundwork: data the hub keeps, a page for phones, and changes made by touch.

## What Changes

- Keep a list of meals, each just a name, on a page the hub serves to phones on the home network.
- Assign a meal to a day as its dinner, by touching the day in Our Week and choosing from the list. Change or clear it the same way.
- Show each day's dinner on Our Week, always visible, for today and the next six days.
- Store meals and dinners on the hub, so they survive restarts and updates.

Not included: other meals of the day, dinners that repeat every week, recipes, ingredients, shopping lists, planning beyond the days on Our Week, dinner on the home screen, typing on the frame, assigning meals on the phone, and sign-in.

## Capabilities

### New Capabilities

- `meal-plan`: Showing each day's dinner on the display and choosing it there.
- `meal-list`: Adding, renaming and removing the meals to choose from.
- `management-page`: The page for phones that household lists are managed on, and which requests may change data. Chores will join it.
- `stored-data`: Keeping what the family enters through restarts, crashes and updates.

### Modified Capabilities

- `family-calendar`: A day on Our Week with a dinner and no events shows the dinner instead of a note that nothing is planned.

`family-calendar` is introduced by `add-family-calendar`, which has to be archived before this change is.

## Impact

- **Order**: Depends on `add-family-calendar`. `add-chores` depends on this change for storage, safe changes and the phone page.
- **Code**: The hub gains storage and its first endpoints that change data. The build gains a second page. Fitting the week on one screen has to leave room for dinners.
- **API**: `/api/state` gains the meals and the coming dinners. New endpoints set dinners and manage meals.
- **Design system**: A dinner row, a dinner control, a list to choose from, and form controls for the phone page.
- **Dependencies**: None. Storage uses the SQLite built into Node.js.
- **Data**: The hub now holds something that cannot be downloaded again, so the setup guide covers backing it up.
- **Network**: Phones must be able to reach the hub over the home network, which the frame does not need while it is connected by USB.
