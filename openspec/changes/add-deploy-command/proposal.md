# Proposal

## Why

The hub ran from the folder where its code is edited, so a restart could load half-finished work. Automatic updates kept the two apart with a second folder, a second service and checks on GitHub that sometimes never start. That is more than one household needs, and a branch could not be tried on the frame before it was merged.

## What Changes

- `npm run deploy` puts whatever is in the project's folder on the frame, from any branch.
- The hub runs from a copy in `live`, inside the same folder, which changes only when someone deploys.
- A version is tried with a copy of the data before the hub switches to it.
- The health check says what was deployed, in place of the commit.
- **Removed**: automatic updates (`add-automatic-updates`), with their service. Its plan is deleted without being archived, because its requirements never reached the main specs.

Not included: deploying by itself after a merge, and requiring checks on GitHub before one.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `hub-hosting`: Adds deploying, and what was deployed to the health check.

## Impact

- **Code**: `scripts/deploy.ts` replaces the updater. `scripts/make-service.ts` defines one service, which runs `live/current`.
- **Mac mini**: The hub's service has to be installed once more, and the updater's removed.
- **GitHub**: The checks still run on pull requests and on `main`, for information.
- **Documentation**: `docs/setup.md` changes its sections on installing, starting, updating and going back.
