# Proposal

## Why

Checking off a task changes a circle and a number, and nothing more. A short, funny reward makes finishing one satisfying, for the kids most of all, and a mascot based on the family's own dog makes it theirs.

## What Changes

- Celebrate on the display when someone checks off a task: an animated dog performs, and confetti falls over the whole screen, much like the confetti in iMessage.
- Add the mascot, from animated pictures that the family made in the likeness of its dog: shaggy dark curls, floppy ears, tan beard, amber eyes, an open smile, and a blue collar with a heart tag.
- Give it three performances, chosen at random: it spins around into a play bow, gives a high five, or races across the screen and back.
- Add a longer finale, jumps for joy with extra confetti, for the last task on the list.
- Keep the celebration out of the way: touches go through it, it is silent, and an error in it leaves the rest of the display alone.

Not included: points, streaks or other scores, sound, celebrations on phones or on displays that were not touched, a setting to turn it off or to choose the mascot, and celebrations for anything other than tasks.

## Capabilities

### New Capabilities

- `task-celebration`: When the display celebrates a completed task, what the mascot and the confetti do, and how the celebration stays out of the way.

### Modified Capabilities

None. Checking off, undoing and failed saves work as `tasks` describes. The celebration covers part of a screen for a few seconds and changes nothing beneath it, so the layout requirements of `dashboard-display` and `screen-navigation` stay as they are.

## Impact

- **Order**: Builds on the tasks from `add-chores`, which are already in the code. It touches none of that change's requirements, so either can be archived first.
- **Code**: The display gains the mascot, the confetti and what starts them. The hub does not change.
- **API and stored data**: None.
- **Dependencies**: None.
- **Repository**: The mascot's pictures are part of the display, so committing them publishes them with the code. The photo and the first example picture are not included.
