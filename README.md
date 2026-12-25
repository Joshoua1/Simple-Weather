# SkyBloom

**Live demo** · _Coming soon_
<!-- Replace _Coming soon_ above with [Open SkyBloom](YOUR_HOSTED_SITE_URL). -->

SkyBloom is a React weather dashboard that shows what to expect over the next 24 hours and the coming week. Search for a city or allow location access to see local forecasts, daylight hours, and lunar events.

## Features

- **Current conditions** — Check the temperature, daily high and low, humidity, wind speed, and chance of precipitation. Switch between °C and °F.
- **Hourly timeline** — See sunrise, sunset, moonrise, and moonset alongside hourly temperatures in the selected city's local time.
- **Seven-day outlook** — Compare daily highs and lows using color-coded temperature bars.
- **Sky and weather details** — Find the lunar phase, peak UV index, air pressure, and wind gusts.
- **Seasonal landscapes** — Watch petals, leaves, and snow drift across the scene. Indian cities get a monsoon theme from June through September. These effects follow the calendar and may differ from current conditions.
- **Responsive design** — The layout adapts to smaller screens, shows loading placeholders, and respects reduced-motion preferences.

## Run locally

Install Node.js with npm, then run the following commands.

```sh
git clone https://github.com/Joshoua1/Simple-Weather.git
cd Simple-Weather
npm ci
npm run dev
```

Open [SkyBloom on localhost](http://127.0.0.1:8000). Press `Ctrl+C` in the terminal to stop the server.

Location access is optional. If you decline, type a city name and press Enter. Use the location button in the search bar to return to your current location.

## Deploy to a static host

Run `npm run build` to bundle the React app into `main.js`. On Vercel, use `npm run build` as the Build Command and `public` as the Output Directory. The build places these files in `public/`.

```text
index.html
main.js
main.css
skybloom.svg
astronomy.browser.min.js
```

Use HTTPS so visitors can enable browser location access. After deployment, add the hosted URL to the **Live demo** line at the top of this README.

## Data and privacy

[Open-Meteo](https://open-meteo.com/) provides city search and weather forecasts. Live data requires an internet connection. No API key is needed to run this project locally.

When you allow location access, SkyBloom rounds your coordinates to two decimal places before requesting the forecast. [Astronomy Engine](https://github.com/cosinekitty/astronomy) calculates moonrise, moonset, and lunar phase in the browser.

## Author

[Joshoua Simon](https://github.com/Joshoua1)
