# dashboard-display Specification

## Purpose

Defines the family hub's home screen on the wall-mounted portrait display, so that anyone passing by can read the essentials at a glance.

## Requirements

### Requirement: Portrait dashboard
The system SHALL present the dashboard as a single screen that fits a 1080 x 1920 CSS pixel viewport without scrolling.

#### Scenario: Dashboard on the frame
- **WHEN** the dashboard opens in a 1080 x 1920 viewport
- **THEN** the clock, date and weather are all fully visible
- **AND** the page does not scroll in either direction

#### Scenario: Slightly smaller viewport
- **WHEN** the dashboard opens in a 1080 x 1800 viewport because system bars take up space
- **THEN** all content remains visible without overlap or scrolling

### Requirement: Legible at a distance
The dashboard SHALL render the clock time at 160 CSS pixels or larger, the current temperature at 56 or larger, and all other dashboard information at 32 or larger. Only the weather attribution is exempt, and it SHALL be at least 20 CSS pixels.

#### Scenario: Text sizes on the frame
- **WHEN** the dashboard is displayed in a 1080 x 1920 viewport
- **THEN** every text element meets its minimum size

### Requirement: Current time
The dashboard SHALL show the current time in the configured time zone and 12-hour or 24-hour format, regardless of the display device's own time zone.

#### Scenario: Minute changes
- **WHEN** the current minute changes
- **THEN** the displayed time updates within one second

#### Scenario: Device in another time zone
- **WHEN** the device's time zone differs from the configured time zone
- **THEN** the dashboard shows the time in the configured time zone

#### Scenario: Daylight saving change
- **WHEN** daylight saving time starts or ends in the configured time zone
- **THEN** the displayed time reflects the change without a reload

### Requirement: Current date
The dashboard SHALL show the weekday, month and day in the configured time zone.

#### Scenario: Midnight
- **WHEN** midnight passes in the configured time zone
- **THEN** the displayed date changes to the new day without a reload
