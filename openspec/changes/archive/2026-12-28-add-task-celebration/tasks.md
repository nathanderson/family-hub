# Tasks

## 1. The dog

- [x] 1.1 Settle on a dog that the family recognizes; verify that the family has chosen it (their own four GIFs, after a vector dog and painted ones were turned down)
- [x] 1.2 Turn the GIFs into strips of frames with a thin light outline and the feet on one line; verify by screenshots on `--ground` that the dog and its movement lines stand out
- [x] 1.3 Add the development page `celebration.html` with the frame rate, and limit the development server to the source code; verify that it plays there, that `npm run build` leaves it out of `dist`, that `config.json` and the data are refused, and that the README says how to open it

## 2. Confetti

- [x] 2.1 Write how pieces start, fall, sway, flip and fade as functions of elapsed time, with the limit of 300; verify unit tests cover the limit, a long gap between frames, and that every piece is gone in time for the spec's limits
- [x] 2.2 Draw them on a canvas over the whole window in the colors from `tokens.css`, ending quietly on an error or without a canvas context; verify component tests cover both failures, and compare a recording with iMessage's confetti by eye
- [x] 2.3 Add the usual and the finale's amounts to the development page and try them on the frame together with the dog (needs the owner); verify 30 frames per second or more, and adjust the number of pieces if needed

## 3. Celebrating tasks

- [x] 3.1 Write the rules from design.md's table, the choice of finale, and the random choice without repeats as plain functions; verify unit tests cover every cell of the table, one task only, and an unfinished task without a due date
- [x] 3.2 Add the overlay beside the screen in `App.tsx`, started and stopped by `onToggle` and ended by timers, verify component tests cover celebrating from Home and Tasks, none for a poll, a load or an undo, an undo that stops it, opening another screen, a failed save, and removal in time
- [x] 3.3 Give the overlay its own error boundary and the still dog for reduced motion; verify component tests cover an error in the dog, after which the task is done and the dashboard is still shown, and reduced motion without confetti
- [x] 3.4 Add a browser test that touches a row and a navigation button beneath the dog; verify both respond and that nothing on the screen moves

## 4. Performances

- [x] 4.1 Play each strip from its first frame for its number of rounds, with the dog appearing and leaving; verify on the development page that each ends within the spec's time
- [x] 4.2 Move the zoomies across the screen in step with their frames; verify by screenshots that the dog moves the way it faces
- [x] 4.3 Use the jumps for the finale and the other three for other tasks; verify component tests show that consecutive tasks get different performances and the last one gets the finale

## 5. Integration checks

- [x] 5.1 Describe the celebration in section 5 of `docs/setup.md`, with Android's "Remove animations" as the way to calm it; verify the setting's name against the frame
- [x] 5.2 Add browser tests for a usual celebration, three quick tasks, the finale and reduced motion, at 1080 x 1920 and 1080 x 1800; verify the overlay is gone afterwards and the layout is as before
- [x] 5.3 Run `npm run check`; verify everything passes
- [x] 5.4 Deploy it and use the frame (needs the owner); verify each performance and the finale run smoothly, quick touches all count, and the dog can be seen clearly from across the room

## Workflow follow-up

- Archive this change after the family has used it on the frame.
