# hub-hosting Specification

## Purpose

Defines how the hub runs on a computer in the home, how it is configured, and how devices on the home network reach it.

## Requirements

### Requirement: Home network access
The hub SHALL serve the display application and its data from a single address reachable by devices on the home network, without a sign-in.

#### Scenario: Frame opens the hub
- **WHEN** a device on the home network opens the hub's address
- **THEN** the dashboard loads

#### Scenario: Internet is down
- **WHEN** the home has no internet access but the local network works
- **THEN** the dashboard still loads and shows the time

### Requirement: Household configuration
The hub SHALL read its location name, coordinates, time zone, temperature unit, clock format and port from a configuration file kept out of version control.

#### Scenario: Configuration changed
- **WHEN** the configuration is changed and the hub is restarted
- **THEN** open displays use the new settings within 2 minutes

#### Scenario: Optional settings omitted
- **WHEN** the unit, clock format and port are omitted
- **THEN** the hub uses Fahrenheit, 12-hour time and port 8080

### Requirement: Invalid configuration
The hub SHALL refuse to start when its configuration is missing or invalid, and SHALL report which setting is wrong.

#### Scenario: Invalid time zone
- **WHEN** the configured time zone is not recognized
- **THEN** the hub exits with a message naming the time zone setting

#### Scenario: Missing file
- **WHEN** there is no configuration file
- **THEN** the hub exits with a message giving the expected path and the example to copy

### Requirement: Location privacy
The hub SHALL NOT include the configured coordinates in anything it sends to displays.

#### Scenario: Display requests data
- **WHEN** a display requests data from the hub
- **THEN** the response contains the location name but not the coordinates

### Requirement: Automatic start
When installed as a service, the hub SHALL start when the host computer boots, without a user logging in, and SHALL restart if it stops unexpectedly.

#### Scenario: Host restarts
- **WHEN** the host computer finishes booting
- **THEN** the hub becomes reachable without anyone logging in

#### Scenario: Hub crashes
- **WHEN** the hub process stops unexpectedly
- **THEN** it is running again within 60 seconds

### Requirement: Health check
The hub SHALL provide a health check reporting that it is running, its version, and when weather was last retrieved successfully.

#### Scenario: Weather source failing
- **WHEN** the hub is running but weather cannot be retrieved
- **THEN** the health check reports the hub as running
- **AND** it shows the time of the last successful retrieval, or that there has been none
