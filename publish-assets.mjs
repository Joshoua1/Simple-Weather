import { copyFile, mkdir } from "node:fs/promises";

const assets = [
  "index.html",
  "main.js",
  "earth-map.js",
  "main.css",
  "skybloom.svg",
  "astronomy.browser.min.js",
];

await mkdir("public", { recursive: true });
await Promise.all(assets.map(file => copyFile(file, "public/" + file)));
