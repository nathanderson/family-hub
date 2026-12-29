# about-screen Specification

## Purpose

Gives the display one place, away from the daily information, for the credits it owes and for who made it and where its code is.

## Requirements

### Requirement: Opening the About screen
Every other screen that shows the hub's information SHALL have an (i) button in the bottom right corner, above the navigation bar, that opens the About screen.

#### Scenario: Open from any screen
- **WHEN** someone touches the (i) button on the home screen, Our Week or one day of the week
- **THEN** the About screen opens

#### Scenario: Weather unavailable
- **WHEN** weather is unavailable
- **THEN** the (i) button is still shown

#### Scenario: Notice showing
- **WHEN** the connection notice appears beside the (i) button
- **THEN** the button does not move and the two do not overlap

### Requirement: Leaving the About screen
The About screen SHALL have a close button marked with an X in its top right corner that returns to the screen it was opened from. It SHALL also be left by touching any destination in the navigation bar, and by the display's return to the home screen when nobody uses it.

#### Scenario: Closed
- **WHEN** someone opens the About screen from Tuesday on Our Week and touches the X
- **THEN** Tuesday is shown again

#### Scenario: Closed after midnight
- **WHEN** the About screen was opened from a day that is no longer on Our Week, and someone touches the X
- **THEN** Our Week is shown

#### Scenario: Opened from the Weather screen
- **WHEN** someone opens the About screen from the Weather screen and touches the X on each
- **THEN** the Weather screen is shown, and then the home screen

#### Scenario: Go to Our Week
- **WHEN** the About screen is open and someone touches Our Week
- **THEN** the week is shown

#### Scenario: Left open
- **WHEN** the About screen is open and nobody touches the display for 2 minutes
- **THEN** the home screen is shown

### Requirement: Credits
The About screen SHALL credit the sources of data and the software in the display whose licenses ask for it, naming each one's license.

#### Scenario: Weather source
- **WHEN** the About screen is open
- **THEN** it shows "Weather data by Open-Meteo.com", the Creative Commons Attribution 4.0 license, and that the data has been rounded and grouped

#### Scenario: Bundled software
- **WHEN** the About screen is open
- **THEN** it names React and the MIT license

### Requirement: License notices
The hub SHALL serve the full license notices of the software included in the display alongside it.

#### Scenario: Notices requested
- **WHEN** the display has been built and its license notices are requested from the hub
- **THEN** the hub returns the copyright and license text of each included library

### Requirement: Project information
The About screen SHALL show the developer's name, the project's license, and the address of its source code as both text and a QR code. It SHALL NOT show the developer's email address.

#### Scenario: Developer and code
- **WHEN** the About screen is open
- **THEN** it shows Nathan Anderson as the developer, the GNU General Public License v3, and `github.com/nathanderson/family-hub`

#### Scenario: QR code scanned
- **WHEN** someone scans the QR code with a phone
- **THEN** the phone offers to open the project's page on GitHub

### Requirement: Staying on the display
Nothing on the About screen SHALL lead away from the hub's own page.

#### Scenario: Address touched
- **WHEN** someone touches an address or the QR code
- **THEN** the About screen stays open

### Requirement: Legible About screen
The About screen SHALL render all text at 24 CSS pixels or larger and fit without scrolling.

#### Scenario: On the frame
- **WHEN** the About screen is shown in a 1080 x 1920 or 1080 x 1800 viewport
- **THEN** everything on it is fully visible without overlap or scrolling

### Requirement: Hidden picture
The About screen SHALL include a small character with no visible explanation. Touching it SHALL fill the whole display with the picture on a white background, sharp, whole and undistorted, and play a short greeting once.

#### Scenario: Found
- **WHEN** someone touches the character
- **THEN** white covers the whole display, including the navigation bar
- **AND** the character is scaled up to nearly the display's full width
- **AND** the greeting plays once, at the frame's own volume

#### Scenario: Sound unavailable
- **WHEN** the greeting cannot be played
- **THEN** the picture opens as usual, with no error

#### Scenario: Closed
- **WHEN** the picture is open and someone touches anywhere
- **THEN** it closes and the About screen is shown

#### Scenario: Picture left open
- **WHEN** the picture is open and nobody touches the display for 2 minutes
- **THEN** the home screen is shown
