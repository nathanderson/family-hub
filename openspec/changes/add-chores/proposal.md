# Proposal

## Why

Regular jobs such as feeding the dog and taking out the trash are easy to forget, and hard to tell apart from ones already done. The wall display is where everyone looks, so it is the natural place to see what is left today and check it off.

## What Changes

- Add chores that repeat daily, on chosen weekdays (every week or every few weeks), or monthly, and chores that happen once.
- Let a chore name a family member, shown with their color, or be left for anyone.
- Show today's chores on the home screen and on a new Chores screen, and check them off or undo that with a touch.
- Let each chore either start fresh the next day or stay on the list as overdue until it is done.
- Add a page, served by the hub to phones on the home network, for managing chores and people.
- Store chores, people and completions on the hub, so they survive restarts and updates.

Not included: points or rewards, taking turns, reminders, a history or statistics view, showing chores on phones to check off, adding chores on the frame, and sign-in.

## Capabilities

### New Capabilities

- `chores`: When chores are due, how they appear on the display, checking them off, overdue chores, and keeping the data.
- `chore-management`: The phone page for adding, changing and removing chores and people.

### Modified Capabilities

None. The Chores destination joins the navigation bar defined by `screen-navigation`, from the `add-family-calendar` change, without altering its requirements.

## Impact

- **Order**: Depends on `add-family-calendar` for navigation, the home layout and the named colors.
- **Code**: The hub gains storage and its first endpoints that change data. The build gains a second page.
- **API**: `/api/state` gains today's chores. New endpoints record completions and manage chores and people.
- **Design system**: Components for chore rows, plus form controls for the phone page.
- **Dependencies**: None. Storage uses the SQLite built into Node.js.
- **Data**: The hub now holds something that cannot be downloaded again, so the setup guide covers backing it up.
