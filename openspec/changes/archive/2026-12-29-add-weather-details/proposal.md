# Proposal

## Why

The home screen says how warm it is and whether it may rain today, but not when, how it feels outside, or whether tomorrow is better. That is what decides coats, umbrellas and plans, and today it takes a phone to find out.

## What Changes

- Touching the weather on the home screen opens a Weather screen with:
  - the weather now, as on the home screen, and what it feels like
  - today's high, low, chance of rain or snow, wind, humidity, UV index, sunrise and sunset
  - the next 12 hours, in steps of two hours
  - a forecast for the three days after today
- An X in the top right corner closes the Weather screen. The navigation bar works there as everywhere, and the display still returns to the home screen after 2 minutes.
- The About screen gets the same X. Closing it returns to the screen it was opened from.
- The hub retrieves the extra details with the weather it already asks for, in the same request.

Not included: weather warnings, radar or maps, other places, opening the weather from Our Week or from a day, an X on a day or on the meals to choose from, and settings for units beyond the temperature unit there is.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `weather`: Adds the Weather screen, what it shows, and how it behaves when details are missing or the weather is unavailable.
- `about-screen`: The About screen can also be closed with an X, which returns to where it was opened from.
- `screen-navigation`: Like the About screen, the Weather screen has no destination of its own in the navigation bar.

## Impact

- **Code**: The request to Open-Meteo and its parsing on the hub. On the display, a new screen, the weather on the home screen, the About screen, and a shared close button.
- **API**: The weather in `/api/state` gains details. Nothing is removed or renamed.
- **Weather source**: More fields in the same request, as often as now. The same source, license and credit.
- **Data, settings and dependencies**: None.
- **Documentation**: `README.md` and the credit on the About screen say that temperatures are rounded, which now also applies to wind and UV.
- **Order**: Independent of `show-dinner-on-home`. Both change the home screen, so the second one to be built has to be checked with the first.
