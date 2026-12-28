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
The hub SHALL provide a health check reporting that it is running, its version, which branch and commit were deployed, and when weather was last retrieved successfully.

#### Scenario: Weather source failing
- **WHEN** the hub is running but weather cannot be retrieved
- **THEN** the health check reports the hub as running
- **AND** it shows the time of the last successful retrieval, or that there has been none

#### Scenario: Uncommitted changes
- **WHEN** a version with uncommitted changes was deployed
- **THEN** the health check names its branch and commit, and says that it has such changes

### Requirement: Deploying
The project SHALL have one command that puts the version in its folder on the hub, from any branch and without a password once the service is installed.

#### Scenario: Branch in progress
- **WHEN** the owner deploys from a branch that has not been merged
- **THEN** the hub runs that version, with the household's settings and stored data
- **AND** displays load it once nobody is using them

#### Scenario: Work after a deploy
- **WHEN** files are edited or another branch is checked out, and the hub restarts
- **THEN** it still runs what was deployed last

### Requirement: Safe deploys
A deploy SHALL try the new version with a copy of the stored data before changing what the hub runs, and SHALL copy the stored data before the change.

#### Scenario: Version does not build or start
- **WHEN** the new version cannot be built or does not start
- **THEN** the hub goes on with the version it has, without a restart
- **AND** the command gives the reason

#### Scenario: Data from a newer version
- **WHEN** the version being deployed cannot read the stored data because a newer one has changed it
- **THEN** the hub is left as it is, and the command names the copy of the data from before that, if there is one

#### Scenario: Fails after the change
- **WHEN** the new version was tried successfully but does not answer once it is in use
- **THEN** the version before is put back
