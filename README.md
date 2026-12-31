# Family Hub

A wall display for the family, showing the time, the weather, the family's calendars, what's for dinner and today's tasks.

One Node.js process runs on a computer at home. It retrieves the weather and the calendars, and serves a web page to a touchscreen picture frame, which shows it through a kiosk app. A second page, `/manage`, is for phones at home. There the family lists its meals, its tasks, its people and its calendars.

To put it on a Mac and a frame, follow [docs/setup.md](docs/setup.md).

## Configuration

Copy the example, then edit `config.json`. Git ignores that file because it holds your home's location.

```sh
cp config.example.json config.json
```

| Setting | Meaning | If left out |
| --- | --- | --- |
| `locationName` | Name shown above the temperature | Required |
| `latitude`, `longitude` | Where to get the weather for. Never sent to displays. | Required |
| `timeZone` | Name such as `America/New_York` | Required |
| `temperatureUnit` | `fahrenheit` or `celsius` | `fahrenheit` |
| `clockFormat` | `12h` or `24h` | `12h` |
| `port` | Port the hub listens on | `8080` |

Restart the hub after a change. Open displays pick it up within a minute. If a setting is wrong, the hub stops and says which one.

## Development

You need Node.js 24 or later.

```sh
npm install
npm run dev
```

Open <http://localhost:5173>, or <http://localhost:5173/manage> for the phone page. To see it as the frame does, add a device to Chrome's developer tools with a size of 1080 x 1920 and a pixel ratio of 1.

To try out the celebrations for completed tasks, open <http://localhost:5173/celebration.html>. It also shows the frame rate. The page is only on the development server. To open it on the frame or another computer, run `npx vite --host` and use the Network address that it prints, followed by `/celebration.html`. Anyone on the network can then open it, so stop it afterwards.

| Command | What it does |
| --- | --- |
| `npm run dev` | Runs the hub on port 8787 and the display on port 5173, both reloading on changes |
| `npm run build` | Builds the display and the phone page into `dist` |
| `npm start` | Runs the hub with the built display |
| `npm run typecheck` | Checks types |
| `npm test` | Runs the unit and component tests |
| `npm run test:e2e` | Tests the built display in a browser |
| `npm run deploy` | Puts what is in this folder on the frame, from any branch |
| `npm run check` | Runs all of the checks above, in order |

GitHub runs the same checks on every pull request and on `main`, as set up in `.github/workflows/checks.yml`. Nothing is installed from there: [`npm run deploy`](docs/setup.md#updating) puts what is in this folder on the frame.

The browser tests need a browser once: `npx playwright install chromium`.

The code is in `src/server` (the hub), `src/web` (the display and the phone page) and `src/shared` (what they have in common). Two addresses help when something is wrong: `/api/state` is what displays receive, and `/api/health` shows the version, what was deployed and when the weather was last retrieved.

The hub keeps meals, dinners, tasks, people and calendars in `data/hub.db`, with SQLite. The addresses of calendars are often secret, so the hub closes the folder to other accounts on the computer. Never log an address or send it to a page. Git ignores the folder, and development uses `data/dev.db` instead. To change what is stored, add an upgrade at the end of the list in `src/server/store.ts`.

Colors, text sizes and spacing in `src/web/tokens.css` come from the Family Hub design system. A test compares them with a copy in `tests/fixtures/design-tokens.json`.

## Weather data

[Weather data by Open-Meteo.com](https://open-meteo.com/), under the [Creative Commons Attribution 4.0 license](https://creativecommons.org/licenses/by/4.0/). The hub rounds numbers and groups weather codes into a few conditions. Open-Meteo's free service is for non-commercial use.

The display shows this credit on its About screen, behind the (i) in the bottom right corner, along with the other credits. The hub serves the license notices of the libraries in the display at `/assets/licenses.md`.
