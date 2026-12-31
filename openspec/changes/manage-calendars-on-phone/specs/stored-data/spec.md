# Spec Delta

## ADDED Requirements

### Requirement: Private data
The hub SHALL keep other accounts on its computer, apart from administrators, from reading its stored data and the copies that deploys make of it, because they hold secret calendar addresses.

#### Scenario: Another account
- **WHEN** someone signed in to another ordinary account on the computer tries to open the stored data or a copy made by a deploy
- **THEN** the computer refuses

#### Scenario: Data from an earlier version
- **WHEN** the stored data could be read by other accounts and the hub starts with this version
- **THEN** they can no longer read it by the time calendar addresses are stored
