# SkyBloom development

Open index.html to use the included React build. Live forecasts require internet access. For location permission use localhost or HTTPS.

## Local development

With Node.js and npm installed, run `npm ci`, then `npm run dev`. Open http://127.0.0.1:8000 and refresh after editing.

- app.jsx contains the React components and weather request hook.
- scene.js generates seasonal landscape art.
- main.css controls layout, themes and animations.
- astronomy.browser.min.js provides lunar calculations.

Run `npm run build` after editing the source. Keep the generated main.js with index.html, main.css and astronomy.browser.min.js for static hosting.
