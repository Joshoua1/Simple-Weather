import React, { useState, useEffect } from "react";

export function preview(data, start, step) {
  if (!step) return data;
  const h = data.hourly;
  const current = Object.fromEntries(
    Object.entries(h).map(([k, v]) => [k, v[start + step]]),
  );
  return { ...data, current };
}

export function Timeline({ data, start, step, select, busy }) {
  const [playing, play] = useState(false);
  useEffect(() => {
    if (busy || step === 24) play(false);
    if (!playing || busy || step === 24) return;
    const timer = setTimeout(() => select(step + 1), 1400);
    return () => clearTimeout(timer);
  }, [step, playing, busy, select]);
  const format = (n) => {
    const t = n ? data.hourly.time[start + n] : data.current.time;
    const h = Number(t.slice(11, 13));
    return (h % 12 || 12) + t.slice(13, 16) + (h < 12 ? " AM" : " PM");
  };
  function jump(n) {
    play(false);
    select(n);
  }
  return (
    <div className="timeline">
      <button
        className="play"
        aria-label={playing ? "Pause forecast" : "Play forecast"}
        onClick={() => {
          if (step === 24) select(0);
          play(!playing);
        }}
      >
        <svg viewBox="0 0 20 20" width="18" height="18" fill="currentColor">
          <path
            d={playing ? "M4 3h4v14H4zM12 3h4v14h-4z" : "M5 2L18 10 5 18Z"}
          />
        </svg>
      </button>
      <div className="track">
        <input
          type="range"
          min="0"
          max="24"
          step="1"
          value={step}
          aria-label="Explore the next 24 hours"
          aria-valuetext={step ? format(step) : "Live"}
          onChange={(e) => jump(+e.target.value)}
          style={{ "--progress": (step / 24) * 100 + "%" }}
        />
        <div>
          {[0, 6, 12, 18, 24].map((n) => (
            <span key={n}>{n ? format(n).replace(":00", "") : "Now"}</span>
          ))}
        </div>
      </div>
      <button
        className="live"
        aria-pressed={!step && !playing}
        onClick={() => jump(0)}
      >
        Live
      </button>
    </div>
  );
}

// Use local sky coordinates to project both bodies onto the illustrated horizon.
export function skyAt(c, data) {
  if (!data) return { x: 820, y: 90, visible: true };
  const date = new Date(
    Date.parse(c.time + "Z") - data.utc_offset_seconds * 1000,
  );
  const observer = new Astronomy.Observer(data.latitude, data.longitude, 0);
  function position(body) {
    const eq = Astronomy.Equator(body, date, observer, true, true);
    return Astronomy.Horizon(date, observer, eq.ra, eq.dec, "normal");
  }
  const sun = position("Sun");
  const body = c.is_day ? sun : position("Moon");
  const radians = Math.PI / 180;
  return {
    x:
      820 -
      175 *
        Math.sin(body.azimuth * radians) *
        Math.cos(body.altitude * radians),
    y: 155 - 108 * Math.sin(body.altitude * radians),
    visible: body.altitude >= -1,
    twilight: sun.altitude < 12 && sun.altitude > -7,
  };
}
