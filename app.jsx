import { isCountry } from "./countryNames.js";
import { Earth } from "./Earth.jsx";
import { Air, Briefing, Settings, usePreferences } from "./Intelligence.jsx";
import { Timeline, preview, skyAt } from "./Timeline.jsx";
import { landscape, label } from "./scene.js";
import React, { useEffect, useState, useRef, useLayoutEffect } from "react";
import { createRoot } from "react-dom/client";
const paths = {
  locate:
    "M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0M12 1v3m0 16v3M1 12h3m16 0h3",
  search: "M16 16l5 5 M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0",
  clock: "M12 7v5l4 2 M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0",
  calendar: "M4 5h16v16H4z M8 3v4m8-4v4M4 10h16",
  feel: "M9 14V5a3 3 0 0 1 6 0v9a5 5 0 1 1-6 0M12 10v8",
  wind: "M2 8h10a3 3 0 1 0-3-3M2 12h17a3 3 0 1 0-3-3M4 16h9a3 3 0 1 1-3 3",
  drop: "M12 2Q-2 21 12 22Q26 21 12 2Z",
  rain: "M5 15a4 4 0 0 1 1-8 6 6 0 0 1 12 1 4 4 0 0 1 1 7M9 15l-2 5m7-5-2 6m6-4-1 3",
};
function icon(key, size = 22) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[key]}"/></svg>`;
}
function symbol(code, day = true) {
  let shape = day
    ? '<circle cx="18" cy="18" r="11" fill="#ffb62e"/><path stroke="#ffb62e" stroke-width="3" stroke-linecap="round" d="M18 2v2m0 28v2M2 18h2m28 0h2M7 7l1 1m20 20 1 1M7 29l1-1M28 8l1-1"/>'
    : '<path fill="#8494db" d="M22 4A14 14 0 1 0 32 25Q13 26 22 4"/>';
  if (code > 2) shape = "";
  if (code)
    shape +=
      '<path fill="' +
      (code > 2 ? "#90a6c2" : "#b6d4f4") +
      '" d="M10 27a7 7 0 0 1 0-14 10 10 0 0 1 19 2 6 6 0 0 1 0 12Z"/>';
  if (code >= 50)
    shape +=
      code >= 95
        ? '<path fill="#ffb623" d="M18 21h7l-9 15 2-9h-5Z"/>'
        : '<path stroke="#508fdf" stroke-width="3" stroke-linecap="round" d="M12 30l-1 3m9-3-1 3m9-3-1 3"/>';
  return `<svg width="38" height="38" viewBox="0 0 36 36" role="img" aria-label="${label(code)}">${shape}</svg>`;
}
const hour = (n) => (n % 12 || 12) + (n % 24 < 12 ? " AM" : " PM");
const detailNames = ["Daylight", "Peak UV index", "Air pressure", "Wind gusts"];
const detailIcons = [
  "M2 18h20M5 21h14M6 15a6 6 0 1 1 12 0M12 2v3M2 7l2 2m16 0 2-2",
  "M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1",
  "M4 19a10 10 0 1 1 16 0ZM12 15l5-7M5 12h1m6-7v1m6 6h1",
  paths.wind,
];
function localTime(iso) {
  if (!iso) return "—";
  const h = +iso.slice(11, 13);
  return (h % 12 || 12) + iso.slice(13, 16) + (h < 12 ? " AM" : " PM");
}
function skyForecast(forecast, city) {
  const { daily, current, timezone, utc_offset_seconds } = forecast;
  const now = new Date(
    Date.parse(current.time + "Z") - utc_offset_seconds * 1000,
  );
  const observer = new Astronomy.Observer(city.latitude, city.longitude, 0);
  const clock = new Intl.DateTimeFormat("sv-SE", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
  const phase = Math.round(Astronomy.MoonPhase(now) / 45) % 8;
  const names = [
    "New moon",
    "Waxing crescent",
    "First quarter",
    "Waxing gibbous",
    "Full moon",
    "Waning gibbous",
    "Last quarter",
    "Waning crescent",
  ];
  const today = current.time.slice(0, 10);
  const events = [];
  for (const [name, times] of [
    ["Sunrise", daily.sunrise],
    ["Sunset", daily.sunset],
  ]) {
    for (const time of times.slice(0, 3)) if (time) events.push({ name, time });
  }
  for (const direction of [1, -1]) {
    let from = new Date(+now - 86400000);
    for (let i = 0; i < 4; i++) {
      const event = Astronomy.SearchRiseSet(
        "Moon",
        observer,
        direction,
        from,
        3,
      );
      if (!event || event.date - now > 2 * 86400000) break;
      const time = clock
        .format(new Date(+event.date + 30000))
        .replace(" ", "T");
      events.push({ name: direction === 1 ? "Moonrise" : "Moonset", time });
      from = new Date(+event.date + 60000);
    }
  }
  const summary = ["Sunrise", "Sunset", "Moonrise", "Moonset"].map((name) => {
    const event = events.find(
      (e) => e.name === name && e.time.startsWith(today),
    );
    return [name, event ? localTime(event.time) : "None today"];
  });
  forecast.summary = [
    ...summary,
    ["Lunar phase", String.fromCodePoint(0x1f311 + phase) + " " + names[phase]],
  ];
  return events.sort((a, b) => a.time.localeCompare(b.time));
}
function applySeason(date, latitude, countryCode) {
  const month = Number(date.slice(5, 7));
  const index = (Math.floor((month % 12) / 3) + (latitude < 0 ? 2 : 0)) % 4;
  const monsoon = countryCode === "IN" && month >= 6 && month <= 9;
  const season = monsoon
    ? "Monsoon"
    : ["Winter", "Spring", "Summer", "Autumn"][index];
  const shapes = [
    "M12 2v20M3.34 7l17.32 10M3.34 17 20.66 7M9 4l3 3 3-3M9 20l3-3 3 3M4 11l4-1-1-4M17 18l-1-4 4-1M4 13l4 1-1 4M17 6l-1 4 4 1",
    "M12 21v-8M12 18q-6 0-8-5 7 0 8 5Zm0 2q6 0 8-5-7 0-8 5ZM6 3l3 3 3-4 3 4 3-3v4a6 6 0 0 1-12 0Z",
    "M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1",
    "M5 18C-1 4 15 7 20 2c1 12-3 21-15 16ZM3 21 16 9M10 14v-4m0 4h5",
  ];
  return { season, path: monsoon ? paths.rain : shapes[index] };
}
function currentPosition(signal) {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation)
      return reject(new Error("Location unavailable"));
    signal.addEventListener("abort", () => reject(signal.reason), {
      once: true,
    });
    navigator.geolocation.getCurrentPosition(resolve, reject, {
      timeout: 10000,
      maximumAge: 300000,
    });
  });
}
function useWeather() {
  const [data, setData] = useState(null);
  const [status, setStatus] = useState("Finding your location…");
  const [busy, setBusy] = useState(true);
  const [query, setQuery] = useState("");
  const active = useRef();
  useEffect(() => {
    load();
    return () => active.current?.abort();
  }, []);
  async function load(query) {
    active.current?.abort();
    const controller = (active.current = new AbortController());
    setBusy(true);
    const signal = controller.signal;
    const request = controller;
    let timer = setTimeout(
      () => request.abort("timeout"),
      query ? 12000 : 25000,
    );
    async function get(url) {
      const res = await fetch(url, { signal });
      if (!res.ok) throw Error();
      return res.json();
    }
    let locating = !query;
    setStatus(locating ? "Finding your location…" : "Updating weather…");
    try {
      let city;
      if (typeof query === "object" && query) city = query;
      else if (query) {
        const result = await get(
          "https://geocoding-api.open-meteo.com/v1/search?count=1&name=" +
            encodeURIComponent(query),
        );
        if (!result.results?.length) {
          if (!signal.aborted)
            setStatus("City not found. Try another spelling.");
          return;
        }
        city = result.results[0];
      } else {
        const { coords } = await currentPosition(signal);
        if (signal.aborted) return;
        locating = false;
        clearTimeout(timer);
        timer = setTimeout(() => request.abort("timeout"), 12000);
        setStatus("Updating weather…");
        city = {
          name: "Current location",
          latitude: +coords.latitude.toFixed(2),
          longitude: +coords.longitude.toFixed(2),
        };
      }
      const params = new URLSearchParams({
        latitude: city.latitude,
        longitude: city.longitude,
        timezone: "auto",
        forecast_days: 7,
        current:
          "temperature_2m,weather_code,is_day,apparent_temperature,relative_humidity_2m,wind_speed_10m,wind_gusts_10m,pressure_msl",
        hourly:
          "temperature_2m,weather_code,is_day,precipitation_probability,uv_index,visibility,cloud_cover,apparent_temperature,relative_humidity_2m,wind_speed_10m,pressure_msl,wind_gusts_10m",
        daily:
          "temperature_2m_max,temperature_2m_min,weather_code,sunrise,sunset,uv_index_max",
      });
      const forecast = await get(
        "https://api.open-meteo.com/v1/forecast?" + params,
      );
      if (signal.aborted) return;
      forecast.countryCode =
        city.country_code ??
        (["Asia/Kolkata", "Asia/Calcutta"].includes(forecast.timezone)
          ? "IN"
          : undefined);
      if (query) {
        const { name, country, latitude, longitude, country_code } = city;
        forecast.savedCity = {
          name,
          country,
          latitude,
          longitude,
          country_code,
        };
      }
      forecast.events = skyForecast(forecast, city);
      forecast.place = [city.name, city.country].filter(Boolean).join(", ");
      setData(forecast);
      setStatus("");
      setQuery((old) => (old.trim() === query ? "" : old));
    } catch (error) {
      if (signal.aborted && signal.reason !== "timeout") return;
      if (locating) {
        setStatus(
          error?.code === 1
            ? "Location access is off. Search for a city or allow location in your browser."
            : "Couldn’t find your location. Search for a city or use the location button to retry.",
        );
        return;
      }
      setStatus(
        <>
          Couldn’t update weather.{" "}
          <button onClick={() => load(query)}>Retry</button>
        </>,
      );
    } finally {
      clearTimeout(timer);
      if (active.current === controller) setBusy(false);
    }
  }
  return { data, status, busy, query, setQuery, load };
}
function view(data, fahrenheit) {
  const temp = (n) => Math.round(fahrenheit ? n * 1.8 + 32 : n) + "°";
  if (!data)
    return { stats: [], values: ["—", "—", "—", "—"], theme: {}, temp };
  const { current: c, hourly: h, daily: d } = data;
  const start = h.time.indexOf(c.time.slice(0, 13) + ":00");
  const time = new Date(c.time + "Z");
  const date =
    time.toLocaleString("en-US", {
      weekday: "long",
      month: "long",
      day: "numeric",
      timeZone: "UTC",
    }) +
    " · " +
    time.toLocaleTimeString("en-US", {
      hour: "numeric",
      minute: "2-digit",
      timeZone: "UTC",
    });
  const values = [
    localTime(d.sunrise[0]) + " – " + localTime(d.sunset[0]),
    d.uv_index_max[0] ?? "—",
    Math.round(c.pressure_msl) + " hPa",
    Math.round(c.wind_gusts_10m * (fahrenheit ? 0.621371 : 1)) +
      (fahrenheit ? " mph" : " km/h"),
  ];
  const stats = [
    ["feel", "Feels like", temp(c.apparent_temperature)],
    ["drop", "Humidity", c.relative_humidity_2m + "%"],
    [
      "wind",
      "Wind",
      Math.round(c.wind_speed_10m * (fahrenheit ? 0.621371 : 1)) +
        (fahrenheit ? " mph" : " km/h"),
    ],
    ["rain", "Precipitation", h.precipitation_probability[start] + "%"],
  ];
  return {
    date,
    stats,
    values,
    temp,
    start,
    theme: applySeason(c.time, data.latitude, data.countryCode),
  };
}
// Only locally generated SVG artwork enters the markup helpers.
function Art({ html }) {
  return (
    <sky-art
      style={{
        display: "contents",
        width: "auto",
        height: "auto",
        background: "none",
      }}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
function SeasonIcon({ theme, size }) {
  return theme.path ? (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      aria-hidden="true"
    >
      <path d={theme.path} />
    </svg>
  ) : null;
}
function Header({ weather, theme, f, setF, profile }) {
  const { query, setQuery, load, status } = weather;
  return (
    <header>
      <strong>
        <span id="logo">
          <Art html={symbol(2)} />
        </span>
        SkyBloom
      </strong>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (query.trim()) load(query.trim());
        }}
      >
        <button aria-label="Search">
          <Art html={icon("search")} />
        </button>
        <input
          type="search"
          aria-label="City or country"
          placeholder="Search city or country..."
          required
          maxLength={100}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <i id="seasonIcon">
          <SeasonIcon theme={theme} size={20} />
        </i>
        <button
          type="button"
          id="locate"
          className={status === "Finding your location…" ? "finding" : ""}
          title="Use my location"
          aria-label="Use my location"
          onClick={() => load()}
        >
          <Art html={icon("locate")} />
        </button>
      </form>
      <div className="tools">
        <div className="units">
          {[false, true].map((unit) => (
            <button
              key={String(unit)}
              aria-pressed={f === unit}
              onClick={() => setF(unit)}
            >
              {unit ? "°F" : "°C"}
            </button>
          ))}
        </div>
        <Settings weather={weather} profile={profile} />
      </div>
    </header>
  );
}
function Scene({ current, season, data }) {
  const ref = useRef();
  useLayoutEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      if (width)
        entry.target.style.setProperty(
          "--round",
          (1120 * height) / (380 * width),
        );
    });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);
  const code = current?.weather_code ?? 0;
  const html = React.useMemo(
    () =>
      landscape(
        current?.is_day === 0,
        code >= 3,
        code,
        season,
        skyAt(current, data),
      ),
    [current, code, season, data],
  );
  const last = useRef(html);
  const [old, setOld] = useState(null);
  useLayoutEffect(() => {
    if (last.current === html) return;
    setOld(
      last.current
        .replaceAll('id="sky"', 'id="oldSky"')
        .replaceAll("url(#sky)", "url(#oldSky)"),
    );
    last.current = html;
    const timer = setTimeout(() => setOld(null), 650);
    return () => clearTimeout(timer);
  }, [html]);
  return (
    <div ref={ref} id="scene" aria-hidden="true">
      <div dangerouslySetInnerHTML={{ __html: html }} />
      {old && (
        <div
          className="previous"
          key={current?.time}
          dangerouslySetInnerHTML={{ __html: old }}
        />
      )}
    </div>
  );
}
function Hero({ live, model: base, f, busy, step, select, data }) {
  const model = step ? view(data, f) : base;
  const day = data
    ? Math.max(0, data.daily.time.indexOf(data.current.time.slice(0, 10)))
    : 0;
  const { theme, date, temp, stats } = model;
  const c = data?.current,
    d = data?.daily;
  return (
    <section className="hero">
      <Scene data={data} current={c} season={theme.season} />
      <div className="copy">
        <div className="location">
          <h1 id="city">{data?.place ?? "SkyBloom"}</h1>
          <span id="season">
            <SeasonIcon theme={theme} size={16} />
            {theme.season}
          </span>
        </div>
        <div id="date">
          {step > 0 && <b className="forecastTag">Forecast</b>}
          {date}
        </div>
        <div className="reading">
          <span id="temp">{c && temp(c.temperature_2m)}</span>
          <div>
            <strong id="condition">
              {c ? label(c.weather_code) : "Search for a city"}
            </strong>
            {d && (
              <div id="range">
                <span>Low {temp(d.temperature_2m_min[day])}</span>
                <span>High {temp(d.temperature_2m_max[day])}</span>
              </div>
            )}
          </div>
        </div>
      </div>
      {live && (
        <Timeline
          data={live}
          start={base.start}
          step={step}
          select={select}
          busy={busy}
        />
      )}
      <div id="stats">
        {stats.map(([key, title, value]) => (
          <div className="stat" key={key}>
            <Art html={icon(key, 26)} />
            <div>
              <small>{title}</small>
              {value}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
function Hourly({ data, model }) {
  const { temp, start } = model,
    h = data?.hourly;
  const ref = useRef();
  const [edges, setEdges] = useState([true, true]);
  function check() {
    const el = ref.current;
    setEdges([
      el.scrollLeft < 1,
      el.scrollLeft + el.clientWidth >= el.scrollWidth - 1,
    ]);
  }
  useLayoutEffect(() => {
    ref.current.scrollLeft = 0;
    check();
    const observer = new ResizeObserver(check);
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [data]);
  return (
    <section className="panel">
      <h2>
        <i>
          <Art html={icon("clock")} />
        </i>
        Hourly forecast
        {[-1, 1].map((dir, i) => (
          <button
            key={dir}
            id={i ? "next" : "prev"}
            disabled={edges[i]}
            aria-label={i ? "Next hours" : "Previous hours"}
            onClick={() =>
              ref.current.scrollBy({
                left: dir * ref.current.clientWidth,
                behavior: "smooth",
              })
            }
          >
            {i ? "›" : "‹"}
          </button>
        ))}
      </h2>
      <div id="hours" ref={ref} onScroll={check}>
        {!h
          ? Array.from({ length: 12 }, (_, i) => (
              <div key={i} className="hour" />
            ))
          : h.time.slice(start, start + 24).map((t, i) => {
              const n = start + i;
              const events = data.events.filter(
                (e) =>
                  e.time >= data.current.time &&
                  e.time >= t &&
                  e.time < h.time[n + 1],
              );
              return (
                <React.Fragment key={t}>
                  <div className="hour">
                    {i ? hour(+t.slice(11, 13)) : "Now"}
                    <Art html={symbol(h.weather_code[n], h.is_day[n])} />
                    <b>{temp(h.temperature_2m[n])}</b>
                  </div>
                  {events.map(({ name, time }) => {
                    const sun = name.startsWith("Sun");
                    return (
                      <div
                        key={name + time}
                        className={"hour event " + (sun ? "sun" : "moon")}
                      >
                        {localTime(time)}
                        <Art html={symbol(0, sun)} />
                        <b>
                          {name.endsWith("rise") ? "↑" : "↓"} {name}
                        </b>
                      </div>
                    );
                  })}
                </React.Fragment>
              );
            })}
      </div>
      <div id="skyTimes" aria-label="Today's sun and moon">
        {data?.summary.map(([name, value]) => (
          <div key={name}>
            {name}
            <b>{value}</b>
          </div>
        ))}
      </div>
    </section>
  );
}
function Week({ daily: d, temp }) {
  const low = d && Math.min(...d.temperature_2m_min);
  const span = d && (Math.max(...d.temperature_2m_max) - low || 1);
  return (
    <section className="panel">
      <h2>
        <i>
          <Art html={icon("calendar")} />
        </i>
        7-day forecast
      </h2>
      <div id="days">
        {!d
          ? Array.from({ length: 7 }, (_, i) => <div className="day" key={i} />)
          : d.time.map((t, i) => {
              const min = d.temperature_2m_min[i],
                max = d.temperature_2m_max[i];
              return (
                <div className="day" key={t}>
                  <b>
                    {i
                      ? new Date(t + "T12:00").toLocaleDateString("en-US", {
                          weekday: "long",
                        })
                      : "Today"}
                  </b>
                  <Art html={symbol(d.weather_code[i])} />
                  <span>{label(d.weather_code[i])}</span>
                  <div className="extreme">
                    <small>Low</small>
                    {temp(min)}
                  </div>
                  <i>
                    <em
                      style={{
                        marginLeft: (100 * (min - low)) / span + "%",
                        width: (100 * (max - min)) / span + "%",
                      }}
                    />
                  </i>
                  <div className="extreme">
                    <small>High</small>
                    {temp(max)}
                  </div>
                </div>
              );
            })}
      </div>
    </section>
  );
}
detailNames.forEach((name, i) => (paths[name] = detailIcons[i]));
function App() {
  const weather = useWeather();
  const [earth, show] = useState(false);
  const [command, send] = useState(null);
  const openCity = (city) => {
    show(false);
    weather.load(city);
  };
  const search = (query) => {
    if (!query) {
      openCity();
      return;
    }
    send({ query });
    weather.setQuery("");
  };
  const { data, status, busy } = weather;
  const profile = usePreferences();
  const f = profile.prefs.f;
  const setF = (f) => profile.update({ f });
  const [step, select] = useState(0);
  useLayoutEffect(() => select(0), [data]);
  const model = React.useMemo(() => view(data, f), [data, f]);
  const selected = React.useMemo(
    () => (data ? preview(data, model.start, step) : null),
    [data, model.start, step],
  );
  const index = model.start + step;
  useEffect(() => {
    if (!data) return;
    const city = data.place.split(",")[0];
    const degrees = model.temp(data.current.temperature_2m);
    document.title = city + " " + degrees + (f ? "F" : "C") + " | SkyBloom";
  }, [data, f, model]);
  useLayoutEffect(() => {
    if (model.theme.season) document.body.dataset.season = model.theme.season;
  }, [model.theme.season]);
  return (
    <>
      <Header
        profile={profile}
        weather={{
          ...weather,
          load: (q) => {
            if (earth || (typeof q === "string" && isCountry(q))) {
              show(true);
              search(q);
            } else weather.load(q);
          },
        }}
        theme={model.theme}
        f={f}
        setF={setF}
      />
      <nav className="views" aria-label="Weather views">
        <button aria-pressed={!earth} onClick={() => show(false)}>
          Dashboard
        </button>
        <button
          aria-pressed={earth}
          onClick={() => {
            if (!earth) {
              send(data?.savedCity ? { query: data.savedCity } : null);
              show(true);
            }
          }}
        >
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
          >
            <circle cx="12" cy="12" r="10" />
            <ellipse cx="12" cy="12" rx="4.5" ry="10" />
            <path d="M2 12h20" />
          </svg>
          Earth
        </button>
      </nav>
      {earth ? (
        <Earth weather={{ command }} f={f} openCity={openCity} />
      ) : (
        <main aria-busy={busy} className={data ? "" : "empty"}>
          <div id="notice" role="status">
            {status}
          </div>
          <Hero
            key={
              data?.place +
              data?.current.time +
              data?.latitude +
              data?.longitude
            }
            data={selected}
            live={data}
            step={step}
            select={select}
            model={model}
            busy={busy}
            f={f}
          />
          {selected && (
            <Briefing
              data={selected}
              temp={model.temp}
              index={index}
              step={step}
              prefs={profile.prefs}
            />
          )}
          <Hourly data={data} model={model} />
          <Week daily={data?.daily} temp={model.temp} />
          {selected && (
            <div className="intelligence">
              <Air
                selected={selected}
                prefs={profile.prefs}
                live={data}
                index={index}
              />
            </div>
          )}
          <div id="details">
            {detailNames.map((name, i) => (
              <div key={name} className="panel metric">
                <i>
                  <Art html={icon(name, 26)} />
                </i>
                <div>
                  {name}
                  <strong>{model.values[i]}</strong>
                </div>
              </div>
            ))}
          </div>
        </main>
      )}
    </>
  );
}
createRoot(document.getElementById("root")).render(<App />);
