# Tasks

## 1. Project setup

- [x] 1.1 Create the npm package with TypeScript, Fastify, React, Vite (build target `chrome124`), Vitest and Playwright, plus a `.gitignore` covering build output and the household configuration file; verify `npm install`, `npm run typecheck` and `npm run build` succeed
- [x] 1.2 Add `src/server`, `src/web` and `src/shared` with a placeholder page and an `npm run dev` that runs both sides with `/api` proxied; verify the page loads and a proxied request reaches Fastify

## 2. Hub server

- [x] 2.1 Implement configuration loading, defaults and validation, with a committed `config.example.json`; verify unit tests cover defaults, a missing file and each invalid setting being named in the error
- [x] 2.2 Serve the built web app with `no-cache` on `index.html` and immutable hashed assets, and expose the web build hash as the version; verify tests check the headers and that the version changes only when the web build changes
- [x] 2.3 Implement the Open-Meteo client with a timeout, response validation, and weather code mapping including an unknown fallback; verify unit tests pass against saved sample responses, including a malformed one
- [x] 2.4 Implement the weather cache with a 10-minute refresh and 1-minute retry after failure; verify fake-timer tests show old data is kept on failure and that reads never trigger a fetch
- [x] 2.5 Implement `GET /api/state` and `GET /api/health`; verify API tests cover weather present and absent, and that coordinates appear in neither response
- [x] 2.6 Document configuration and local development in the README, with the Open-Meteo link and license; verify the documented commands work from a fresh clone

## 3. Dashboard

- [x] 3.1 Build the portrait layout, with CSS custom properties matching the design system's color, type, spacing, radius and size tokens (linked in design.md); verify the token names and values match and Playwright finds no scrolling or overlap at 1080 x 1920 and 1080 x 1800
- [x] 3.2 Measure the real viewport by opening the placeholder page in the frame's kiosk app (needs the owner and the device); verify the measured size is recorded in design.md and the layout tests use it if it differs, and that the owner has read the day screen design on the frame from across the room, with any text size changes made in the design system
- [x] 3.3 Build the clock and date to match the Clock component, using the configured time zone and format; verify tests cover minute change, midnight, a daylight saving change and a device in another time zone
- [x] 3.4 Implement the freshness and day-selection functions; verify unit tests cover the 60-minute and 6-hour limits and the day change
- [x] 3.5 Build the weather widget with current conditions, today's outlook, four-day forecast, the design system's icons bundled as SVG, attribution, and old and unavailable states; verify component tests cover each state and day and night icons, and that screenshots match the day, night, old weather and weather unavailable designs
- [x] 3.6 Add a Playwright check of minimum text sizes on the complete dashboard; verify it passes at 1080 x 1920

## 4. Unattended operation

- [x] 4.1 Implement 30-second polling that keeps the last data and shows the connection notice after 5 minutes in the reserved bottom strip, as in the hub unreachable design; verify tests cover a brief outage, a long outage and recovery, and that nothing else moves when the notice appears
- [x] 4.2 Implement the guarded reload with its nightly and new-version triggers; verify tests show one reload per night, none while the hub is unreachable, a delayed reload on recovery, and no reload loop on a version mismatch
- [x] 4.3 Add the error boundary with a 60-second retry and the message from the display error design; verify a test that forces a render error shows the message and then recovers

## 5. Mac mini and frame setup

- [x] 5.1 Write the script that generates the LaunchDaemon plist and prints the install, restart and uninstall commands; verify `plutil -lint` passes on its output and the script never calls `sudo`
- [x] 5.2 Write `docs/setup.md` covering sleep and power-failure settings, FileVault, firewall, DHCP reservation, kiosk app settings, updating and rollback; verify every command in it matches a real script or macOS command

## 6. Integration checks

The owner has deferred 6.2 until initial development of all the features is complete. 6.3 follows it.

- [x] 6.1 Run the type check, unit tests, build and Playwright suite together; verify all pass with network access to Open-Meteo blocked
- [ ] 6.2 Install on the Mac mini (needs the owner); verify the hub returns after a reboot without a login and after its process is killed
- [ ] 6.3 Run on the wall frame for 24 hours (needs the owner); verify text is readable from across the room, the nightly reload happened, and the display recovers after the hub is stopped for 10 minutes and restarted
