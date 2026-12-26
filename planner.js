export const activities = [
  "Running",
  "Cycling",
  "Photography",
  "Drying clothes",
  "Stargazing",
  "Outdoor sports",
];

export function clock(time) {
  const h = Number(time.slice(11, 13));
  return (
    (h % 12 || 12) +
    (time.slice(14, 16) === "00" ? "" : time.slice(13, 16)) +
    (h < 12 ? " AM" : " PM")
  );
}

export function rating(activity, h, i, quality = []) {
  if (
    quality[i] > 100 &&
    ["Running", "Cycling", "Outdoor sports"].includes(activity)
  )
    return 0;
  const night = !h.is_day[i],
    code = h.weather_code[i];
  const stars = activity === "Stargazing",
    dry = activity === "Drying clothes",
    photo = activity === "Photography";
  if (stars !== night || code >= 95) return 0;
  const temp = h.apparent_temperature[i],
    wind = h.wind_speed_10m[i],
    rain = h.precipitation_probability[i];
  const visibility = Math.max(0, 1 - h.visibility[i] / 10000);
  const wet = code >= 50;
  if ((stars || dry) && wet) return 0;
  let penalty = rain * 0.7 + (wet ? 45 : 0) + visibility * 25;
  if (stars) penalty += h.cloud_cover[i] * 0.95;
  else if (dry)
    penalty +=
      Math.max(0, h.relative_humidity_2m[i] - 35) * 0.7 +
      Math.max(0, 22 - temp) * 2 +
      Math.max(0, wind - 25);
  else if (photo)
    penalty +=
      (h.is_day[i - 1] === 0 || h.is_day[i + 1] === 0 ? 0 : 20) +
      Math.max(0, h.cloud_cover[i] - 60) * 0.5;
  else
    penalty +=
      Math.abs(temp - (activity === "Running" ? 14 : 18)) * 2 +
      Math.max(0, h.uv_index[i] - 3) * 4;
  if (!dry)
    penalty += Math.max(0, wind - 12) * (activity === "Cycling" ? 2 : 1);
  return Math.max(0, Math.round(100 - penalty));
}

export function bestWindow(activity, h, start, quality) {
  let best = null;
  for (let i = start; i < start + 24; i++) {
    const score = Math.min(
      rating(activity, h, i, quality),
      rating(activity, h, i + 1, quality),
    );
    if (score >= 45 && (!best || score > best.score)) best = { score, i };
  }
  return best;
}

export function outfit(c, rain, uv) {
  const t = c.apparent_temperature;
  const items = [
    t < 5
      ? "Warm coat and gloves"
      : t < 15
        ? "Jacket"
        : t < 22
          ? "Light layer"
          : t >= 28 || c.relative_humidity_2m > 75
            ? "Breathable clothing"
            : "T-shirt",
  ];
  if (c.wind_speed_10m > 22) items.push("Windbreaker");
  if (rain >= 40 || c.weather_code >= 50) items.push("Waterproof layer");
  if (uv >= 3) items.push("Sun hat");
  return items;
}
