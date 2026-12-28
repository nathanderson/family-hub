# Proposal

## Why

Updating the hub means signing in to the Mac mini and running five commands. Until someone does, the wall shows an old version, and a mistake halfway leaves it blank. A merged pull request should reach the wall by itself.

## What Changes

- GitHub Actions runs all of the project's checks on every pull request and on every change to `main`.
- The Mac mini looks for a new version of `main` once a minute. When its checks have passed, it downloads the version, builds it, and restarts the hub.
- The hub keeps running while the new version is prepared. If a version cannot be built or does not start, the previous one stays or comes back, with its data.
- The health check says which commit is running.
- A second background service on the mini does the updating. Installing it needs an administrator once; updates after that do not.

GitHub never connects to the mini, and the mini holds no GitHub credentials. The repository is public, so a GitHub runner at home could end up running a stranger's code.

Not included: updating Node.js or macOS, updating the frame's kiosk app, messages on the wall or phone about updates, and showing on GitHub what the mini has installed.

## Capabilities

### New Capabilities

- `hub-updates`: Checking changes before they are used, installing them on the home computer without anyone's help, and recovering when an update fails.

### Modified Capabilities

None. How the hub starts and is reached stays as `hub-hosting` describes.

## Impact

- **Code**: A new updater in `scripts`, a second definition from `scripts/make-service.ts`, and the commit in `/api/health`.
- **GitHub**: The repository's first workflow, which can only read. `main` gets a rule that requires pull requests and passing checks.
- **Mac mini**: Must follow `main`. It has to be switched once if it was set up from another branch. Its folder is for running the hub and not for editing code.
- **Order**: Independent of `add-family-members` and `add-chores`. Once this is installed, merging either one puts it on the wall, so anything it needs in `config.json` has to be in place before the merge.
- **Dependencies**: None at run time.
- **Documentation**: `docs/setup.md` changes its sections on starting, updating and going back.
