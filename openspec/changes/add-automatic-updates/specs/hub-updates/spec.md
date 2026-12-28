# Spec Delta

## Purpose

Brings changes accepted on GitHub to the family's hub without anyone's help, and keeps the wall display working when an update goes wrong.

## ADDED Requirements

### Requirement: Checks on changes
GitHub SHALL run all of the project's checks on each pull request and on each new version of `main`, and SHALL show the result beside it.

#### Scenario: Pull request with a mistake
- **WHEN** a pull request breaks a test
- **THEN** it is marked as failing and cannot be merged

#### Scenario: Pull request from outside
- **WHEN** someone else opens a pull request from their own copy of the project
- **THEN** its code runs only on GitHub's computers, without permission to change the project

### Requirement: Automatic installation
The home computer SHALL install a new version of `main` within 15 minutes of its checks passing, without anyone signing in or entering a password.

#### Scenario: Pull request merged
- **WHEN** a pull request is merged and the checks pass
- **THEN** the hub is running that version within 15 minutes
- **AND** the wall display loads it once nobody is using it

#### Scenario: Several merges close together
- **WHEN** more changes are merged while a version is being installed
- **THEN** the newest version that passed is installed next, without needing the ones between

#### Scenario: Computer was off
- **WHEN** a change is merged while the home computer is off
- **THEN** it is installed after the computer starts

### Requirement: Only checked versions
The home computer SHALL install only versions on `main` whose checks have passed.

#### Scenario: Checks still running
- **WHEN** a new version's checks have not finished
- **THEN** the hub keeps its current version until they have

#### Scenario: Checks fail on main
- **WHEN** a new version's checks fail
- **THEN** it is not installed

### Requirement: Hub available during updates
The hub SHALL keep serving its current version while a new one is downloaded and built, and SHALL be unreachable for no more than 60 seconds when it changes over.

#### Scenario: Slow build
- **WHEN** building the new version takes several minutes
- **THEN** displays keep loading the current version until it is ready

### Requirement: Failed updates
When a new version cannot be prepared or does not run properly, the hub SHALL go on with the previous version, and SHALL NOT install the failed version again by itself.

#### Scenario: Build fails
- **WHEN** a new version cannot be downloaded completely or built
- **THEN** the hub is not restarted, and the log gives the reason

#### Scenario: New version does not start
- **WHEN** the hub is not running the new version properly within 60 seconds of changing over
- **THEN** the previous version is put back and running
- **AND** the log says which version failed

#### Scenario: Cause was on the home computer
- **WHEN** a version failed because of the configuration, and the owner corrects it and asks for another try
- **THEN** the same version is installed as usual

#### Scenario: Fix merged
- **WHEN** another version is merged after a failed one
- **THEN** it is installed as usual

#### Scenario: Internet is down
- **WHEN** GitHub cannot be reached
- **THEN** the hub is unaffected, and looking for updates resumes when it can be

### Requirement: Household data kept
An update SHALL leave the configuration and stored data in place, and SHALL copy the stored data before each change of version.

#### Scenario: Usual update
- **WHEN** a new version is installed
- **THEN** the configuration, meals and dinners are as they were

#### Scenario: Failed version changed the data's format
- **WHEN** a failed version has changed the stored data so that the previous version cannot read it
- **THEN** the copy from before the update is put back with the previous version

### Requirement: Pausing updates
Automatic updates SHALL do nothing while the hub's folder is on something other than `main` or has edited files, and the log SHALL say so once.

#### Scenario: Going back by hand
- **WHEN** the owner puts an earlier version in place
- **THEN** it stays until the owner returns the folder to `main`

#### Scenario: Edited file
- **WHEN** a file belonging to the project has been changed on the home computer
- **THEN** the change is not overwritten, and no update is installed

### Requirement: Running version
The health check SHALL report the commit that the hub is running.

#### Scenario: After an update
- **WHEN** the owner opens the health check after a merge has been installed
- **THEN** it shows the merged commit
