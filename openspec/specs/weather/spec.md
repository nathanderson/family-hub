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

### Requirement: Weather screen
Touching the weather on the home screen SHALL open a Weather screen, and the home screen SHALL show that the weather can be touched.

#### Scenario: Open
- **WHEN** someone touches the current weather or today's outlook on the home screen
- **THEN** the Weather screen opens

#### Scenario: Weather unavailable
- **WHEN** the home screen shows that weather is unavailable
- **THEN** touching that message does nothing

### Requirement: Leaving the Weather screen
The Weather screen SHALL have a close button marked with an X in its top right corner that returns to the home screen, and SHALL also be left by any destination in the navigation bar and by the display's return to the home screen when nobody uses it.

#### Scenario: Closed
- **WHEN** someone touches the X on the Weather screen
- **THEN** the home screen is shown

#### Scenario: Go elsewhere
- **WHEN** someone touches Our Week or Tasks in the navigation bar on the Weather screen
- **THEN** that screen is shown

#### Scenario: Left open
- **WHEN** the Weather screen is open and nobody touches the display for 2 minutes
- **THEN** the home screen is shown

### Requirement: Weather details for today
The Weather screen SHALL show the current temperature, condition and what it feels like, and today's high, low, chance of precipitation, wind speed, humidity, highest UV index, sunrise and sunset. Wind SHALL be in miles per hour with Fahrenheit and in kilometers per hour with Celsius, and sunrise and sunset SHALL be in the configured time zone and clock format.

#### Scenario: Details available
- **WHEN** the Weather screen opens with complete data
- **THEN** each of these is shown with a label

#### Scenario: Celsius configured
- **WHEN** the configured unit is Celsius
- **THEN** temperatures are in Celsius and wind is in kilometers per hour

#### Scenario: One detail missing
- **WHEN** the weather source gives no UV index
- **THEN** a dash takes its place, and everything else is shown as usual here and on the home screen

### Requirement: Coming hours
The Weather screen SHALL show the forecast for the next 12 hours in steps of two hours, each with its time, condition icon, temperature and chance of precipitation.

#### Scenario: Afternoon
- **WHEN** the Weather screen is open at 2:20 PM
- **THEN** it shows 3 PM, 5 PM, 7 PM, 9 PM, 11 PM and 1 AM

#### Scenario: Night hours
- **WHEN** a clear hour falls after sunset
- **THEN** it has a night icon rather than a sun

#### Scenario: Older data
- **WHEN** the latest weather was retrieved 5 hours ago
- **THEN** hours that have passed are not shown, and six coming ones still are

### Requirement: Three-day forecast
The Weather screen SHALL show a forecast for each of the three days after today, with the day's name, condition as an icon and words, high, low and chance of precipitation.

#### Scenario: Forecast on a Monday
- **WHEN** the Weather screen is open on a Monday
- **THEN** it shows Tuesday, Wednesday and Thursday

#### Scenario: Midnight
- **WHEN** midnight passes while the Weather screen is open
- **THEN** today's details and the three days move on to the new date

### Requirement: Old or missing weather on the Weather screen
The Weather screen SHALL follow the same rules as the home screen for weather that is old or unavailable.

#### Scenario: Old data
- **WHEN** the data is more than 60 minutes old
- **THEN** the Weather screen shows the time it was last updated

#### Scenario: Becomes unavailable while open
- **WHEN** the data becomes more than 6 hours old while the Weather screen is open
- **THEN** it shows that weather is unavailable, and can still be closed

### Requirement: Legible Weather screen
The Weather screen SHALL render all text at 32 CSS pixels or larger and fit without scrolling.

#### Scenario: On the frame
- **WHEN** the Weather screen is shown in a 1080 x 1920 or 1080 x 1800 viewport
- **THEN** everything on it is fully visible without overlap or scrolling
