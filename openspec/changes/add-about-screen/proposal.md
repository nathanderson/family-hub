# Proposal

## Why

"Weather data by Open-Meteo.com" takes up a corner of every screen, although nobody in the family needs to read it daily. Nothing on the display says who made it or where the code is. An About screen gives all of that one place, out of the way.

## What Changes

- Replace the weather credit in the bottom right corner with an (i) button that opens a new About screen. The main screens no longer show the credit.
- Add an About screen with the credits the display owes, the developer's name, the project's license, and the address of its code on GitHub with a QR code to open it on a phone.
- Add an easter egg: a small, unexplained character on the About screen. Touching it shows the picture as large as the display allows, and another touch closes it.

Not included: links that open other websites on the display, settings, and version or status information.

## Capabilities

### New Capabilities

- `about-screen`: How the About screen is opened and left, the credits and project information on it, and its hidden picture.

### Modified Capabilities

- `weather`: The credit to the weather source moves from beside the data to the About screen.
- `dashboard-display`: The home screen's minimum text size no longer has an exception for the weather credit.
- `family-calendar`: Our Week's minimum text size no longer has that exception either.
- `screen-navigation`: The navigation bar also appears on the About screen, which is not one of its destinations.

The first two are introduced by `add-hub-dashboard` and the last two by `add-family-calendar`. Both have to be archived before this change is.

## Impact

- **Code**: The frame around every screen, the list of views, and component and browser tests change. The About screen, its picture and its QR code are new.
- **Design system**: Gains the (i) button and the About screen, and loses the text style used only for the credit.
- **Build**: Also produces the license notices of the libraries bundled into the display.
- **Dependencies**: None at run time.
- **License**: Open-Meteo asks for a link next to its data. The owner has chosen a credit one touch away instead; see design.md.
