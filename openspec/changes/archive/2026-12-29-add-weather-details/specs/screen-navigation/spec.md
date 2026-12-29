# Spec Delta

## MODIFIED Requirements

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
