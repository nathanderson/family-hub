# Proposal

## Why

"What's for dinner?" is asked every day, but the answer is only on Our Week. The home screen is what people normally see on the wall, so today's dinner belongs there too.

## What Changes

- Show today's dinner on the home screen, at the end of the Today section, below the events and above Tasks.
- Show nothing about dinner on days without one.
- Leave room for the dinner before deciding how many events and tasks fit, so it is never one of the things hidden.

Not included: choosing or changing the dinner from the home screen, tomorrow's dinner, a reminder that nothing is planned, and other meals of the day. Dinners are still chosen by opening a day on Our Week.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `meal-plan`: Today's dinner is shown on the home screen as well as on Our Week.

## Impact

- **Code**: `Home.tsx`, which also shares the space between events and tasks, and the dinner row in `Dinner.tsx` with its styles.
- **API and data**: None. The display already receives the coming dinners.
- **Dependencies**: None.
- **Documentation**: The dinner part of `docs/setup.md`.
