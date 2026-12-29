# Design

## Context

See proposal.md for why. `state.dinners` already reaches the display, and `dinnerOn` finds a day's dinner. Our Week shows it with `DinnerRow`, at the sizes for reading up close.

On the home screen, `useSharedSpace` measures the Today and Tasks sections and decides how many rows of each fit. It counts everything in a section except its `[data-list]` element as taken.

## Goals / Non-Goals

**Goals:**
- One dinner row component for both screens.
- No change to how events and tasks share the space that is left.

**Non-Goals:**
- A touch target. Events on the home screen aren't touchable either, and a second way to choose dinners isn't needed yet.

## Decisions

**The row goes in the Today section, after the event list and outside `[data-list]`.** Its height is then taken off the shared space without changing the calculation. Inside the list, it would be mistaken for room that events can use. A section of its own would cost a heading and a line, about the height of another event.

**The row needs its own columns on the home screen.** `DinnerRow` uses its parent's grid, which the event list doesn't share with its siblings. A wrapper with the same `columns` class lines up, because both hold their first column at the width of the longest time.

**`DinnerRow` gets a size for the wall.** The home screen's text has to be 32 px or larger, and the row now uses 28 px. The wall size uses `--text-body` for the name and `--text-label` for the word "Dinner", as events there do.

**The space is measured again when a dinner appears or goes.** `useSharedSpace` measures when the number of events or the tasks change, or when an observed element is resized. A new row does none of these, so whether there is a dinner becomes one of its inputs.

**The dinner stays until midnight.** The hub doesn't know when the family eats, so any earlier time would be a guess.

## Risks / Trade-offs

- [On a busy day, the row takes the place of about one event or task] → What is hidden is counted, and one touch away.
- [The least room is at 1080 x 1800 with text at 130%] → The browser tests cover the busiest home screen with a dinner at that size.
