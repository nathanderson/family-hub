# Design

## Context

See proposal.md for why. The hub asks Open-Meteo for the current weather and 8 days every 15 minutes at most, and rejects a response with anything missing. `viewWeather` decides on the display whether the weather is current, old or unavailable. `App.tsx` holds the open screen as a `View`, and `Screen` draws the notice, the (i) button and the navigation bar around it.

A request to Open-Meteo with the new fields was tried, and all of them come back.

## Goals / Non-Goals

**Goals:**
- Problems with a new detail never take away the weather people already have.
- One way of closing for the screens that sit on top of others.

**Non-Goals:**
- A general history of screens. Only About and Weather can be closed.

## Decisions

**The details come in the same request.** It gains `apparent_temperature`, `relative_humidity_2m` and `wind_speed_10m` for now, `sunrise`, `sunset` and `uv_index_max` per day, and temperature, weather code, day or night and chance of precipitation per hour. A second request, made only when the screen opens, would need its own cache and a loading state, and would fail exactly when the internet does.

**New details may be null, existing ones may not.** The current checks stay as strict as they are. A new detail that is missing or unexpected becomes null and is shown as a dash, and hours that can't be read are left out.

**The hub keeps 24 hours.** The screen shows six of them over 12 hours, and the data may be 6 hours old before it counts as unavailable. The display picks the hours by the time now, starting with the next full hour.

**Times are sent as ISO 8601 times with an offset from UTC.** Open-Meteo gives local times without one, and says the offset separately. It uses that one offset for the whole response, even for hours after the clocks change, which was checked for both nights in 2026. So the hub applies the offset as given. Reading the times in the household's time zone with `zoned-time.ts` would be an hour wrong after a change. The display then formats them like all others.

**The wind's unit follows the temperature unit.** Fahrenheit means mph and Celsius means km/h, which suits nearly every household without another setting.

**The weather on the home screen is one button over the whole block.** It lies over the content like the button on each day of Our Week, so headings and labels keep their meaning. A chevron, as on the dinner of an opened day, shows that it opens something.

**The Weather screen has no destination in the navigation bar.** A fourth one would make the others smaller for something that is one touch from the home screen. As on About, none is marked as current.

**About remembers where it was opened from.** `App.tsx` keeps the screen that was open before, and Weather always closes to Home. If the earlier view is a day that has passed, the rule in `App.tsx` that shows Our Week instead already applies. Opening About still ends the choice of one person's events, so closing it shows everyone's.

**The close button is part of `Screen`.** Screens that can be closed pass what to do, and the button gets the same place and size on both. It is a 72 px target in the top right corner, beside the title.

## Risks / Trade-offs

- [The weather could be opened by accident when passing by] → The X and the 2 minutes both lead back.
- [The most text has to fit in 1800 px with text at 130%] → Browser tests cover it with the widest values. If it doesn't fit, the coming hours get tighter first.
- [One hour is repeated and one skipped when the clocks change] → Tests cover both nights, with times as Open-Meteo writes them.
- [The hub sends more with every poll] → A few kilobytes at most, on the home network.
