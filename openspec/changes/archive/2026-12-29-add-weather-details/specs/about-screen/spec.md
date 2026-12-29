# Spec Delta

## MODIFIED Requirements

### Requirement: Leaving the About screen
The About screen SHALL have a close button marked with an X in its top right corner that returns to the screen it was opened from. It SHALL also be left by touching any destination in the navigation bar, and by the display's return to the home screen when nobody uses it.

#### Scenario: Closed
- **WHEN** someone opens the About screen from Tuesday on Our Week and touches the X
- **THEN** Tuesday is shown again

#### Scenario: Closed after midnight
- **WHEN** the About screen was opened from a day that is no longer on Our Week, and someone touches the X
- **THEN** Our Week is shown

#### Scenario: Opened from the Weather screen
- **WHEN** someone opens the About screen from the Weather screen and touches the X on each
- **THEN** the Weather screen is shown, and then the home screen

#### Scenario: Go to Our Week
- **WHEN** the About screen is open and someone touches Our Week
- **THEN** the week is shown

#### Scenario: Left open
- **WHEN** the About screen is open and nobody touches the display for 2 minutes
- **THEN** the home screen is shown
