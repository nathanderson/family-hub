# Proposal

## Why

The family wants one simple, always-on wall display for shared information, replacing the stock software on a 15.6" touchscreen picture frame. This first change puts a useful screen (time and weather) on the wall and proves the hosting and kiosk setup that the calendar and chores will build on.

## What Changes

- Add a home-hosted hub service that serves the display app and its data to devices on the home network.
- Add a portrait dashboard, sized for a 1080 x 1920 wall display, showing the time, date and weather.
- Show current conditions, today's high/low and chance of rain, and a short daily forecast for one configured location.
- Keep the display useful when the internet or the hub is unavailable: keep the last known data, and say when it is old.
- Keep the display healthy unattended: recover by itself, reload nightly, and pick up new versions.
- Start the hub automatically on the Mac mini and document the Mac and frame setup.

Planned as separate changes, not included here:

1. A view-only family calendar combining Google and sports calendars through iCal feeds. Events are still added from phones.
2. Scheduled chores.

Navigation arrives with the second screen. Also excluded: night dimming, photo slideshow, on-screen settings, accounts, and access from outside the home.

## Capabilities

### New Capabilities

- `dashboard-display`: The home screen: portrait layout, legibility, clock and date.
- `weather`: Weather for the configured location, how it is refreshed, and how old or missing data is presented.
- `kiosk-operation`: Unattended behavior of the display: updates, connection loss, recovery, nightly reload and new versions.
- `hub-hosting`: Running the hub at home: configuration, network access, automatic start and health reporting.

### Modified Capabilities

None.

## Impact

- **Code**: The repository currently holds only a README and license, so this adds the whole application structure.
- **External service**: Open-Meteo forecast API. No key is needed, it is free for non-commercial use, and it requires attribution.
- **Dependencies**: Node.js, Fastify, React, Vite and test tooling.
- **Systems**: A Mac mini that stays awake, a reserved address on the home router, and the frame's kiosk app pointed at the hub.
