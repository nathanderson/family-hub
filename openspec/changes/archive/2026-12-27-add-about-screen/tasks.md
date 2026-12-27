# Tasks

## 1. Design

- [x] 1.1 Design the (i) button and the About screen, with its credits, project information, QR code and small character, at 1080 x 1920 and 1080 x 1800; verify the owner has approved them
- [x] 1.2 Update the design system with both, and remove its `credit` text style together with the copies in `tests/fixtures/design-tokens.json` and `tokens.css`; verify the token test passes once 2.2 has removed the last use

## 2. About screen

- [x] 2.1 Draw the character from the SVG in design.md as one component with a small and a large form; verify by screenshot that the large form matches the design's drawing, cropped
- [x] 2.2 Add the `about` view and replace the credit in `Screen` with the (i) button; verify component tests cover opening it from all three screens, with weather unavailable, no destination marked as current, and leaving by navigation and after 2 minutes
- [x] 2.3 Build the About screen's credits and project information as plain text; verify component tests find each credit, license, the developer and the address, and find no links or email address
- [x] 2.4 Generate the QR code for the GitHub address and commit it as an SVG path beside the address it encodes; verify that a decoder reads the exact address from a screenshot of the screen, and that a test compares the shown address with the encoded one
- [x] 2.5 Open and close the large picture; verify component tests cover opening, closing by touch and the idle return, and that a browser test shows it whole and undistorted, on white that covers the display
- [x] 2.6 Play the owner's clip when the picture opens; verify component tests cover playing once and a failure to play, that a browser test gets the file from the hub, and that the frame's kiosk app plays it

## 3. License notices

- [x] 3.1 Set Vite's `build.license` to write the notices into `dist/assets`; verify a browser test gets the file from the hub and finds React's copyright line and license text in it
- [x] 3.2 Update the README's weather data section to say where the display shows its credits; verify its Open-Meteo and license links still work

## 4. Integration checks

- [x] 4.1 Extend the browser tests to the About screen and remove the credit's exceptions; verify fit at both heights and at 100% and 130% text, minimum text sizes, 72 px touch targets, that nothing moves when the connection notice appears, and that touching addresses keeps the page
- [x] 4.2 Run `npm run check` with outside network access blocked; verify everything passes
- [x] 4.3 Try it on the frame (needs the owner); verify the (i) is easy to touch, a phone reads the QR code, the picture is sharp, and its greeting can be heard

## Workflow follow-up

- Archive `add-hub-dashboard` and then `add-family-calendar` before archiving this change, because it modifies capabilities they introduce.
