# Proposal

## Why

Regular jobs such as feeding the dog and taking out the trash are easy to forget, and hard to tell apart from ones already done. The wall display is where everyone looks, so it is the natural place to see what is left today and check it off.

## What Changes

- Add chores that repeat daily, on chosen weekdays (every week or every few weeks), or monthly, and chores that happen once.
- Let a chore name a family member, shown with their color, or be left for anyone.
- Let several people take turns with a chore, in an order, with turns that last one time, a week, two weeks or a month.
- Show today's chores on the home screen and on a new Chores screen, and check them off or undo that with a touch.
- Let each chore either start fresh the next day or stay on the list as overdue until it is done.
- Manage chores on the phone page, in a section beside meals, people and calendars.

Not included: points or rewards, swapping a single turn, reminders, a history or statistics view, showing chores on phones to check off, adding chores on the frame, and sign-in.

## Capabilities

### New Capabilities

- `chores`: When chores are due, how they appear on the display, checking them off, and overdue chores.
- `chore-management`: Adding, changing and removing chores on the phone page, and what happens to a person's chores when the person is removed.

### Modified Capabilities

None. The Chores destination joins the navigation bar defined by `screen-navigation`, from the `add-family-calendar` change, without altering its requirements. Storage and the phone page follow `stored-data` and `management-page`, and people follow `family-members`, from the `add-family-members` change, as they are.

## Impact

- **Order**: Depends on `add-meal-plan` for storage, safe changes and the phone page, on `add-family-calendar` for navigation and the home layout, and on `add-family-members` for people, their colors and the sections of the phone page.
- **Code**: The stored data gains chores and completions. The phone page gains a section.
- **API**: `/api/state` gains today's chores. New endpoints record completions and manage chores.
- **Design system**: Components for chore rows, plus the phone page's controls for schedules.
- **Dependencies**: None.
