# Design

## Context

See proposal.md for motivation. What is in place:

- `scripts/make-service.ts` writes a LaunchDaemon, `com.familyhub.hub`, that runs `src/server/main.ts` as the owner's account with `KeepAlive`. The owner installs it with `sudo`.
- The hub reads `index.html` at startup but serves `dist/assets` from disk. A build empties `dist` first, so building in place leaves a running hub handing out a page whose files are gone. This happened on the development Mac on 2026-12-26.
- `config.json` and `data/hub.db` are in the repository's folder and ignored by Git. The store refuses data from a newer version.
- `/api/health` reports a version that is a hash of the display's page. It does not change when only the server does.
- `npm run check` runs every check and needs no network once packages and Chromium are installed.
- The repository is public, has no workflows, and `main` has no rules.

## Goals / Non-Goals

**Goals:**

- Nothing outside the home can start anything on the mini.
- A failed update is no worse than no update.

**Non-Goals:**

- Zero downtime. The display keeps its data through a short outage.
- More than one hub, or staged releases.

## Decisions

### The mini asks, and GitHub only checks

The owner chose this on 2026-12-27. The updater asks GitHub which commit `main` is on and whether its checks passed. It needs no credentials, because both are public.

*Alternatives:* A self-hosted runner would start within seconds and show its log on GitHub. GitHub advises against one on a public repository, because a pull request can contain a workflow that runs on it, held back only by an approval setting. Making the repository private would remove that risk but break the address on the About screen.

### One workflow for checks

`.github/workflows/checks.yml` runs on `pull_request` and on pushes to `main`, with `contents: read` as its only permission. It uses a macOS runner, because the hub runs on macOS and one test only runs there; those are free for public repositories. Typecheck and unit tests, and the build with its browser tests, are two parallel jobs. Actions are pinned to full commit hashes.

A ruleset on `main` requires a pull request and both jobs. Direct pushes would otherwise be installed too, if they passed.

### Finding a version to install

launchd runs `scripts/update.ts` every 60 seconds. It never runs two at once. Each run:

1. Stops if the hub's service is not loaded, for example while the owner restores a backup, the folder is not on `main`, or tracked files are changed.
2. Runs `git ls-remote` for `main`. This has no hourly limit. It stops if that commit is installed or has already failed.
3. Fetches, and stops unless the commit is a descendant of the installed one.
4. Asks GitHub's API for the latest runs of `checks.yml` on `main`, from a push, and takes the newest commit whose latest run succeeded. That is not always the newest commit. One that fails its checks must not hold back a good one before it.

GitHub allows 60 API requests an hour without credentials. Step 4 happens only while a new commit is waiting, and no more than every 2 minutes, so it stays at half of that.

A small file in `build/` remembers the failed commit, the last question to the API and the last message, so that the log records changes and not every minute.

*Alternative:* the workflow could move a `deploy` branch that the mini follows. That needs a workflow with permission to write to the repository.

### Preparing apart from the running hub

The updater checks the commit out in a Git worktree at `build/next`, and runs `npm ci --ignore-scripts --engine-strict` and the build there. The running hub's files are not touched. No package the hub uses needs its install script, and skipping them keeps a compromised package from running code at that point. `--engine-strict` makes a version that needs a newer Node.js fail here, before the change-over.

Commands have time limits. A failure here records the commit as failed, except when the network was the cause, which is tried again.

### Trying a failed version again

A version can fail because of the mini and not its code. `add-family-members`, for example, refuses to start while two calendars have the same name. Once `config.json` is corrected, `node scripts/update.ts --retry` forgets the failed commit, and the next run installs it. The log gives the hub's own reason for not starting and names this command.

*Alternative:* trying again whenever `config.json` changes would need no command, but any edit would then restart the hub into a version known to fail.

### Changing over

1. Copy `data/hub.db` to `data/backups` with SQLite's own backup, keeping the last five.
2. Move `node_modules` and `dist` to `build/previous`, move the new ones in, and fast-forward `main`.
3. Send the hub SIGTERM. It closes its database and exits, and `KeepAlive` starts the new version.
4. Ask `/api/health` for up to 45 seconds until it reports the new commit. A version that has stopped three times is given up sooner. This leaves time to be back within a minute.

The updater runs as the same account as the hub, so it can stop it without `sudo`. It gets the process ID from `launchctl print`, which anyone may read, and checks the label, so it cannot stop another program.

If step 4 fails, the previous files and commit are put back and the hub is restarted. When the data's `user_version` is now higher than the copy's, the copy is written over it with SQLite's own backup. The older hub keeps trying to start meanwhile, so the file must never be missing or half replaced. Anything entered in that minute is lost, and the replaced file is kept beside the backups.

An update that is interrupted, for example by a power cut, leaves a marker. The next run finishes going back before it does anything else. If the hub is already running the new commit, only the marker was left, and the version stays.

*Alternative:* a folder for each version with a link to the current one makes the change-over a single step, but moves the configuration, the data and the paths in the installed service.

### The running commit

The hub reads its commit once at startup with `git rev-parse HEAD` and adds it to `/api/health`, or null outside a repository. The existing `version` still decides when displays reload.

### A second service from the same script

`npm run service` also writes `com.familyhub.update.plist`, with `StartInterval` 60, the owner's account and its own log, `family-hub-update.log`. It prints the commands and still runs none of them.

A version that changes the service definitions cannot install them. The updater logs that `npm run service` has to be run again when the definitions it would write differ from the installed ones.

### Testing

The updater's decisions are functions of its inputs and are unit tested. The whole sequence is tested against temporary Git repositories, with a stand-in for GitHub's API and a small server in place of launchd. No test touches the real service or the network.

## Risks / Trade-offs

- [Whoever can merge to `main` can run code on the mini] → That is the purpose. The rule on `main`, and two-factor sign-in on the owner's GitHub account, protect it.
- [A compromised package runs as the owner's account when the hub is built or run] → Versions are locked and install scripts skipped. Pull requests that change `package-lock.json` deserve a look.
- [The updater breaks itself] → Its tests are part of the checks. The manual steps stay in the guide.
- [A version needs a change in `config.json` that was not made] → The hub refuses to start, so the previous version comes back. Correct the file and retry. Settings the previous version needs, such as calendar colors, stay in the file until the new one has proved itself.
- [A version starts but works badly] → Merge a revert, which installs like any change, or go back by hand, which pauses updates.
- [A failed installation shows only in the mini's log] → GitHub emails about failed checks, which are the likelier failure. The health check shows what is running.
- [GitHub's API limit is shared by everything at home] → A refusal is treated like no answer, and tried again.
- [macOS runners are slower to start] → The 15 minutes count from the checks passing.

## Migration Plan

1. Merge this change into `main` through a pull request.
2. On the mini, switch to `main` if it was set up from another branch, pull, `npm ci`, and build by hand one last time. Install both services.
3. Add the rule on `main`.
4. Merge a small change and watch it arrive.

To undo, remove the update service. The hub's own service is unaffected.
