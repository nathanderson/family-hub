# Proposal

This change was first built for chores. After the first use, chores became tasks, so that it covers anything there is to do, with or without a date.

## Why

Regular jobs such as feeding the dog and taking out the trash are easy to forget, and hard to tell apart from ones already done. The wall display is where everyone looks, so it is the natural place to see what is left today and check it off.

## What Changes

- Add tasks that repeat daily, on chosen weekdays (every week or every few weeks), or monthly, tasks that happen once on a date, and tasks without a due date.
- Let a task name a family member, shown with their color, or be left for anyone.
- Let several people take turns with a task, in an order, with turns that last one time, a week, two weeks or a month.
- Show today's tasks on the home screen and on a new Tasks screen, and check them off or undo that with a touch.
- Let each task either start fresh the next day or stay on the list as overdue until it is done.
- Manage tasks on the phone page, in a section beside meals, people and calendars.

Not included: points or rewards, swapping a single turn, reminders, a history or statistics view, showing tasks on phones to check off, adding tasks on the frame, and sign-in.

## Capabilities

### New Capabilities

- `tasks`: When tasks are due, how they appear on the display, checking them off, and overdue tasks.
- `task-management`: Adding, changing and removing tasks on the phone page, and what happens to a person's tasks when the person is removed.

### Modified Capabilities

None. The Tasks destination joins the navigation bar defined by `screen-navigation`, from the `add-family-calendar` change, without altering its requirements. Storage and the phone page follow `stored-data` and `management-page`, and people follow `family-members`, from the `add-family-members` change, as they are.

## Impact

- **Order**: Depends on `add-meal-plan` for storage, safe changes and the phone page, on `add-family-calendar` for navigation and the home layout, and on `add-family-members` for people, their colors and the sections of the phone page.
- **Code**: The stored data gains tasks and completions. The phone page gains a section.
- **API**: `/api/state` gains today's tasks. New endpoints record completions and manage tasks.
- **Design system**: Components for task rows, plus the phone page's controls for schedules.
- **Dependencies**: None.
