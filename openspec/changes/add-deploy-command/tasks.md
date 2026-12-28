# Tasks

## 1. Command

- [x] 1.1 Remove the updater, its service and its plan
- [x] 1.2 Run the hub from `live/current` and report what was deployed in `/api/health`; verify `plutil` accepts the service definition
- [x] 1.3 Implement `npm run deploy`; verify tests cover each scenario under "Deploying" and "Safe deploys", old copies of the data being removed, and two deploys at once
- [x] 1.4 Rewrite the installing, starting, updating and going back sections of `docs/setup.md`

## 2. On the Mac mini

- [x] 2.1 Deploy, install the hub's service again and remove the updater's (needs the owner); verify the health check names the branch
- [ ] 2.2 Deploy again without a password; verify the frame loads the version and the family's data is as it was
