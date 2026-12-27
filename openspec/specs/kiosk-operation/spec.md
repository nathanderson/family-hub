# kiosk-operation Specification

## Purpose

Defines how the wall display keeps itself current and recovers from problems without anyone having to touch it.

## Requirements

### Requirement: Automatic updates
The display SHALL request current data from the hub at least once a minute while the hub is reachable.

#### Scenario: Hub has new data
- **WHEN** the hub's data changes
- **THEN** the display shows it within 2 minutes without user action

### Requirement: Loss of connection to the hub
The display SHALL keep running with its last received data when the hub is unreachable, and SHALL show an unobtrusive connection notice once 5 minutes have passed since the last successful update.

#### Scenario: Hub restarts briefly
- **WHEN** the hub is unreachable for 2 minutes
- **THEN** the dashboard keeps showing the time and last data, with no notice

#### Scenario: Hub stays unreachable
- **WHEN** 5 minutes have passed since the last successful update
- **THEN** the dashboard shows the connection notice
- **AND** the clock keeps running

#### Scenario: Hub returns
- **WHEN** the hub becomes reachable again
- **THEN** the display resumes updates and removes the notice within 2 minutes without user action

### Requirement: Nightly reload
The display SHALL reload itself once a night at 3:00 AM in the configured time zone, provided the hub is reachable.

#### Scenario: Normal night
- **WHEN** the reload time arrives and the hub is reachable
- **THEN** the display reloads once and returns to the dashboard

#### Scenario: Hub unreachable at reload time
- **WHEN** the reload time arrives and the hub is unreachable
- **THEN** the display does not reload and keeps showing the dashboard
- **AND** it reloads after the hub becomes reachable again

### Requirement: New versions
The display SHALL load a newly deployed version of the application without anyone touching the device.

#### Scenario: New version deployed
- **WHEN** a new version of the hub is running
- **THEN** the display reloads into it within 2 minutes

#### Scenario: Version unchanged
- **WHEN** the hub restarts with the same version
- **THEN** the display does not reload

### Requirement: Recovery from display errors
The display SHALL recover automatically from an unexpected error that prevents the dashboard from rendering.

#### Scenario: Dashboard fails to render
- **WHEN** an unexpected error stops the dashboard from rendering
- **THEN** a simple message is shown instead of a blank screen
- **AND** the display retries after 60 seconds, when the hub is reachable
