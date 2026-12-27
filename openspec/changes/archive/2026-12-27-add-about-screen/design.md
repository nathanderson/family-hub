# Design

## Context

See proposal.md for motivation. The relevant code is in place:

- `Screen.tsx` draws the frame around every screen: content, a footer with the notice and credit, and the navigation bar. The footer is always 72 px high, which is also the minimum touch target.
- `App.tsx` holds the current `View`. `useIdle` sets it back to Home after 2 minutes without a touch.
- The frame runs a kiosk browser with no back button, so leaving the hub's page would strand it.
- The hub serves `index.html` and the contents of `dist/assets`, and nothing else. The display loads nothing from outside the hub, and a browser test checks that.
- `tokens.css` mirrors the design system, and a test compares them.

## Goals / Non-Goals

**Goals:**

- The footer keeps its height, so no other content moves.
- The About screen is static and works without weather, calendars or a reachable hub.

**Non-Goals:**

- A general system for dialogs or overlays.
- Changes to the hub's API or configuration.

## Decisions

### The weather credit is only on the About screen

Open-Meteo's license page says: "You must include a link next to any location Open-Meteo data are displayed." The owner chose, on 2026-12-26, to show only the (i) button on the main screens. This departs from that wording. It is recorded here so that it is a known choice and not an oversight.

The About screen gives the full credit: the source and its address, CC BY 4.0, and that the hub rounds and groups the data. The README keeps its working link.

*Alternative:* a button reading "Open-Meteo.com (i)" would keep the source beside the data. It was recommended, and the owner preferred the cleaner screen. Going back to it means adding text to one button.

### About is a view, but not a destination

`View` gains `{ name: 'about' }`, so the idle return and the navigation bar work without new code. On About, no destination is marked as current, and the (i) button is left out because it would lead nowhere.

The button is always shown on the other screens, even when weather is unavailable, because it leads to more than the weather credit. `Screen` therefore loses its `credit` property. The button is 72 x 72 px around a 40 px icon in `--ink-muted`, and its accessible name is "About Family Hub".

*Alternative:* a dialog over the current screen would need its own closing, focus and idle behavior.

### Addresses are text, with a QR code for GitHub

Nothing on the screen is a link. A QR code gets the one address people may want to open, `https://github.com/nathanderson/family-hub`, onto a phone.

The address does not change, so the code is generated once and committed as an SVG path. It is dark on a light panel with a margin of four modules, because many phone cameras cannot read inverted codes.

*Alternative:* generating it on the display would add a dependency for one constant picture.

### Library notices come from the build

The display's bundle contains React and its companion packages, whose MIT licenses ask for their notices to accompany copies. The current build does not include them. Vite's `build.license` option collects them from what is actually bundled. Its file name is set to a path in `assets`, because the hub serves only that directory.

The About screen names React and its license. The full notices do not need to be on screen.

### The picture is an SVG

The owner's image is a 359 x 341 JPEG, about a third of the display's width. Enlarged, it would be blurred. It is simple line art, so it is redrawn as below, which differs from the original in 425 of its 122,419 pixels, along the edges:

```svg
<svg viewBox="0 0 359 341" fill="none" stroke="#000">
  <rect width="359" height="341" fill="#fff" stroke="none" />
  <path stroke-width="26" d="M96 319V115a88 88 0 0 1 176 0" />
  <path stroke-width="21" d="M83 209.5H252" />
  <path stroke-width="24" d="M83 307H273" />
  <path stroke-width="6" d="M125 117v-2.5a23.5 23.5 0 0 1 47 0v2.5zM195.5 117v-2.5a23.5 23.5 0 0 1 47 0v2.5z" />
  <path stroke-width="9" d="M149.5 144.5h69v3.5a34.5 34.5 0 0 1-69 0z" />
  <path stroke-width="9.5" d="M141 217L184 270.5L227 217M184 268V296" />
</svg>
```

One component draws it at both sizes. The small one is drawn in `--ink-muted` without the white background, so it passes for decoration. The large one is black on white like the original, and is cropped to `67 -2 234 337`, because the original's empty margins would keep the character small. The `rect` is not needed, since the button behind it is white.

### The large picture is one button

The open picture is a single button that covers the whole display, including the navigation bar, in white from edge to edge, with the picture centered and scaled to the full width. The portrait display is taller than the picture, so white fills the rest; stretching would distort it. Touching anywhere closes it. Whether it is open is state inside the About screen, so the idle return closes it as well.

### The greeting is a file from the owner

`src/web/eddy-hi.m4a` is a 1.3-second clip supplied by the owner, 21 KB of AAC, which Android's WebView can decode. Vite gives it a hashed name in `assets`, so the hub serves it like everything else and it is fetched only when first needed. The touch that opens the picture also allows the sound, whatever the kiosk's autoplay setting.

A page cannot change Android's volume. The frame arrived with media volume at 0; the owner chose the maximum, 15, on 2026-12-26. If a sound cannot play, the picture still opens.

## Risks / Trade-offs

- [The credit's place does not follow Open-Meteo's wording, and others who run this public code inherit that] → Accepted by the owner. The decision is recorded here and is small to reverse.
- [The repository moves and the QR code goes stale] → The address is also shown as text, and GitHub redirects renamed repositories. A test compares the text with the address the code was made from.
- [The white screen is bright in a dark room] → It shows only when touched, and for 2 minutes at most.
- [`add-chores` adds a destination and edits the same files] → Both changes are small there. Whichever comes second adapts to the first.
