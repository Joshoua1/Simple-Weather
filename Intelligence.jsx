import React, { useState, useRef, useEffect } from "react";
import { activities, clock, rating, bestWindow, outfit } from "./planner.js";
import { label } from "./scene.js";

export function usePreferences() {
  const [prefs, set] = useState(() => {
    const initial = { name: "", cities: [], favorites: [], f: false };
    try {
      return { ...initial, ...JSON.parse(localStorage.getItem("skybloom-v2")) };
    } catch {
      return initial;
    }
  });
  const [saved, setSaved] = useState(true);
  useEffect(() => {
    try {
      localStorage.setItem("skybloom-v2", JSON.stringify(prefs));
      setSaved(true);
    } catch {
      setSaved(false);
    }
  }, [prefs]);
  return {
    prefs,
    saved,
    update: (patch) => set((old) => ({ ...old, ...patch })),
  };
}

export function Settings({ weather, profile }) {
  const ref = useRef();
  const { prefs: p, update, saved } = profile;
  const city = weather.data?.savedCity;
  const id = (c) => c.latitude + "," + c.longitude;
  return (
    <>
      <button
        className="personalize"
        aria-label="Personalize SkyBloom"
        title="Preferences and saved cities"
        onClick={() => ref.current.showModal()}
      >
        <svg
          width="22"
          height="22"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
        >
          <path d="M3 7h4m6 0h8M3 17h9m6 0h3" />
          <circle cx="10" cy="7" r="3" />
          <circle cx="15" cy="17" r="3" />
        </svg>
      </button>
      <dialog ref={ref} aria-label="Personalize SkyBloom">
        <h2>
          Personalize SkyBloom
          <button aria-label="Close" onClick={() => ref.current.close()}>
            ×
          </button>
        </h2>
        <label>
          Preferred name
          <input
            autoComplete="off"
            maxLength={28}
            placeholder="Optional"
            value={p.name}
            onChange={(e) => update({ name: e.target.value })}
          />
        </label>
        <h3>Favorite activities</h3>
        <div className="choices">
          {activities.map((a) => (
            <button
              key={a}
              aria-pressed={p.favorites.includes(a)}
              onClick={() =>
                update({
                  favorites: p.favorites.includes(a)
                    ? p.favorites.filter((x) => x !== a)
                    : [...p.favorites, a],
                })
              }
            >
              {a}
            </button>
          ))}
        </div>
        <h3>Saved cities</h3>
        {city ? (
          !p.cities.some((c) => id(c) === id(city)) && (
            <button
              className="saveCity"
              onClick={() => update({ cities: [...p.cities, city] })}
            >
              ＋ Save {city.name}
            </button>
          )
        ) : (
          <p>Search for a city to save it here.</p>
        )}
        {p.cities.map((c) => (
          <div className="savedCity" key={id(c)}>
            <button
              onClick={() => {
                weather.load(c);
                ref.current.close();
              }}
            >
              {c.name}, {c.country}
            </button>
            <button
              aria-label={"Remove " + c.name}
              onClick={() =>
                update({ cities: p.cities.filter((x) => id(x) !== id(c)) })
              }
            >
              ×
            </button>
          </div>
        ))}
        <p>
          {saved
            ? "Your name, units, cities and favorites stay in this browser."
            : "Storage unavailable. Changes last for this session."}
        </p>
        <button className="done" onClick={() => ref.current.close()}>
          Done
        </button>
      </dialog>
    </>
  );
}

export function Briefing({ data, index, step, prefs, temp }) {
  const { current: c, hourly: h, daily: d } = data;
  const hour = +c.time.slice(11, 13);
  const greeting =
    hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const day = d.time.indexOf(c.time.slice(0, 10));
  const rain = h.precipitation_probability[index];
  const soon = h.precipitation_probability.findIndex(
    (v, i) => i > index && i <= index + 8 && v >= 50,
  );
  const peak = Math.max(...h.wind_gusts_10m.slice(index, index + 6));
  const insight =
    rain >= 50
      ? rain + "% precipitation chance this hour."
      : soon >= 0
        ? h.precipitation_probability[soon] +
          "% chance of precipitation at " +
          clock(h.time[soon]) +
          "."
        : peak >= 35
          ? "Gusts could reach " +
            Math.round(peak * (prefs.f ? 0.621371 : 1)) +
            (prefs.f ? " mph" : " km/h") +
            " within six hours."
          : "Precipitation chances stay below 50% for the next eight hours.";
  return (
    <section className="brief panel">
      <div className="eyebrow">
        ✦ &nbsp; {step ? "Forecast briefing" : "Your briefing"} ·{" "}
        {clock(c.time)}
      </div>
      <h2>
        {greeting}
        {prefs.name.trim() ? ", " + prefs.name.trim() : ""}
      </h2>
      <p>
        {label(c.weather_code)} and {temp(c.temperature_2m)}. {insight}{" "}
        {day >= 0 && (
          <>
            The following day’s high is {temp(d.temperature_2m_max[day + 1])}.
          </>
        )}
      </p>
      <div className="wear">
        {outfit(c, rain, h.uv_index[index]).map((item) => (
          <span key={item}>{item}</span>
        ))}
      </div>
    </section>
  );
}

function Planner({ data, index, prefs, air }) {
  const h = data.hourly;
  const quality = h.time.map((time) => air?.us_aqi[air.time.indexOf(time)]);
  const start = index + (data.current.time > h.time[index] ? 1 : 0);
  const sorted = [
    ...prefs.favorites,
    ...activities.filter((a) => !prefs.favorites.includes(a)),
  ];
  return (
    <section className="panel planner">
      <h2>Activity planner</h2>
      <p>
        Weather fit at {clock(data.current.time)} · Best two-hour windows
        starting in the next 24 hours.{" "}
        {quality[index] > 100 ? (
          <b>Elevated AQI · Exercise scores limited.</b>
        ) : !Number.isFinite(quality[index]) ? (
          "Weather only · AQI unavailable."
        ) : (
          ""
        )}
      </p>
      <div className="activity headings">
        <span>Activity</span>
        <span>Fit / 100</span>
        <span>Best window</span>
      </div>
      {sorted.map((a) => {
        const score = rating(a, h, index, quality),
          best = bestWindow(a, h, start, quality);
        return (
          <div className="activity" key={a}>
            <b>
              {prefs.favorites.includes(a) && "★ "}
              {a}
            </b>
            <div className="score">
              <meter
                value={score}
                min="0"
                max="100"
                aria-label={a + " weather fit"}
              />
              {score}
            </div>
            <span>
              {best ? (
                <>
                  {h.time[best.i].slice(0, 10) !==
                    data.current.time.slice(0, 10) && "Tomorrow · "}
                  {clock(h.time[best.i])} – {clock(h.time[best.i + 2])}
                </>
              ) : (
                "No good window"
              )}
            </span>
          </div>
        );
      })}
      <details>
        <summary>How scores work</summary>These estimates favor dry, clear
        conditions and account for daylight, visibility and wind. Exercise
        scores also weigh feels-like temperature and UV. Stargazing favors
        cloudless nights. The planner ranks each pair by its lower score and
        skips pairs below 45. Running, cycling and sports score zero for hours
        with US AQI above 100. Missing AQI uses weather only. These are planning
        estimates, not safety ratings.
      </details>
    </section>
  );
}

function category(v) {
  return [50, 100, 150, 200, 300, Infinity].findIndex((x) => v <= x);
}
const colors = [
  "#157454",
  "#886300",
  "#b35408",
  "#bf3240",
  "#823993",
  "#772040",
];
export function Air({ live, index, selected, prefs }) {
  const [result, set] = useState(null);
  const [attempt, retry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    const timer = setTimeout(() => controller.abort(), 12000);
    const params = new URLSearchParams({
      latitude: live.latitude,
      longitude: live.longitude,
      timezone: live.timezone,
      hourly: "us_aqi,pm2_5,pm10,ozone",
      forecast_days: 4,
    });
    fetch("https://air-quality-api.open-meteo.com/v1/air-quality?" + params, {
      signal: controller.signal,
    })
      .then((r) => {
        if (!r.ok) throw Error();
        return r.json();
      })
      .then((json) => {
        if (active) set({ live, h: json.hourly });
      })
      .catch(() => {
        if (active) set({ live });
      })
      .finally(() => clearTimeout(timer));
    return () => {
      active = false;
      clearTimeout(timer);
      controller.abort();
    };
  }, [live, attempt]);
  const h = result?.live === live ? result.h : null;
  const i = h?.time.indexOf(live.hourly.time[index]);
  const value = (n) => (Number.isFinite(n) ? Math.round(n) : "—");
  const aqi = value(h?.us_aqi[i]),
    level = category(aqi);
  return (
    <>
      <Planner data={selected} index={index} prefs={prefs} air={h} />
      <section className="panel air">
        <h2>Air quality</h2>
        {result?.live !== live ? (
          <p role="status">Loading air quality…</p>
        ) : aqi === "—" ? (
          <p>
            Air quality unavailable.{" "}
            <button
              onClick={() => {
                set(null);
                retry(attempt + 1);
              }}
            >
              Retry
            </button>
          </p>
        ) : (
          <>
            <p>US AQI · {clock(h.time[i])} local time</p>
            <div className="aqi" style={{ color: colors[level] }}>
              <b>{aqi}</b>
              {
                [
                  "Good",
                  "Moderate",
                  "Unhealthy for sensitive groups",
                  "Unhealthy",
                  "Very unhealthy",
                  "Hazardous",
                ][level]
              }
            </div>
            <div className="pollutants">
              {[
                ["PM2.5", "pm2_5"],
                ["PM10", "pm10"],
                ["Ozone", "ozone"],
              ].map(([title, k]) => (
                <div key={k}>
                  {title}
                  <b>{value(h[k][i])}</b> µg/m³
                </div>
              ))}
            </div>
            <h3>Next 12 hours</h3>
            <div className="airTrend">
              {[3, 6, 9, 12].map((n) => {
                const v = value(h.us_aqi[i + n]);
                return (
                  <div key={n}>
                    {clock(h.time[i + n])}
                    <b style={{ borderColor: colors[category(v)] }}>{v}</b>
                  </div>
                );
              })}
            </div>
          </>
        )}
        <p className="credit">
          Model forecast · CAMS via{" "}
          <a href="https://open-meteo.com/en/docs/air-quality-api">
            Open-Meteo
          </a>
        </p>
      </section>
    </>
  );
}
