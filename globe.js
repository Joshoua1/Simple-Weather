import { norm, aliases } from "./countryNames.js";
import {
  geoOrthographic,
  geoPath,
  geoGraticule10,
  geoBounds,
  geoContains,
  geoDistance,
  geoCentroid,
  geoArea,
  geoCircle,
} from "d3-geo";
import { feature } from "topojson-client";
import atlas from "world-atlas/countries-50m.json";
import coarse from "world-atlas/countries-110m.json";
const countries = feature(atlas, atlas.objects.countries).features;
const world = feature(coarse, coarse.objects.countries);
export function lookup(q) {
  const key = norm(q);
  return (
    key &&
    countries.find(
      (c) =>
        norm(c.properties.name) === key ||
        (aliases.has(key) && c.id === aliases.get(key)),
    )
  );
}
const rad = Math.PI / 180;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const wrap = (x) => ((((x + 540) % 360) + 360) % 360) - 180;
function halton(n, b) {
  let f = 1,
    v = 0;
  while (n) {
    f /= b;
    v += f * (n % b);
    n = Math.floor(n / b);
  }
  return v;
}
// Sample each polygon in longitude and sine latitude (equal area), proportional to area.
export function region(f) {
  const g = f.geometry;
  const pieces = (g.type === "Polygon" ? [g.coordinates] : g.coordinates)
    .map((coordinates) => ({ type: "Polygon", coordinates }))
    .map((p) => ({ p, size: geoArea(p) }))
    .sort((a, b) => b.size - a.size);
  const total = pieces.reduce((s, p) => s + p.size, 0);
  const points = [];
  const count = total < 0.00001 ? 1 : total < 0.001 ? 6 : 16;
  let j = 0,
    cumulative = pieces[0].size;
  for (let i = 0; i < count; i++) {
    while (j < pieces.length - 1 && cumulative < ((i + 0.5) * total) / count)
      cumulative += pieces[++j].size;
    const poly = pieces[j].p;
    const [[w, s], [e, n]] = geoBounds(poly);
    for (let k = 1; k <= 600; k++) {
      const seed = i + 1 + (k - 1) * count;
      const point = [
        wrap(w + halton(seed, 2) * (e < w ? 360 + e - w : e - w)),
        Math.asin(
          Math.sin(s * rad) +
            halton(seed, 3) * (Math.sin(n * rad) - Math.sin(s * rad)),
        ) / rad,
      ];
      if (geoContains(poly, point)) {
        points.push(point);
        break;
      }
    }
  }
  const center = geoCentroid(pieces[0].p);
  if (!points.length) points.push(center);
  let radius = 0;
  for (const { p, size } of pieces) {
    if (size < total * 0.015) continue;
    for (const pt of p.coordinates[0])
      radius = Math.max(radius, geoDistance(pt, center));
  }
  return {
    name: f.properties.name,
    shape: f,
    center,
    points,
    zoom: clamp(0.8 / Math.sin(Math.min(radius, 1.57)), 1, 18),
  };
}
export function findAt(pt) {
  return countries.find((c) => geoContains(c, pt));
}

function vector([x, y]) {
  return [
    Math.cos(y * rad) * Math.cos(x * rad),
    Math.cos(y * rad) * Math.sin(x * rad),
    Math.sin(y * rad),
  ];
}
// Precompute the global color field only when the forecast or layer changes.
function surface(samples, palette, min, max) {
  const colors = palette.map((s) =>
    s
      .slice(1)
      .match(/../g)
      .map((v) => parseInt(v, 16)),
  );
  const src = samples
    .filter((d) => Number.isFinite(d.v))
    .map((d) => [...vector(d.pt), d.v]);
  if (!src.length) return;
  const field = new Uint8ClampedArray(360 * 180 * 4);
  for (let y = 0; y < 180; y++)
    for (let x = 0; x < 360; x++) {
      const [a, b, c] = vector([x - 179.5, 89.5 - y]);
      let sum = 0,
        weight = 0;
      for (const p of src) {
        const dist = 1.00001 - a * p[0] - b * p[1] - c * p[2];
        const w = 1 / (dist * dist);
        sum += w * p[3];
        weight += w;
      }
      const scaled =
        clamp((sum / weight - min) / (max - min), 0, 0.9999) *
        (colors.length - 1);
      const k = Math.floor(scaled),
        i = (y * 360 + x) * 4;
      for (let m = 0; m < 3; m++)
        field[i + m] =
          colors[k][m] + (scaled - k) * (colors[k + 1][m] - colors[k][m]);
      field[i + 3] = 255;
    }
  return field;
}
export function mount(canvas, pick) {
  const ctx = canvas.getContext("2d"),
    projection = geoOrthographic().precision(0.7),
    path = geoPath(projection, ctx);
  const grid = geoGraticule10(),
    sphere = { type: "Sphere" };
  const backdrop = document.createElement("canvas");
  const tile = document.createElement("canvas"),
    tc = tile.getContext("2d");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let lon = 60,
    lat = 19,
    z = 1,
    W,
    H,
    r,
    scene = {},
    field,
    target,
    dirty = true,
    frame,
    prev = 0,
    spin = !reduce;
  const touches = new Map();
  let moved = false;
  const resize = new ResizeObserver(() => {
    W = canvas.clientWidth;
    H = canvas.clientHeight;
    const ratio = Math.min(devicePixelRatio, 1.6);
    canvas.width = W * ratio;
    canvas.height = H * ratio;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    projection.translate([W / 2, H / 2]).clipExtent([
      [0, 0],
      [W, H],
    ]);
    dirty = true;
  });
  resize.observe(canvas);
  function shape(obj, fill, line, width = 1) {
    ctx.beginPath();
    path(obj);
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (line) {
      ctx.strokeStyle = line;
      ctx.lineWidth = width;
      ctx.stroke();
    }
  }
  function paint() {
    r = Math.min(W, H) * 0.44 * z;
    projection.scale(r).rotate([-lon, -lat]);
    ctx.clearRect(0, 0, W, H);
    ctx.shadowColor = "#2ca9ff";
    ctx.shadowBlur = 32;
    shape(sphere, "#123960", "#68caff", 2);
    ctx.shadowBlur = 0;
    shape(world, "#317785");
    if (field) {
      const w = (tile.width = Math.ceil(W / 3)),
        h = (tile.height = Math.ceil(H / 3));
      const image = tc.createImageData(w, h);
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          if ((x * 3 - W / 2) ** 2 + (y * 3 - H / 2) ** 2 > r * r) continue;
          const pt = projection.invert([x * 3, y * 3]);
          const u = wrap(pt[0]) + 179.5,
            v = clamp(89.5 - pt[1], 0, 178.999);
          const left = (Math.floor(u) + 360) % 360,
            right = (left + 1) % 360;
          const ax = u - Math.floor(u),
            ay = v - Math.floor(v);
          const i = (Math.floor(v) * 360 + left) * 4,
            j = i + 4 * (right - left),
            k = (y * w + x) * 4;
          for (let c = 0; c < 3; c++) {
            const first = field[i + c] * (1 - ax) + field[j + c] * ax;
            const next =
              field[i + c + 1440] * (1 - ax) + field[j + c + 1440] * ax;
            image.data[k + c] = first * (1 - ay) + next * ay;
          }
          image.data[k + 3] = 255;
        }
      tc.putImageData(image, 0, 0);
      ctx.globalAlpha = 0.76;
      ctx.drawImage(tile, 0, 0, W, H);
      ctx.globalAlpha = 1;
    }
    shape(grid, null, "#d0f3ff30", 0.6);
    shape(world, "#fff8d41c", "#e3faff99", 0.8);
    const shade = ctx.createRadialGradient(
      W / 2 - r * 0.23,
      H / 2 - r * 0.33,
      0,
      W / 2,
      H / 2,
      r,
    );
    shade.addColorStop(0, "#ffffff24");
    shade.addColorStop(0.78, "#03153518");
    shade.addColorStop(0.96, "#02183377");
    shade.addColorStop(1, "#76dfff77");
    shape(sphere, shade, "#9ee7ff", 1.5);
    if (scene.night)
      shape(
        geoCircle().center(scene.night).radius(90)(),
        "#010a24b5",
        "#ffdf94",
        1.5,
      );
    if (scene.location?.shape)
      shape(scene.location.shape, "#ffffff14", "#fff6a6", 2);
    function dot(pt, size, color) {
      if (geoDistance(pt, [lon, lat]) > Math.PI / 2) return;
      const [x, y] = projection(pt);
      ctx.beginPath();
      ctx.arc(x, y, size, 0, 7);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.strokeStyle = "#00132caa";
      ctx.stroke();
    }
    for (const d of scene.samples || [])
      if (Number.isFinite(d.v)) dot(d.pt, 2, "#ffffffb0");
    for (const p of scene.location?.points || [])
      dot(p, scene.location.shape ? 4 : 7, "#ffed96");
    if (
      scene.location &&
      !scene.location.shape &&
      geoDistance(scene.location.center, [lon, lat]) < 1.56
    ) {
      const [x, y] = projection(scene.location.center);
      const title = scene.location.name;
      ctx.font = "600 14px Segoe UI, sans-serif";
      const width = ctx.measureText(title).width + 24;
      ctx.fillStyle = "#061932e6";
      ctx.beginPath();
      ctx.roundRect(x - width / 2, y - 50, width, 32, 12);
      ctx.fill();
      ctx.fillStyle = "white";
      ctx.textAlign = "center";
      ctx.fillText(title, x, y - 29);
    }
  }
  function animate(t) {
    frame = requestAnimationFrame(animate);
    if (!W || !H || t - prev < 33) return;
    const dt = Math.min(80, t - prev);
    prev = t;
    if (target) {
      const k = reduce ? 1 : 1 - Math.exp(-dt / 200);
      lon = wrap(lon + wrap(target.center[0] - lon) * k);
      lat += (target.center[1] - lat) * k;
      z += (target.zoom - z) * k;
      if (
        Math.abs(wrap(target.center[0] - lon)) +
          Math.abs(lat - target.center[1]) +
          Math.abs(z - target.zoom) <
        0.01
      )
        target = null;
      dirty = true;
    } else if (spin && !touches.size) {
      lon = wrap(lon + dt * 0.002);
      dirty = true;
    }
    if (dirty) {
      paint();
      if (scene.motion && !reduce) {
        if (backdrop.width !== canvas.width) backdrop.width = canvas.width;
        if (backdrop.height !== canvas.height) backdrop.height = canvas.height;
        backdrop.getContext("2d").clearRect(0, 0, canvas.width, canvas.height);
        backdrop.getContext("2d").drawImage(canvas, 0, 0);
      }
      dirty = false;
    }
    if (!reduce && scene.motion && scene.samples) {
      ctx.clearRect(0, 0, W, H);
      ctx.drawImage(backdrop, 0, 0, W, H);
      for (const { pt, v, bearing } of scene.samples) {
        if (!v || geoDistance(pt, [lon, lat]) > 1.55) continue;
        const [x, y] = projection(pt);
        ctx.save();
        ctx.translate(x, y);
        if (scene.motion === "cloud") {
          if (v > 20) {
            ctx.fillStyle = "rgba(255,255,255," + v / 350 + ")";
            ctx.beginPath();
            ctx.ellipse(
              Math.sin(t / 4500 + pt[0]) * 12,
              0,
              6 + v / 6,
              3 + v / 20,
              0,
              0,
              Math.PI * 2,
            );
            ctx.fill();
          }
          ctx.restore();
          continue;
        }
        // Project the downwind tangent to keep motion aligned when the globe rotates.
        if (scene.motion === "wind") {
          const dir = (bearing + 180) * rad;
          const [dx, dy] = projection([
            pt[0] +
              (Math.sin(dir) * 0.01) / Math.max(0.01, Math.cos(pt[1] * rad)),
            pt[1] + Math.cos(dir) * 0.01,
          ]);
          ctx.rotate(Math.atan2(y - dy, x - dx) + Math.PI / 2);
        }
        ctx.strokeStyle = "#ffffffbb";
        ctx.lineWidth = 1.6;
        for (let i = 0; i < Math.min(9, Math.ceil(v)); i++) {
          const a = ((t * 0.035 + i * 9) % 35) - 18;
          ctx.beginPath();
          ctx.moveTo(i * 4 - 10, a);
          ctx.lineTo(i * 4 - 10, a + (scene.motion === "wind" ? -9 : 6));
          ctx.stroke();
        }
        ctx.restore();
      }
    }
  }
  function manual() {
    target = null;
    spin = false;
    dirty = true;
  }
  function zoom(f) {
    manual();
    z = clamp(z * f, 0.75, 22);
  }
  function local(e) {
    const b = canvas.getBoundingClientRect();
    return [e.clientX - b.left, e.clientY - b.top];
  }
  const gap = () => {
    const [a, b] = [...touches.values()];
    return Math.hypot(a[0] - b[0], a[1] - b[1]);
  };
  canvas.onpointerdown = (e) => {
    manual();
    canvas.setPointerCapture(e.pointerId);
    touches.set(e.pointerId, local(e));
    moved = touches.size > 1;
  };
  canvas.onpointermove = (e) => {
    if (!touches.has(e.pointerId)) return;
    const p = local(e),
      last = touches.get(e.pointerId);
    const distance = touches.size === 2 ? gap() : 0;
    if (!distance && !moved && Math.hypot(p[0] - last[0], p[1] - last[1]) < 4)
      return;
    touches.set(e.pointerId, p);
    moved = true;
    if (distance) zoom(gap() / distance);
    else {
      lon = wrap(lon - ((p[0] - last[0]) * 60) / r);
      lat = clamp(lat + ((p[1] - last[1]) * 60) / r, -89, 89);
      dirty = true;
    }
  };
  canvas.onpointerup = (e) => {
    const p = local(e);
    touches.delete(e.pointerId);
    if (!moved && Math.hypot(p[0] - W / 2, p[1] - H / 2) <= r)
      pick(projection.invert(p));
  };
  canvas.onpointercancel = (e) => touches.delete(e.pointerId);
  canvas.onwheel = (e) => {
    e.preventDefault();
    zoom(Math.exp(-e.deltaY * 0.001));
  };
  canvas.onkeydown = (e) => {
    if (!["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.key))
      return;
    e.preventDefault();
    manual();
    lon = wrap(
      lon + (e.key === "ArrowRight" ? 10 : e.key === "ArrowLeft" ? -10 : 0) / z,
    );
    lat = clamp(
      lat + (e.key === "ArrowUp" ? 10 : e.key === "ArrowDown" ? -10 : 0) / z,
      -89,
      89,
    );
  };
  frame = requestAnimationFrame(animate);
  return {
    zoom,
    focus(loc) {
      target = loc || { center: [60, 19], zoom: 1 };
      spin = !loc && !reduce;
    },
    update(next) {
      scene = next;
      field = next.night ? null : surface(next.samples, ...next.scale);
      dirty = true;
    },
    destroy() {
      cancelAnimationFrame(frame);
      resize.disconnect();
    },
  };
}

window.EarthMap = { lookup, region, mount, findAt };
