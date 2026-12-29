# screen-navigation Specification

## Purpose

Lets anyone move between the display's screens with one touch, and makes sure the home screen is what people normally find on the wall.

## Requirements

### Requirement: Navigation bar
The display SHALL show a navigation bar at the bottom of every screen, with one labeled destination for each screen except the About and Weather screens, and the current one marked by more than color.

#### Scenario: Open the calendar
- **WHEN** someone touches Our Week
- **THEN** the week opens with Our Week marked as current

#### Scenario: Inside a screen
- **WHEN** one day of the week is open
- **THEN** Our Week is still marked as current, and touching it returns to the week

#### Scenario: On the About screen
- **WHEN** the About screen is open
- **THEN** the navigation bar is shown with no destination marked as current

#### Scenario: On the Weather screen
- **WHEN** the Weather screen is open
- **THEN** the navigation bar is shown with no destination marked as current

#### Scenario: While the hub is unreachable
- **WHEN** the display has data but cannot reach the hub
- **THEN** navigation still works

### Requirement: Touch targets
Every control on the display SHALL be at least 72 CSS pixels high and wide.

#### Scenario: Navigation on the frame
- **WHEN** the display is shown in a 1080 x 1920 or 1080 x 1800 viewport
- **THEN** every control is fully visible and at least 72 by 72 CSS pixels

### Requirement: Return to the home screen
The display SHALL return to the home screen after 2 minutes without a touch, and SHALL open on the home screen whenever it loads.

#### Scenario: Left on the calendar
- **WHEN** Our Week or one of its days is open and nobody touches the display for 2 minutes
- **THEN** the home screen is shown

#### Scenario: Still reading
- **WHEN** someone scrolls a day's events before the 2 minutes are up
- **THEN** the 2 minutes start again
