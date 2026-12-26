# Design

## Context

See proposal.md for motivation. The repository has no application code, so there are no existing patterns to follow. The constraints come from the hardware:

- **Display**: Anna Bella PF1508, 15.6" touchscreen, Android 15, WebView on Chromium 124, 2 GB RAM. Measured on the frame on 2026-12-26: the kiosk app's window is the full 1080 x 1920 in portrait at 160 dpi, a device pixel ratio of 1. Android's font size is set to 130%, which enlarges all text in the kiosk. The layout has to fit at both 100% and 130%.
- **Host**: a Mac mini on the home network, reached over plain HTTP. Without HTTPS the page has no service workers or Screen Wake Lock, so keeping the screen on is the kiosk app's job.

## Goals / Non-Goals

**Goals:**

- One process to run, one address to open, few dependencies.
- A data path that calendar and chores can extend without rework.

**Non-Goals:**

- A widget or plugin framework, or any abstraction for screens that do not exist yet.
- A database. Nothing in this change needs to survive a restart, and SQLite can arrive with chores.
- Docker, HTTPS, authentication, or multiple households.

## Decisions

### One package, one Node process

A single npm package with `src/server`, `src/web` and `src/shared` (API types used by both sides). Fastify serves the API and Vite's built files on one port, so there is no CORS setup. In development, Vite's dev server proxies `/api` to Fastify.

The server runs its TypeScript directly through Node's built-in type stripping (Node 24 or later), so only the web app has a build step. `tsc --noEmit` does the type checking. This limits server code to erasable TypeScript syntax and explicit `.ts` import extensions, enforced with `erasableSyntaxOnly`.

*Alternatives:* npm workspaces add overhead with no second consumer. Next.js brings server rendering that a single-screen kiosk does not need.

### The server fetches weather, and displays read its cache

The hub fetches at startup and every 10 minutes, with a 10-second timeout, and keeps the last good result in memory. After a failure it retries every minute. Display requests never trigger a fetch, so usage stays far below Open-Meteo's limits however many displays are open. Calendar feeds need the same server-side approach because most lack CORS headers.

The cache is lost when the hub restarts. If the internet is also down, weather shows as unavailable until it returns, which is acceptable.

*Alternative:* calling Open-Meteo from the browser is simpler for weather alone, but would leave calendar with a different data path.

### Open-Meteo request

`GET https://api.open-meteo.com/v1/forecast` with:

- `current=temperature_2m,weather_code,is_day`
- `daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max`
- `forecast_days=6`, one more than displayed, so that the four-day forecast is still complete just after midnight
- `temperature_unit` and `timezone` from the configuration

The server validates the response and converts it to the hub's own shape, mapping WMO weather codes to a small set of conditions. Provider details therefore stay in one module.

### One polled state endpoint

`GET /api/state` returns everything the display needs, and the display polls it every 30 seconds:

```
{
  version,
  settings: { locationName, timeZone, temperatureUnit, clockFormat },
  weather: null | { fetchedAt, current, days: [{ date, ... }] }
}
```

Later changes add keys beside `weather`. `GET /api/health` serves the health check.

*Alternatives:* server-sent events update faster, but need reconnect handling for no visible benefit here. One endpoint per widget multiplies polling and error states.

### The display decides freshness

The display applies the 60-minute and 6-hour thresholds using `fetchedAt` and its own clock. This keeps the notices correct when the hub itself is unreachable. It also picks "today" by matching dates in the configured time zone instead of taking the first entry, which handles midnight.

These rules are pure functions that take the current time as an argument, so they can be tested without waiting.

### Reload only when the hub answers

Reloading while the hub is down would replace a working dashboard with a browser error page that cannot recover. Every automatic reload therefore goes through one function that first gets a successful response from the hub. It has three triggers:

- **Nightly**: 3:00 AM has passed since the page loaded. Tracking load time prevents repeated reloads.
- **New version**: `version` differs from the one compiled into the page. It is a hash of the built web files, so a plain restart does not cause a reload. `index.html` is served with `no-cache` and hashed assets as immutable. To avoid a reload loop if the two ever disagree, the display reloads at most once per reported version, remembered in `sessionStorage`.
- **Render error**: a React error boundary shows a message and retries after 60 seconds.

The first load after a power cut is outside the page's control, so the kiosk app must be set to retry failed loads.

### Plain CSS sized for one screen

CSS Modules with a few custom properties for color, spacing and type, using pixel sizes tuned to the frame. A dark background suits an always-on screen in a home. Text uses medium or heavier weights because thin strokes look rough at a pixel ratio of 1. Fonts come from the system and icons are bundled as SVG, so nothing loads from the internet. The build targets `chrome124`.

*Alternative:* Tailwind or a component library offers little for one screen and three widgets.

### The visual design is settled before building

- [Family Hub design system](https://claude.ai/artifact/SVCBkxV5xBbkRcqKvK1Yjh): tokens, weather icons with their WMO code mapping, and component usage notes.
- [Dashboard screens](https://claude.ai/artifact/9SV9US7TU9aNyT3u1AbNfe): day, night, 1080 x 1800, old weather, hub unreachable, weather unavailable and display error.

Both are private to the owner. The code takes its CSS custom properties from the design system's tokens, under the same names, and its icons from the design system. The weather and place name on the screens are sample content. Where a design and a spec disagree, the spec wins.

Text sizes have not been checked on the frame. If they change there, update the design system and the code together.

### Attribution is text, not a link

Open-Meteo's license asks for a link beside its data. A working link on a kiosk with no back button would strand the display on another site, so the dashboard shows "Weather data by Open-Meteo.com" as plain text. The README includes the actual link and the license.

### A launchd daemon starts the hub

A LaunchDaemon with `RunAtLoad` and `KeepAlive` starts at boot without a login and restarts after a crash. It runs under the owner's account, not root. A LaunchAgent would need someone to log in first.

An install script generates the plist with absolute paths to Node and the repository, and prints the `sudo` commands for the owner to run. The script never elevates itself.

### Testing

Vitest covers configuration, weather conversion, freshness and reload logic, and the API with Open-Meteo stubbed. Playwright covers layout at 1080 x 1920 and 1080 x 1800, text sizes, and loss of connection. Tests make no real network calls.

## Risks / Trade-offs

- [Android's font size setting enlarges text beyond the design] → The clock shrinks to fit its width, and the browser tests cover the layout at 130%.
- [The frame could not reach the development Mac over Wi-Fi on 2026-12-26, only through USB] → Find the cause, such as a guest network or client isolation, before installing on the Mac mini.
- [FileVault stops a Mac at the unlock screen after a power cut, so the hub stays down] → The setup guide explains the choice between disabling FileVault and unlocking by hand.
- [The Mac's address changes and the frame loses the hub] → The guide covers a DHCP reservation. The kiosk uses the IP address, because `.local` names can be unreliable on Android.
- [The macOS firewall blocks incoming connections to Node] → The guide includes allowing it and testing from a phone.
- [Upgrading Node changes its path and breaks the daemon] → The guide says to rerun the install script after Node upgrades.
- [Anyone on the home network can view the dashboard] → Acceptable for time and weather. Revisit when the calendar is added.
- [Plain-text attribution is not a literal link] → The address is visible on screen and linked in the README. The owner can choose a real link if the kiosk app blocks outside navigation.
- [A static bright layout may leave image retention on some panels] → The dark theme reduces it. Night dimming can follow as its own change.

## Migration Plan

1. On the Mac mini: clone, install, create the configuration, build, and check from a phone.
2. Install the daemon, reboot, and confirm the hub returns.
3. Point the kiosk app at the hub.

To update, pull, install, build and restart the daemon. To roll back, check out the previous commit and do the same. There is no stored data to migrate.

## Open Questions

None. The kiosk app is [Home HQ](https://github.com/wesbos/photo-frame-dashboard/blob/main/dashboard/kiosk/README.md), which retries failed loads and keeps the screen on.
