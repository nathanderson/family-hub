# Spec Delta

## ADDED Requirements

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

## MODIFIED Requirements

### Requirement: Health check
The hub SHALL provide a health check reporting that it is running, its version, which branch and commit were deployed, and when weather was last retrieved successfully.

#### Scenario: Weather source failing
- **WHEN** the hub is running but weather cannot be retrieved
- **THEN** the health check reports the hub as running
- **AND** it shows the time of the last successful retrieval, or that there has been none

#### Scenario: Uncommitted changes
- **WHEN** a version with uncommitted changes was deployed
- **THEN** the health check names its branch and commit, and says that it has such changes
