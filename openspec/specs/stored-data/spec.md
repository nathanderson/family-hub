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

### Requirement: Private data
The hub SHALL keep other accounts on its computer, apart from administrators, from reading its stored data and the copies that deploys make of it, because they hold secret calendar addresses.

#### Scenario: Another account
- **WHEN** someone signed in to another ordinary account on the computer tries to open the stored data or a copy made by a deploy
- **THEN** the computer refuses

#### Scenario: Data from an earlier version
- **WHEN** the stored data could be read by other accounts and the hub starts with this version
- **THEN** they can no longer read it by the time calendar addresses are stored
