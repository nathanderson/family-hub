# stored-data Specification

## Purpose

Makes sure that what the family enters into the hub is not lost, since it exists nowhere else.

## Requirements

### Requirement: Kept data
The hub SHALL keep everything the family has entered through restarts, crashes and updates.

#### Scenario: Stops unexpectedly
- **WHEN** a change is saved and the hub then stops unexpectedly
- **THEN** the change is still there after the hub restarts

#### Scenario: Updated hub
- **WHEN** a newer version of the hub starts with data stored by an older one
- **THEN** everything stored is kept

### Requirement: Unreadable data
The hub SHALL NOT replace stored data that it cannot read.

#### Scenario: Damaged file
- **WHEN** the hub starts and cannot read its stored data
- **THEN** it exits with a message naming the file, and leaves the file as it was

#### Scenario: Data from a newer version
- **WHEN** the data was stored by a newer version of the hub
- **THEN** the hub exits with a message saying so, and leaves the file as it was
