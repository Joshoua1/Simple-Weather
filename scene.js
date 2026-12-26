export function label(code) {
  if (code < 4)
    return ["Clear", "Mostly clear", "Partly cloudy", "Overcast"][code];
  if (code < 50) return "Fog";
  if (code < 60) return "Drizzle";
  if (code >= 95) return "Thunderstorms";
  return (code >= 71 && code <= 77) || code >= 85 ? "Snow" : "Rain";
}
// Layered mountain silhouettes, with a repeatable skyline across renders.
export function landscape(night, wet, code = 0, season, sky) {
  const colors = night
    ? [
        "#10244d",
        "#6476ae",
        "#bac6e8",
        "#596a9c",
        "#344e80",
        "#1d3864",
        "#102945",
      ]
    : wet
      ? [
          "#47668c",
          "#b8cad9",
          "#eee1d4",
          "#829bb3",
          "#577895",
          "#345a78",
          "#163c58",
        ]
      : [
          "#618ee0",
          "#ffb897",
          "#ffe6a7",
          "#bd8da4",
          "#866f98",
          "#495886",
          "#203c62",
        ];
  const ridges = {
    Monsoon: ["#abcdd4", "#579e9a", "#25756e", "#104454"],
    Winter: ["#e3f4ff", "#93b8dc", "#527fae", "#24496b"],
    Spring: ["#eeb8cd", "#92c5b0", "#468b82", "#194c53"],
    Summer: ["#ffc883", "#8db5aa", "#368990", "#13465c"],
    Autumn: ["#ffc58a", "#d78356", "#995058", "#502f47"],
  }[season];
  if (ridges) {
    colors.splice(
      3,
      4,
      ...ridges.map((color) => {
        const shade = night ? 0.5 : wet ? 0.8 : 1;
        return color.replace(/[a-f0-9]{2}/gi, (hex) =>
          Math.round(parseInt(hex, 16) * shade)
            .toString(16)
            .padStart(2, "0"),
        );
      }),
    );
  }
  if (sky.twilight && !wet)
    colors.splice(0, 3, "#615b9e", "#ff956f", "#ffd7a0");
  else if (!night && !wet) colors.splice(0, 3, "#387cd2", "#83cafa", "#d8f3ff");
  let seed = 13;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  let art = `<svg viewBox="0 0 1120 380" preserveAspectRatio="none" aria-hidden="true">
    <defs><linearGradient id="sky" x2="0" y2="1">
    <stop stop-color="${colors[0]}"/><stop offset=".47" stop-color="${colors[1]}"/>
    <stop offset=".64" stop-color="${colors[2]}"/><stop offset="1" stop-color="${colors[0]}"/>
    </linearGradient></defs><path fill="url(#sky)" d="M0 0H1120V380H0Z"/>
    <svg overflow="visible" opacity="${sky.visible ? (wet ? 0.35 : 1) : 0}" x="${sky.x - 140}" y="${sky.y - 110}" width="280" height="220" viewBox="0 0 280 220">
    <g id="planet"><circle id="orb" cx="140" cy="110" r="85" fill="#fff4ca33"/>
    <circle cx="140" cy="110" r="57" fill="#fff7d5"/></g></svg>`;
  for (let i = 0; i < 42; i++) {
    art += `<ellipse cx="${random() * 1120}" cy="${random() * 175}" rx="${night ? 1 : random() * 95}" ry="${night ? 1 : random() * 3}" fill="white" opacity="${night ? 0.65 : 0.19}"/>`;
  }
  if (code > 0) {
    for (let i = 0; i < (wet ? 9 : 4); i++) {
      art += `<g transform="translate(${random() * 1160 - 100} ${random() * 120 + 20})"><path class="cloudbank" style="animation-delay:-${i * 4}s" fill="${night ? "#9faed0" : "#fff"}" opacity="${wet ? 0.24 : 0.36}" d="M0 22Q10 8 35 12C47 -12 90 -8 108 5Q158 0 172 22Z"/></g>`;
    }
  }
  if (night && !wet)
    art +=
      '<path class="meteor" d="M960 20l-42 16" stroke="white" stroke-width="1.5"/>';
  if (!night && code < 3)
    art +=
      '<path class="birds" d="M510 55q8-3 13 4 6-8 14-5m17 20q6-3 11 3 4-7 11-5" fill="none" stroke="#213954" stroke-width="2"/>';
  // Keep the mountains fixed across different cloud and star counts.
  seed = 241;
  const layers = [
    [96, 165, 115, 148, 98, 166, 122, 175, 146, 191, 129, 101, 155],
    [165, 109, 173, 132, 174, 146, 187, 142, 197, 213, 168, 143, 96],
    [125, 169, 152, 186, 147, 172, 210, 192, 224, 230, 208, 184, 156],
    [175, 155, 192, 160, 197, 215, 229, 246, 271, 268, 234, 197, 174],
  ];
  layers.forEach((ridge, k) => {
    let d = "M0 380",
      trees = "";
    for (let x = 0; x < 1120; x += 4) {
      const pos = (x * 12) / 1120,
        j = Math.floor(pos);
      const y = ridge[j] + (ridge[j + 1] - ridge[j]) * (pos - j) + random() * 6;
      d += " L" + x + " " + Math.round(y);
      if (k === 3 && (x < 650 || x > 895)) {
        const h = (random() + 0.18) * (12 + Math.max(0, x - 900) * 0.45);
        trees += `M${x} ${y + 8}l${-h * 0.18} 0 ${h * 0.1} ${-h * 0.36}h${-h * 0.05}l${h * 0.13} ${-h * 0.64} ${h * 0.13} ${h * 0.64}h${-h * 0.05}l${h * 0.1} ${h * 0.36}Z`;
      }
    }
    art += `<path fill="${colors[k + 3]}" d="${d}L1120 380Z${trees}"/>`;
    if (k === 2) {
      art += '<path fill="' + colors[2] + '" d="M0 229H1120V380H0Z"/>';
      for (let i = 0; i < 75; i++)
        art += `<rect x="${760 + random() * 120}" y="${229 + random() * 60}" width="${random() * 55}" height="1" fill="#fff6cd" opacity=".6"/>`;
    }
  });

  if (code === 45 || code === 48)
    art +=
      '<path class="cloudbank" fill="#e4edf6" opacity=".48" d="M-250 115H1400V228H-250Z" style="filter:blur(30px)"/>';
  if (code >= 95)
    art +=
      '<path class="bolt" fill="#fff7db" d="M902 0l-64 82h29l-43 84 81-102h-35l57-64Z"/>';
  if (code >= 50) {
    const snow = label(code) === "Snow";
    for (let i = 0; i < 80; i++) {
      art +=
        '<path class="fall" stroke="#fff" stroke-linecap="round" stroke-width="' +
        (snow ? 4 : 1.3) +
        '" style="animation-duration:' +
        (snow ? 6 : 1.3) +
        "s;animation-delay:-" +
        random() * 7 +
        's" d="M' +
        random() * 1200 +
        " 0l" +
        (snow ? "0 1" : "-3 10") +
        '"/>';
    }
  }
  return art + "</svg>" + seasonMotion(season, code, random);
}

function seasonMotion(season, code, random) {
  // The weather layer already draws precipitation during rain or snow.
  if (code >= 50 && (season === "Winter" || season === "Monsoon")) return "";
  const effects = {
    Autumn: [24, 10, ["#ffa944", "#e76b30", "#ffcc64", "#c54928"]],
    Spring: [30, 12, ["#ffb8cf", "#ffe4ee", "#ff99bd"]],
    Winter: [54, 11, ["#fff", "#daefff"]],
    Monsoon: [65, 1.9, ["#d2f7ff", "#aff2fa"]],
    Summer: [18, 14, ["#fff6bd", "#ffda7c"]],
  };
  if (!effects[season]) return "";
  const [count, speed, palette] = effects[season];
  let html = '<div class="particles" aria-hidden="true">';
  for (let i = 0; i < count; i++) {
    const duration = speed * (0.75 + random() * 0.65);
    const color = palette[i % palette.length];
    html += `<i style="left:${random() * 108}%;--size:${0.5 + random() * 0.7};--tone:${color};--speed:${duration}s;--delay:-${random() * duration}s"><b></b></i>`;
  }
  return html + "</div>";
}
