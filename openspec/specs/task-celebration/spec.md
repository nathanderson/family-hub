# task-celebration Specification

## Purpose

Rewards whoever completes a task on the wall display with a short performance by the family's dog and falling confetti, without getting in the way of using the display.

## Requirements

### Requirement: Celebrating a completed task
The display SHALL celebrate as soon as someone marks a task done on it, with a performance by the mascot and confetti falling over the whole screen.

#### Scenario: Task checked off
- **WHEN** someone touches a task that is not done, on the home screen or the Tasks screen
- **THEN** the mascot performs and confetti falls from the top of the screen, without waiting for the hub

#### Scenario: Done on another display
- **WHEN** a task is marked done on one display while another is open
- **THEN** the other display shows the task as done without celebrating

#### Scenario: Display loads
- **WHEN** the display loads and some or all of today's tasks are already done
- **THEN** it does not celebrate

#### Scenario: Not saved
- **WHEN** the hub does not save the completed task
- **THEN** the task returns to its earlier state with the usual message, whether or not the celebration is over

### Requirement: The mascot
The mascot SHALL be a drawn dog in the likeness of the family's own, with shaggy dark curls, floppy ears, a tan beard, amber eyes and a blue collar with a heart tag, and SHALL stand out from the display's dark background.

#### Scenario: Seen from across the room
- **WHEN** the mascot appears on the frame
- **THEN** its whole outline can be told apart from the background

#### Scenario: Different performances
- **WHEN** the mascot is seen from the front in one performance and from the side in another
- **THEN** it has the same colors, coat and collar in both

### Requirement: Varied performances
The mascot SHALL have at least three different performances for completed tasks, chosen at random, and SHALL NOT give the same one twice in a row.

#### Scenario: Two tasks, one after the other
- **WHEN** a task is completed after the celebration of the one before has ended, and others are left to do
- **THEN** the mascot gives a different performance from the last one

### Requirement: Finale
Completing the last task on the list SHALL bring a finale, with a performance of its own and more confetti than usual. The list includes overdue tasks and tasks without a due date.

#### Scenario: Last task
- **WHEN** someone marks a task done and every other listed task is already done
- **THEN** the mascot performs the finale

#### Scenario: Something without a due date is left
- **WHEN** someone completes the last task due today while a task without a due date is not done
- **THEN** the usual celebration is shown and not the finale

#### Scenario: Only one task
- **WHEN** the only task on the list is marked done
- **THEN** the mascot performs the finale

### Requirement: Short celebrations
A celebration SHALL be over within 4 seconds of the last task that was completed, or 6 seconds for the finale, and SHALL leave the screen as it would be without it.

#### Scenario: Ends by itself
- **WHEN** a task was completed 4 seconds ago, was not the last one, and nobody has touched the display since
- **THEN** neither the mascot nor confetti is on the screen

### Requirement: Several tasks in quick succession
Completing another task during a celebration SHALL add confetti without restarting the mascot's performance, unless it is the last task.

#### Scenario: Three tasks at once
- **WHEN** someone checks off three tasks within 2 seconds and others are left to do
- **THEN** each touch adds confetti, up to a limit that keeps the display responsive
- **AND** the mascot finishes the performance it began with the first

#### Scenario: Last task during a performance
- **WHEN** the last task is completed while the mascot is performing for another
- **THEN** the finale takes the place of that performance

### Requirement: Undoing a task
Marking a task as not done SHALL NOT be celebrated, and SHALL end a celebration that is running.

#### Scenario: Touched by mistake
- **WHEN** someone touches a task and touches it again during the celebration
- **THEN** the mascot and the confetti disappear at once

### Requirement: Staying out of the way
A celebration SHALL NOT block or delay touches, move anything on the screen, or make a sound.

#### Scenario: Touch through the mascot
- **WHEN** someone touches a task or a button that the mascot or confetti covers
- **THEN** it responds as it would without the celebration

#### Scenario: Another screen opened
- **WHEN** someone opens another screen during a celebration
- **THEN** that screen opens at once

### Requirement: Reduced motion
When the device asks for less motion, the display SHALL show the mascot without movement and without confetti.

#### Scenario: Animations removed on the frame
- **WHEN** Android is set to remove animations and a task is completed
- **THEN** the mascot appears, stays still and disappears within the usual time

### Requirement: Failure of a celebration
An error in a celebration SHALL NOT affect the rest of the display.

#### Scenario: Celebration cannot be shown
- **WHEN** the mascot or the confetti fails while a task is being completed
- **THEN** the task is marked done as usual, with no error on the screen
