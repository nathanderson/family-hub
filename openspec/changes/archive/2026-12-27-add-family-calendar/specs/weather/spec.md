# Spec Delta

## MODIFIED Requirements

### Requirement: Daily forecast
The system SHALL show a forecast for each day on the Our Week screen, with that day's name, with its condition icon, high and low.

#### Scenario: Forecast available
- **WHEN** forecast data is available
- **THEN** today and the six days after it each show their forecast

#### Scenario: Day changes before new data arrives
- **WHEN** midnight passes and the latest data was retrieved the previous day
- **THEN** today's outlook uses the entry for the new date
- **AND** the previous day is not shown

#### Scenario: Weather unavailable
- **WHEN** weather is unavailable
- **THEN** the days and events appear without a forecast
