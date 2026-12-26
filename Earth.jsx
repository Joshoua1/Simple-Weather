import React, { useState, useRef, useEffect } from "react";

const layers = {
  Temperature: [
    "temperature_2m",
    [
      "#7866eb",
      "#5398ff",
      "#49e3de",
      "#81df8b",
      "#ffd366",
      "#ff8335",
      "#da304c",
    ],
    -25,
    45,
    "°C",
  ],
  "Air quality": [
    "us_aqi",
    ["#42df9c", "#ffdf53", "#ff9546", "#ff475e", "#ac54d4", "#781541"],
    0,
    250,
    "US AQI",
  ],
  Rain: [
    "precipitation",
    ["#204669", "#39cffe", "#5690fb", "#b468fa"],
    0,
    6,
    "mm",
  ],
  Wind: [
    "wind_speed_10m",
    ["#295998", "#6ce9db", "#fff690", "#f76e56"],
    0,
    65,
    "km/h",
  ],
  Clouds: ["cloud_cover", ["#113f6a", "#81b5cf", "#ffffff"], 0, 100, "%"],
  UV: ["uv_index", ["#41d9ae", "#ffdf64", "#ff6550", "#be74ed"], 0, 12, "UV"],
  "Day / night": ["sun", [], 0, 0, ""],
};
const grid = Array.from({ length: 60 }, (_, i) => [
  ((i * 137.50776) % 360) - 180,
  (Math.asin(1 - (i + 0.5) / 30) * 180) / Math.PI,
]);
const cache = new Map();
async function request(points, air) {
  const params = new URLSearchParams({
    latitude: points.map((p) => p[1].toFixed(4)).join(","),
    longitude: points.map((p) => p[0].toFixed(4)).join(","),
    forecast_days: 3,
    timezone: "GMT",
    hourly: air
      ? "us_aqi"
      : "temperature_2m,precipitation,wind_speed_10m,wind_direction_10m,cloud_cover,uv_index,relative_humidity_2m",
  });
  const url =
    (air
      ? "https://air-quality-api.open-meteo.com/v1/air-quality?"
      : "https://api.open-meteo.com/v1/forecast?") + params;
  const entry = cache.get(url);
  if (entry && Date.now() - entry.time < 900000) return entry.promise;
  const promise = fetch(url, { signal: AbortSignal.timeout(20000) })
    .then(async (r) => {
      if (!r.ok) throw Error(r.status);
      const json = await r.json();
      const rows = [json].flat().map((x) => x.hourly);
      if (rows.length !== points.length || !rows.every((x) => x?.time))
        throw Error("Missing data");
      return rows;
    })
    .catch((e) => {
      cache.delete(url);
      throw e;
    });
  if (cache.size > 30) cache.delete(cache.keys().next().value);
  cache.set(url, { promise, time: Date.now() });
  return promise;
}
function useRows(points, air, retry) {
  const [result, set] = useState({});
  useEffect(() => {
    if (!points) return;
    let active = true;
    request(points, air)
      .then((rows) => {
        if (active) set({ points, rows, retry });
      })
      .catch(() => {
        if (active) set({ points, error: true, retry });
      });
    return () => {
      active = false;
    };
  }, [points, retry]);
  return result.points === points && result.retry === retry ? result : {};
}
const mean = (values) =>
  values.length ? values.reduce((a, b) => a + b, 0) / values.length : null;
function readings(rows, time, key) {
  return (rows || [])
    .map((h) => h[key]?.[h.time.indexOf(time)])
    .filter(Number.isFinite);
}
const cityLocation = (c) => ({
  name: c.name,
  subtitle: [c.admin1, c.country].filter(Boolean).join(", "),
  center: [c.longitude, c.latitude],
  points: [[c.longitude, c.latitude]],
  zoom: 4.2,
  city: c,
});
let loader;
export function engine() {
  if (!loader)
    loader = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "earth-map.js";
      script.onload = () => resolve(window.EarthMap);
      script.onerror = () => {
        loader = null;
        reject(Error("Map unavailable"));
      };
      document.head.append(script);
    });
  return loader;
}
export function Earth({ weather, f, openCity }) {
  const [api, setApi] = useState(null),
    [location, focus] = useState(null),
    [layer, change] = useState("Temperature");
  const [message, say] = useState("Loading Earth…"),
    [offset, seek] = useState(0),
    [playing, play] = useState(false),
    [retry, refresh] = useState(0);
  const [now, tick] = useState(() => Date.now());
  const ref = useRef(),
    map = useRef();
  const command = weather.command;
  const [key, palette, min, max, unit] = layers[layer];
  const points = location?.points;
  const weatherGrid = useRows(
    key !== "sun" && key !== "us_aqi" ? grid : null,
    false,
    retry,
  );
  const airGrid = useRows(key === "us_aqi" ? grid : null, true, retry);
  const local = useRows(points, false, retry),
    air = useRows(points, true, retry);
  const global = key === "us_aqi" ? airGrid : weatherGrid;
  const date = new Date(Math.floor(now / 3600000) * 3600000 + offset * 3600000);
  const time = date.toISOString().slice(0, 13) + ":00";
  const fmt = (n) =>
    Number.isFinite(n)
      ? Math.round(f ? n * 1.8 + 32 : n) + (f ? "°F" : "°C")
      : "—";
  const values = readings(local.rows, time, "temperature_2m"),
    aq = readings(air.rows, time, "us_aqi");
  const country = location?.shape;
  useEffect(() => {
    let active = true;
    engine()
      .then((a) => {
        if (active) {
          setApi(a);
          say("");
        }
      })
      .catch(() => say("Unable to load map. Reopen Earth to retry."));
    return () => {
      active = false;
    };
  }, []);
  useEffect(() => {
    const id = setInterval(() => tick(Date.now()), 60000);
    return () => clearInterval(id);
  }, []);
  useEffect(() => {
    if (!playing) return;
    if (offset === 24) {
      play(false);
      return;
    }
    const timer = setTimeout(() => seek(offset + 1), 1400);
    return () => clearTimeout(timer);
  }, [playing, offset]);
  useEffect(() => {
    if (!api) return;
    map.current = api.mount(ref.current, (pt) => {
      const shape = api.findAt(pt);
      if (shape) {
        focus(api.region(shape));
        say("");
      }
    });
    return () => map.current.destroy();
  }, [api]);
  useEffect(() => {
    if (api && location) map.current.focus(location);
  }, [location, api]);
  useEffect(() => {
    if (!command || !api) return;
    const controller = new AbortController();
    async function search() {
      const q = command.query;
      try {
        const shape = typeof q === "string" && api.lookup(q);
        if (shape) {
          focus(api.region(shape));
          say("");
          return;
        }
        let city = q;
        if (typeof q === "string") {
          say("Finding " + q + "…");
          const response = await fetch(
            "https://geocoding-api.open-meteo.com/v1/search?count=1&name=" +
              encodeURIComponent(q),
            { signal: controller.signal },
          );
          if (!response.ok) throw Error();
          city = (await response.json()).results?.[0];
        }
        if (controller.signal.aborted) return;
        if (!city) {
          say("No city or country found. Try another spelling.");
          return;
        }
        focus(cityLocation(city));
        say("");
      } catch {
        if (!controller.signal.aborted) say("Search unavailable. Try again.");
      }
    }
    search();
    return () => controller.abort();
  }, [command, api]);
  useEffect(() => {
    if (!api) return;
    const samples = [];
    for (const [rows, coords] of [
      [global.rows, grid],
      [key === "us_aqi" ? air.rows : local.rows, points],
    ]) {
      rows?.forEach((h, i) => {
        const n = h.time.indexOf(time);
        const v = h[key]?.[n];
        if (Number.isFinite(v))
          samples.push({
            v,
            pt: coords[i],
            bearing: h.wind_direction_10m?.[n],
          });
      });
    }
    let night;
    if (key === "sun") {
      const t = new Date(time + "Z");

      const eq = Astronomy.Equator(
        "Sun",
        t,
        new Astronomy.Observer(0, 0, 0),
        true,
        true,
      );
      night = [
        (((eq.ra - Astronomy.SiderealTime(t)) * 15 + 720) % 360) - 180,
        -eq.dec,
      ];
    }
    map.current.update({
      samples: global.rows ? samples : [],
      location,
      scale: [palette, min, max],
      night,
      motion:
        layer === "Wind"
          ? "wind"
          : layer === "Rain"
            ? "rain"
            : layer === "Clouds"
              ? "cloud"
              : null,
    });
  }, [api, location, layer, time, global.rows, local.rows, air.rows]);
  const state =
    message ||
    (key !== "sun" && !global.rows
      ? global.error
        ? "Global layer unavailable"
        : "Loading global forecast…"
      : "");
  const missing = local.error || air.error || global.error;
  const field = (k) => mean(readings(local.rows, time, k));
  const num = (n, suffix) =>
    Number.isFinite(n) ? Math.round(n) + suffix : "—";
  const extremum = (high) => {
    if (!values.length) return "—";
    const v = (high ? Math.max : Math.min)(...values);
    const pt =
      points[
        local.rows.findIndex(
          (h) => h.temperature_2m[h.time.indexOf(time)] === v,
        )
      ];
    return (
      fmt(v) +
      " · " +
      pt
        .map((x) => x.toFixed(1) + "°")
        .reverse()
        .join(", ")
    );
  };
  return (
    <section className="earth">
      <div className="mapArea">
        <canvas
          ref={ref}
          tabIndex={0}
          aria-label="Earth. Drag or use arrow keys to rotate. Select a country or search by name."
        />
        <div className="layers">
          {Object.keys(layers).map((name) => (
            <button
              key={name}
              aria-pressed={name === layer}
              onClick={() => change(name)}
            >
              {name}
            </button>
          ))}
        </div>
        <div className="zoom">
          {[
            ["+", 1.4, "Zoom in"],
            ["−", 0.72, "Zoom out"],
            ["↺", 0, "Reset globe"],
          ].map(([s, k, title]) => (
            <button
              key={s}
              aria-label={title}
              title={title}
              onClick={() => {
                if (k) map.current?.zoom(k);
                else {
                  focus(null);
                  say("");
                  map.current?.focus(null);
                }
              }}
            >
              {s}
            </button>
          ))}
        </div>
        <div className="legend" role="status">
          {state ||
            (key === "sun" ? (
              "Sunlight · Gold line marks twilight"
            ) : (
              <>
                <div
                  style={{
                    background:
                      "linear-gradient(90deg," + palette.join(",") + ")",
                  }}
                />
                <span>
                  {key === "temperature_2m" ? fmt(min) : min} ·{" "}
                  {key === "temperature_2m" ? layer : unit} ·{" "}
                  {key === "temperature_2m" ? fmt(max) : max + "+"}
                </span>
              </>
            ))}
        </div>
      </div>
      <aside>
        <div className="earthLabel">
          {country
            ? "Country estimate"
            : location
              ? "Local forecast"
              : "Explore Earth"}
        </div>
        <h1>{location?.name || "Weather atlas"}</h1>
        <p>
          {location?.subtitle ||
            (country
              ? "Mean of sampled land locations"
              : "Search for a city or country, or select a country on the globe.")}
        </p>
        {location && (
          <>
            <div className="earthStats">
              <div>
                Temperature<b>{fmt(mean(values))}</b>
              </div>
              <div>
                US AQI<b>{num(mean(aq), "")}</b>
              </div>
            </div>
            {country && (
              <p>
                {values.length}/{points.length} temperature samples ·{" "}
                {aq.length}/{points.length} AQI samples
              </p>
            )}
            <dl>
              {country && (
                <>
                  <dt>Warmest sample</dt>
                  <dd>{extremum(true)}</dd>
                  <dt>Coolest sample</dt>
                  <dd>{extremum(false)}</dd>
                </>
              )}
              <dt>Humidity</dt>
              <dd>{num(field("relative_humidity_2m"), "%")}</dd>
              <dt>Wind</dt>
              <dd>
                {num(
                  (field("wind_speed_10m") ?? NaN) * (f ? 0.621371 : 1),
                  f ? " mph" : " km/h",
                )}
              </dd>
              <dt>Precipitation</dt>
              <dd>{field("precipitation")?.toFixed(1) ?? "—"} mm</dd>
              <dt>Cloud cover</dt>
              <dd>{num(field("cloud_cover"), "%")}</dd>
              <dt>UV index</dt>
              <dd>{num(field("uv_index"), "")}</dd>
            </dl>
            {country ? (
              <p>
                Estimates use up to 16 land points, distributed by area. Local
                extremes may be missed. AQI is an unweighted sample mean.
              </p>
            ) : (
              <button
                className="openForecast"
                onClick={() => openCity(location.city)}
              >
                Open forecast →
              </button>
            )}
          </>
        )}
        {!location && (
          <div className="examples">
            {["India", "Japan", "Brazil", "Australia"].map((name) => (
              <button
                key={name}
                disabled={!api}
                onClick={() => focus(api.region(api.lookup(name)))}
              >
                {name}
              </button>
            ))}
          </div>
        )}
        {missing && (
          <button className="openForecast" onClick={() => refresh(retry + 1)}>
            Retry unavailable data
          </button>
        )}
        <p>
          Drag to rotate, pinch or scroll to zoom. Global colors interpolate 60
          widely spaced forecast points plus selected locations. Use the
          readings for local detail.
        </p>
      </aside>
      <div className="earthBar">
        <button
          aria-label={playing ? "Pause" : "Play"}
          onClick={() => {
            if (offset === 24) seek(0);
            play(!playing);
          }}
        >
          {playing ? "Ⅱ" : "▶"}
        </button>
        <time>
          {date
            .toLocaleString("en-GB", {
              month: "short",
              day: "numeric",
              hour: "2-digit",
              timeZone: "UTC",
              minute: "2-digit",
            })
            .replace(/:\d\d$/, ":00")}{" "}
          UTC
        </time>
        <input
          type="range"
          aria-label="Earth forecast hour"
          min="0"
          max="24"
          value={offset}
          onChange={(e) => {
            play(false);
            seek(+e.target.value);
          }}
        />
        <button
          aria-pressed={!offset && !playing}
          onClick={() => {
            play(false);
            seek(0);
            tick(Date.now());
          }}
        >
          Live
        </button>
      </div>
      <div className="sources">
        Boundaries · Natural Earth via World Atlas &nbsp; / &nbsp; Forecasts ·
        Open-Meteo and CAMS
      </div>
    </section>
  );
}
