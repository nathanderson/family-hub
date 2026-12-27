# weather Specification

## Purpose

Provides glanceable weather for the family's configured location and stays honest about data that is old or missing.

## Requirements

### Requirement: Current conditions
The system SHALL show the current temperature and a condition, as both an icon and words, for the configured location.

#### Scenario: Conditions available
- **WHEN** current weather data is available
- **THEN** the dashboard shows the location name, temperature, condition icon and condition text

#### Scenario: Clear sky at night
- **WHEN** the sky is clear and it is night at the location
- **THEN** the dashboard shows a night icon rather than a sun

#### Scenario: Unrecognized condition
- **WHEN** the weather source reports a condition the system does not recognize
- **THEN** the dashboard shows the temperature with a neutral icon and no error

### Requirement: Today's outlook
The system SHALL show today's high, low and chance of precipitation.

#### Scenario: Outlook available
- **WHEN** forecast data for today is available
- **THEN** the dashboard shows today's high, low and precipitation chance as a percentage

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

### Requirement: Temperature units
The system SHALL show all temperatures as whole degrees in the configured unit, Fahrenheit or Celsius.

#### Scenario: Fahrenheit configured
- **WHEN** the configured unit is Fahrenheit
- **THEN** every temperature is shown in Fahrenheit, rounded to a whole degree

### Requirement: Weather refresh
The system SHALL refresh weather data at least every 15 minutes while the weather source is reachable, regardless of how many displays are open.

#### Scenario: Regular refresh
- **WHEN** the weather source has newer data
- **THEN** the dashboard reflects it within 17 minutes without user action

#### Scenario: Several displays open
- **WHEN** more than one display is open
- **THEN** the number of requests to the weather source does not increase

### Requirement: Old weather data
The system SHALL keep showing the last retrieved weather when a refresh fails, and SHALL show when it was last updated once it is more than 60 minutes old.

#### Scenario: Brief failure
- **WHEN** refreshes fail and the data is 30 minutes old
- **THEN** the dashboard shows the weather as normal

#### Scenario: Longer failure
- **WHEN** the data is more than 60 minutes old
- **THEN** the dashboard still shows it, with the time it was last updated

#### Scenario: Source recovers
- **WHEN** a refresh succeeds after a failure
- **THEN** the dashboard shows the new data and removes the last-updated notice

### Requirement: Unavailable weather
The system SHALL show a short "weather unavailable" message in place of weather data when no data has been retrieved or the data is more than 6 hours old.

#### Scenario: No data yet
- **WHEN** the hub has never successfully retrieved weather
- **THEN** the weather area shows the unavailable message
- **AND** the clock and date work normally

#### Scenario: Data too old
- **WHEN** the latest data is more than 6 hours old
- **THEN** the dashboard replaces the weather with the unavailable message

### Requirement: Weather attribution
The system SHALL show visible credit to the weather data source, including its web address, on the About screen, which SHALL be one touch away from every screen that displays weather data.

#### Scenario: Credit is touched
- **WHEN** someone touches the credit on the display
- **THEN** the display stays on the About screen

#### Scenario: Finding the credit
- **WHEN** someone touches the (i) button on a screen showing weather
- **THEN** the credit is visible without scrolling
