# Tasks

## 1. Checks on GitHub

- [ ] 1.1 Add `.github/workflows/checks.yml` with read-only permission, pinned actions and two parallel jobs that together cover everything in `npm run check`; verify both pass on a pull request, and that a deliberately broken test fails one
- [ ] 1.2 Add a ruleset on `main` that requires a pull request and both jobs (needs the owner's go-ahead); verify a failing pull request cannot be merged and a direct push is refused

## 2. Updater

- [ ] 2.1 Add the running commit to `/api/health`; verify tests cover a repository and a folder that is not one
- [ ] 2.2 Implement deciding whether to install: branch, edited files, remote commit, check result, failed commits and API pacing; verify unit tests cover each scenario under "Only checked versions" and "Pausing updates", GitHub refusing or not answering, and that the log records each state once
- [ ] 2.3 Implement preparing a version in `build/next` with time limits; verify tests with temporary repositories show the running files untouched after success, a failed build, a lost connection and a Node.js version that is too old
- [ ] 2.4 Implement the backup, change-over and health check; verify tests cover a usual update, the configuration and data left alone, five backups kept, and only the hub's own process being stopped
- [ ] 2.5 Implement going back, including the stored data and an interrupted update; verify tests cover a version that exits, one that never answers, one that upgraded the data, one that refuses the configuration and is retried after it is corrected, and an interruption after each step of the change-over

## 3. Service and guide

- [ ] 3.1 Write the second service definition from `make-service.ts` and log when installed definitions are out of date; verify `plutil` accepts it, and that a test shows the script still runs no commands
- [ ] 3.2 Rewrite the starting, updating and going back sections of `docs/setup.md`, with where to look when an update does not arrive and how to retry one that failed; verify every command against the scripts and on the mini in 4.1

## 4. On the Mac mini

- [ ] 4.1 Merge this change into `main`, switch the mini to `main` and install both services (needs the owner); verify the health check shows `main`'s commit
- [ ] 4.2 Merge a small visible change (needs the owner); verify it reaches the frame within 15 minutes of its checks passing, with nobody signed in to the mini, and record how long it took and how long the hub was unreachable
- [ ] 4.3 Merge a version made to fail at startup, then its revert (needs the owner); verify the previous version comes back with the meals intact, and that the revert installs
