# Design

## Context

See proposal.md for motivation. What shapes the approach:

- `App.tsx` gives Home and the Tasks screen the same `onToggle`, which calls `change(toggleTask(task))`. The change shows at once, and is taken back if the hub does not save it.
- New state also arrives from polling, so a task can become done without anyone touching this display.
- On Home, rows keep their places for 10 seconds after a touch (`useHomeOrder`).
- An error while rendering replaces the whole display for 60 seconds (`ErrorBoundary`).
- The frame has a 1080 x 1920 window with a pixel ratio of 1, Chromium 124 and 2 GB of memory. How well it animates has not been measured.
- The display has no animations yet, and few dependencies.

## Goals / Non-Goals

**Goals:**

- The dog is recognizable as the family's own, from across a room.
- At least 30 frames per second on the frame, and no delay to touches.
- Another performance can be added without touching what starts it.

**Non-Goals:**

- A general system for animations, overlays or notifications.
- Drawing the dog in code. It was tried twice, and the family did not find it close enough.

## Decisions

### A touch starts it, not new data

`onToggle` in `App.tsx` starts a celebration when the touched task was not done, and stops any that is running when it was. Starting it from differences between states would also celebrate what other displays did, and could do so again after a reload.

It starts with the touch and does not wait for the hub. If the save fails, the task returns to its earlier state with the usual message, after the celebration has begun. Waiting could delay the reward by up to 10 seconds in the worst case, and failed saves are rare.

The finale is due when every other listed task is already done in the state on screen, which includes changes that the hub has not confirmed.

### One overlay above every screen

The celebration is drawn in `Display`, beside the screen and not within it, so it goes on if someone opens another screen. It is fixed over the whole window, has `pointer-events: none`, and is hidden from assistive technology.

The dog is about 480 px tall and stands on the navigation bar's top edge. That covers the lower part of the task list for about 3 seconds. The rows there stay in place and still take touches.

*Alternative:* the dog over the clock and the weather would leave the tasks readable, but would be far from the finger and from the task it celebrates.

### What happens when tasks are done quickly

| While this runs | Another task is done | The last task is done | A task is undone |
| --- | --- | --- | --- |
| Nothing | Performance and confetti | Finale | Nothing |
| A performance | More confetti; the dog carries on | The finale takes its place | All of it stops |
| The finale | Cannot happen | Cannot happen | All of it stops |

These rules, the random choice and the rule against repeating a performance are plain functions apart from the drawing, so that they can be tested without it.

### The dog is a strip of frames for each performance

The family supplied four GIFs of 12 frames, about 362 px square with a transparent background, and chose them over everything drawn for this change:

| Performance | One round | Rounds | When |
| --- | --- | --- | --- |
| Spin into a play bow | 1.44 s | 2 | Any task |
| High five | 1.8 s | 2 | Any task |
| Zoomies | 1.8 s | 2 | Any task |
| Jumps for joy | 1.8 s | 3 | The last task |

Each is saved as one WebP image with its frames side by side, 376 px each and about 240 KB together. CSS moves the strip along one frame at a time. The zoomies also move the dog 300 px to the right and back, in step with the frames that run each way.

- The dog and the lines that show its movement are nearly as dark as the display's `--ground`. A thin light outline, added when the strips were made, keeps them visible.
- The first frame of each is the sitting dog, which is what reduced motion shows.
- The four take about 27 MB of memory once decoded. They are requested when the display loads, so that the first celebration does not wait for them.

*Alternatives:* A GIF in the page can start in the middle, because the browser shares its timing between uses, and cannot be told how often to play. A vector dog and one painted in code were both turned down for their likeness. Bending the example picture kept the likeness, but its legs could not move.

### Confetti is a small canvas of our own

About 150 pieces start above the top edge and fall over the full width. They sway, turn and flip, and fade at the end. The finale has about 300, which is also the most there can be at once, however many tasks are done. Colors are the people's six plus `--sun` and `--rain`, read from `tokens.css`. Movement is computed from elapsed time, so a slow frame makes it less smooth and not longer.

*Alternatives:* `canvas-confetti` does this too, but it is a dependency with a license notice for about a hundred lines of code. An element for each piece would be more work for the browser than one canvas.

### It ends by the clock, and fails alone

Timers end the celebration, not the end of an animation, which might never be reported. Then the overlay is removed, so nothing is drawn while the display is idle.

The overlay has an error boundary of its own that shows nothing. React does not catch errors in animation callbacks, so the confetti catches its own and ends. Without a canvas context there is no confetti, and the dog still performs.

With `prefers-reduced-motion`, which Android's "Remove animations" sets, the sitting dog appears still for 3 seconds, without confetti.

### A page for trying it out

`src/web/celebration.html` has a button for each performance and shows the frame rate. It exists only on the development server, because the build does not include it. Without it, seeing the finale would mean finishing every task. The development server serves only the source code, so that opening it to the network does not expose `config.json` or the family's data.

## Risks / Trade-offs

- [The pictures are enlarged by about a quarter, and have 7 to 8 frames a second] → That suits their style. Larger originals can take their place without other changes.
- [Committing the pictures publishes them] → The owner decides before the first commit.
- [The frame cannot keep up] → Measure the dog and the confetti there early. Then reduce the pieces first.
- [The novelty wears off, or it is annoying with many tasks] → It is short, silent and never in the way of a touch. A setting can follow if the family asks for one.
- [Undoing and repeating a task gives endless celebrations] → Accepted. It is harmless, and nothing is counted.
