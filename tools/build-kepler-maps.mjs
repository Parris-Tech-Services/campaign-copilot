#!/usr/bin/env node
/**
 * Builds the three interactive Kepler maps as SVG.
 *
 * Kepler is fictional, so the terrain is *plausible* Appalachian ridge-and-valley
 * form (contours, dendritic drainage, switchback roads) rather than a survey.
 * Every label, marker and site comes from src/data/keplerMaps.json, which mirrors
 * the evidence tiers used in the Kepler gazetteer.
 *
 *   node tools/build-kepler-maps.mjs          # regenerate
 *   node tools/build-kepler-maps.mjs --check  # fail if committed output is stale
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

const root = new URL('../', import.meta.url);
const dataUrl = new URL('src/data/keplerMaps.json', root);
const outDirs = ['motw/maps/', 'public/motw/maps/'].map(dir => new URL(dir, root));
const checkOnly = process.argv.includes('--check');

const W = 1400;
const H = 1000;
const FONT = 'Georgia, "Times New Roman", serif';
const UI = 'system-ui, -apple-system, "Segoe UI", sans-serif';

// ---------------------------------------------------------------- noise
function hash2(i, j, seed) {
  let n = i * 374761393 + j * 668265263 + seed * 1442695040;
  n = (n ^ (n >> 13)) * 1274126177;
  return ((n ^ (n >> 16)) >>> 0) / 4294967295;
}
const smooth = t => t * t * (3 - 2 * t);
function valueNoise(x, y, seed) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = smooth(x - xi), yf = smooth(y - yi);
  const a = hash2(xi, yi, seed), b = hash2(xi + 1, yi, seed);
  const c = hash2(xi, yi + 1, seed), d = hash2(xi + 1, yi + 1, seed);
  return (a * (1 - xf) + b * xf) * (1 - yf) + (c * (1 - xf) + d * xf) * yf;
}
function fbm(x, y, seed, octaves = 4) {
  let sum = 0, amp = 1, freq = 1, norm = 0;
  for (let o = 0; o < octaves; o += 1) {
    sum += amp * (valueNoise(x * freq, y * freq, seed + o * 101) - 0.5) * 2;
    norm += amp;
    amp *= 0.5;
    freq *= 2.07;
  }
  return sum / norm;
}

// ---------------------------------------------------------------- geometry
const distToSegment = (px, py, ax, ay, bx, by) => {
  const dx = bx - ax, dy = by - ay;
  const len = dx * dx + dy * dy || 1;
  let t = ((px - ax) * dx + (py - ay) * dy) / len;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
};
const distToPath = (px, py, pts) => {
  let best = Infinity;
  for (let i = 0; i < pts.length - 1; i += 1) {
    best = Math.min(best, distToSegment(px, py, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]));
  }
  return best;
};
const pointInPoly = (x, y, poly) => {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i, i += 1) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
};
const round = n => Math.round(n * 10) / 10;

/** Catmull-Rom through points, emitted as cubic beziers. */
function smoothD(pts, closed = false) {
  if (pts.length < 2) return '';
  const p = closed ? [pts[pts.length - 1], ...pts, pts[0], pts[1]] : [pts[0], ...pts, pts[pts.length - 1]];
  let d = `M${round(p[1][0])} ${round(p[1][1])}`;
  for (let i = 1; i < p.length - 2; i += 1) {
    const [x0, y0] = p[i - 1], [x1, y1] = p[i], [x2, y2] = p[i + 1], [x3, y3] = p[i + 2];
    d += `C${round(x1 + (x2 - x0) / 6)} ${round(y1 + (y2 - y0) / 6)} ` +
         `${round(x2 - (x3 - x1) / 6)} ${round(y2 - (y3 - y1) / 6)} ${round(x2)} ${round(y2)}`;
  }
  return d;
}

// ---------------------------------------------------------------- terrain field
function buildField(shape) {
  const { base, relief = [], noiseAmp = 12, seed = 7, tilt = [0, 0] } = shape;
  return (x, y) => {
    let h = base + tilt[0] * (x / W) + tilt[1] * (y / H);
    let incision = 0;
    for (const r of relief) {
      if (r.type === 'valley') {
        // drainage incises to the deepest valley, it does not stack pits
        const d = distToPath(x, y, r.pts);
        incision = Math.max(incision, r.amp * Math.exp(-Math.pow(d / r.width, 2)));
      } else {
        const d = Math.hypot(x - r.x, y - r.y);
        h += r.amp * Math.exp(-Math.pow(d / r.width, 2));
      }
    }
    h -= incision;
    h += noiseAmp * fbm(x / 240, y / 240, seed, 3);
    return h;
  };
}

// ---------------------------------------------------------------- simplify
function simplify(pts, tolerance) {
  const out = [pts[0]];
  for (let i = 1; i < pts.length - 1; i += 1) {
    if (Math.hypot(pts[i][0] - out[out.length - 1][0], pts[i][1] - out[out.length - 1][1]) >= tolerance) out.push(pts[i]);
  }
  out.push(pts[pts.length - 1]);
  return out;
}

// ---------------------------------------------------------------- contours
function contourPaths(elev, interval, box) {
  const step = 6;
  const x0 = box.x0, y0 = box.y0, x1 = box.x1, y1 = box.y1;
  const nx = Math.ceil((x1 - x0) / step) + 1;
  const ny = Math.ceil((y1 - y0) / step) + 1;
  const grid = [];
  for (let j = 0; j < ny; j += 1) {
    const row = [];
    for (let i = 0; i < nx; i += 1) row.push(elev(x0 + i * step, y0 + j * step));
    grid.push(row);
  }
  const lo = Math.min(...grid.map(r => Math.min(...r)));
  const hi = Math.max(...grid.map(r => Math.max(...r)));
  const first = Math.ceil(lo / interval) * interval;

  // segments keyed by the grid edge they touch, so neighbouring cells always link
  // bit order: 8=top-left, 4=top-right, 2=bottom-right, 1=bottom-left (corner above the level)
  const table = {
    1: [['left', 'bottom']], 2: [['bottom', 'right']], 3: [['left', 'right']], 4: [['top', 'right']],
    5: [['top', 'left'], ['bottom', 'right']], 6: [['top', 'bottom']], 7: [['top', 'left']],
    8: [['top', 'left']], 9: [['top', 'bottom']], 10: [['top', 'right'], ['left', 'bottom']],
    11: [['top', 'right']], 12: [['left', 'right']], 13: [['bottom', 'right']], 14: [['left', 'bottom']],
  };

  const out = [];
  for (let level = first; level <= hi; level += interval) {
    const links = new Map();
    const segments = [];
    const add = (aKey, aPt, bKey, bPt) => {
      const id = segments.length;
      segments.push({ aKey, aPt, bKey, bPt });
      for (const key of [aKey, bKey]) {
        if (!links.has(key)) links.set(key, []);
        links.get(key).push(id);
      }
    };
    for (let j = 0; j < ny - 1; j += 1) {
      for (let i = 0; i < nx - 1; i += 1) {
        const h00 = grid[j][i], h10 = grid[j][i + 1], h01 = grid[j + 1][i], h11 = grid[j + 1][i + 1];
        const idx = (h00 > level ? 8 : 0) | (h10 > level ? 4 : 0) | (h11 > level ? 2 : 0) | (h01 > level ? 1 : 0);
        if (idx === 0 || idx === 15) continue;
        const ax = x0 + i * step, ay = y0 + j * step;
        const tx = (ha, hb) => (level - ha) / (hb - ha);
        const edges = {
          top: { key: `H${i}:${j}`, pt: [round(ax + tx(h00, h10) * step), round(ay)] },
          right: { key: `V${i + 1}:${j}`, pt: [round(ax + step), round(ay + tx(h10, h11) * step)] },
          bottom: { key: `H${i}:${j + 1}`, pt: [round(ax + tx(h01, h11) * step), round(ay + step)] },
          left: { key: `V${i}:${j}`, pt: [round(ax), round(ay + tx(h00, h01) * step)] },
        };
        // saddles (5 and 10) are ambiguous: resolve them with the true field value at the cell centre,
        // so neighbouring cells always agree and the two arcs never cross at a shared edge
        let pairs = table[idx];
        if (idx === 5 || idx === 10) {
          const centre = elev(ax + step / 2, ay + step / 2);
          const centreAbove = centre > level;
          if (idx === 5) pairs = centreAbove ? [['top', 'left'], ['bottom', 'right']] : [['top', 'right'], ['bottom', 'left']];
          else pairs = centreAbove ? [['top', 'right'], ['bottom', 'left']] : [['top', 'left'], ['bottom', 'right']];
        }
        for (const [ea, eb] of pairs) {
          add(edges[ea].key, edges[ea].pt, edges[eb].key, edges[eb].pt);
        }
      }
    }
    const used = new Array(segments.length).fill(false);
    for (let id = 0; id < segments.length; id += 1) {
      if (used[id]) continue;
      const firstSeg = segments[id];
      used[id] = true;
      const chain = [firstSeg.aPt, firstSeg.bPt];
      let tailKey = firstSeg.bKey;
      for (let guard = 0; guard < 20000; guard += 1) {
        const nextId = (links.get(tailKey) || []).find(cid => !used[cid]);
        if (nextId === undefined) break;
        used[nextId] = true;
        const seg = segments[nextId];
        const forward = seg.aKey === tailKey;
        chain.push(forward ? seg.bPt : seg.aPt);
        tailKey = forward ? seg.bKey : seg.aKey;
      }
      let headKey = firstSeg.aKey;
      for (let guard = 0; guard < 20000; guard += 1) {
        const prevId = (links.get(headKey) || []).find(cid => !used[cid]);
        if (prevId === undefined) break;
        used[prevId] = true;
        const seg = segments[prevId];
        const forward = seg.aKey === headKey;
        chain.unshift(forward ? seg.bPt : seg.aPt);
        headKey = forward ? seg.bKey : seg.aKey;
      }
      if (chain.length > 3) out.push({ level, pts: simplify(chain, 2.4) });
    }
  }
  return out;
}

// ---------------------------------------------------------------- builders
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const label = (x, y, text, cls = 'lbl', anchor = 'middle', rot = 0) =>
  `<text x="${round(x)}" y="${round(y)}" class="${cls}" text-anchor="${anchor}"${rot ? ` transform="rotate(${rot} ${round(x)} ${round(y)})"` : ''}>${esc(text)}</text>`;

function road(points, kind) {
  const d = smoothD(points);
  const styles = {
    highway: ['#f7f2e4', 13, '#9a7b52', 3.4],
    paved: ['#f7f2e4', 9, '#a58a63', 2.4],
    dirt: ['#e9dfc6', 6.5, '#8d7454', 1.8],
    trail: ['none', 0, '#8b6f4e', 1.5],
  }[kind];
  if (kind === 'trail') return `<path class="road trail" d="${d}" fill="none" stroke="${styles[2]}" stroke-width="${styles[3]}" stroke-dasharray="1 6" stroke-linecap="round"/>`;
  return `<path class="road ${kind}" d="${d}" fill="none" stroke="${styles[2]}" stroke-width="${styles[1]}" stroke-linejoin="round" stroke-linecap="round"/>` +
         `<path class="road-fill ${kind}" d="${d}" fill="none" stroke="${styles[0]}" stroke-width="${styles[1] - styles[3] * 2}" stroke-linejoin="round" stroke-linecap="round"/>`;
}

function buildings(list) {
  return '<g class="buildings">' + list.map(b => {
    if (b.kind === 'dome') {
      return `<g><circle cx="${b.x}" cy="${b.y}" r="${b.r}" class="roof"/><circle cx="${b.x}" cy="${b.y}" r="${b.r * 0.62}" fill="none" stroke="#7c4a3a" stroke-width="1" stroke-dasharray="2 3"/>` +
             `<circle cx="${b.x}" cy="${b.y}" r="${b.r * 0.16}" fill="#7c4a3a"/></g>`;
    }
    const rot = b.rot || 0;
    return `<g${rot ? ` transform="rotate(${rot} ${b.x} ${b.y})"` : ''}>` +
      `<rect x="${round(b.x - b.w / 2)}" y="${round(b.y - b.h / 2)}" width="${b.w}" height="${b.h}" rx="${b.r || 1.5}" class="roof"/>` +
      `<line x1="${round(b.x - b.w / 2)}" y1="${round(b.y)}" x2="${round(b.x + b.w / 2)}" y2="${round(b.y)}" stroke="#8a5a45" stroke-width=".7" opacity=".7"/></g>`;
  }).join('') + '</g>';
}

function trees(polys, seed, count) {
  let s = seed;
  const rnd = () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; };
  const out = [];
  let guard = 0;
  while (out.length < count && guard < count * 40) {
    guard += 1;
    const x = 20 + rnd() * (W - 40), y = 20 + rnd() * (H - 40);
    if (!polys.some(poly => pointInPoly(x, y, poly))) continue;
    const t = 3 + rnd() * 2;
    out.push(`<path d="M${round(x)} ${round(y + t)}L${round(x)} ${round(y - t)}M${round(x - t * 0.7)} ${round(y)}L${round(x + t * 0.7)} ${round(y)}M${round(x)} ${round(y - t * 0.7)}L${round(x)} ${round(y + t * 0.7)}" stroke="#6d8560" stroke-width="1" opacity=".5"/>`);
  }
  return out.join('');
}

function marker(place, index, mapId) {
  const cls = ['marker', place.evidence === 'keeper' || place.evidence === 'canon' && /Keeper-only/.test(place.type) ? 'secret' : '', place.evidence === 'later' ? 'later' : ''].filter(Boolean).join(' ');
  const ring = (place.spoiler || /Keeper-only/.test(place.type)) ? `<circle cx="${place.x}" cy="${place.y}" r="17" fill="none" stroke="#7b4b8a" stroke-width="1.4" stroke-dasharray="3 3" opacity=".8"/>` : '';
  return `<g class="${cls}" data-place="${esc(place.id)}" data-map="${mapId}" tabindex="0" role="button" aria-label="${esc(place.name)}">` +
    ring +
    `<circle cx="${place.x}" cy="${place.y}" r="11" class="pin"/>` +
    `<text x="${place.x}" y="${place.y + 4}" class="pinlbl">${index + 1}</text></g>`;
}

// ---------------------------------------------------------------- paths
function relPath(pts) {
  const [x0, y0] = pts[0];
  let d = `M${Math.round(x0)} ${Math.round(y0)}`;
  for (let i = 1; i < pts.length; i += 1) {
    const dx = Math.round(pts[i][0] - pts[i - 1][0]);
    const dy = Math.round(pts[i][1] - pts[i - 1][1]);
    if (dx || dy) d += `l${dx} ${dy}`;
  }
  return d;
}

// ---------------------------------------------------------------- document
function buildMap(map, mapIndex) {
  const cfg = MAPS[map.id];
  const elev = buildField(cfg.field);
  const contours = contourPaths(elev, cfg.interval, { x0: 0, y0: 0, x1: W, y1: H });
  const drains = cfg.streams || [];
  const indexEvery = cfg.interval * 5;

  const contourSvg = contours.map(c => {
    const d = relPath(c.pts);
    const major = Math.abs(c.level % indexEvery) < 0.001;
    return `<path d="${d}" class="${major ? 'contour index' : 'contour'}"/>`;
  }).join('');
  const drainSvg = drains.map(pts => `<path d="${smoothD(pts)}" class="stream"/>`).join('');

  const forestSvg = cfg.forest.map(poly => {
    const d = `M${poly.map(p => `${p[0]} ${p[1]}`).join('L')}Z`;
    return `<path d="${d}" class="forest"/><path d="${d}" class="forest-trees"/>`;
  }).join('');

  const waterSvg = `<path d="${smoothD(cfg.river)}" class="river"/>` +
    (cfg.ponds || []).map(pt => `<ellipse cx="${pt.x}" cy="${pt.y}" rx="${pt.rx}" ry="${pt.ry}" class="pond"/>`).join('');

  const roadSvg = cfg.roads.map(r => road(r.pts, r.kind)).join('');
  const buildingSvg = buildings(cfg.buildings);

  const gateRing = cfg.ring ? `<g class="ring-layer"><circle cx="${cfg.ring.x}" cy="${cfg.ring.y}" r="${cfg.ring.r}" class="radius"/>${label(cfg.ring.x, cfg.ring.y - cfg.ring.r - 10, cfg.ring.label, 'radiuslbl')}</g>` : '';
  const cave = cfg.cave ? `<g class="cave" transform="translate(${cfg.cave.x} ${cfg.cave.y})"><path d="M-16 8q16-26 32 0" fill="#3d3a35" stroke="#2c2a26" stroke-width="2"/><path d="M-10 8q10-16 20 0" fill="#151512"/></g>` : '';

  const labelsSvg = cfg.labels.map(l => label(l.x, l.y, l.text, l.cls || 'lbl', l.anchor || 'middle', l.rot || 0)).join('');
  const spotsSvg = (cfg.spots || []).map(spot => `<g class="spot"><circle cx="${spot.x}" cy="${spot.y}" r="2"/><text x="${spot.x + 5}" y="${spot.y - 4}">${Math.round(elev(spot.x, spot.y))} m</text></g>`).join('');
  const markersSvg = `<g class="markers">${map.places.map((p, i) => marker(p, i, map.id)).join('')}</g>`;

  const legendItems = [
    ['highway', 'Highway'], ['paved', 'Street'], ['dirt', 'Dirt road'], ['trail', 'Trail'], ['river', 'Water'],
  ].map(([kind, text], i) => {
    const y = 902 + i * 17;
    const sample = kind === 'highway' ? `<path d="M1180 ${y - 4}h34" stroke="#9a7b52" stroke-width="7"/><path d="M1180 ${y - 4}h34" stroke="#f7f2e4" stroke-width="3"/>`
      : kind === 'paved' ? `<path d="M1180 ${y - 4}h34" stroke="#a58a63" stroke-width="5"/><path d="M1180 ${y - 4}h34" stroke="#f7f2e4" stroke-width="2"/>`
      : kind === 'dirt' ? `<path d="M1180 ${y - 4}h34" stroke="#8d7454" stroke-width="3.5"/><path d="M1180 ${y - 4}h34" stroke="#e9dfc6" stroke-width="1.4"/>`
      : kind === 'trail' ? `<path d="M1180 ${y - 4}h34" stroke="#8b6f4e" stroke-width="1.6" stroke-dasharray="1 6"/>`
      : `<path d="M1180 ${y - 4}h34" stroke="#8db4c9" stroke-width="4"/>`;
    return `<g>${sample}${label(1222, y, text, 'legend', 'start')}</g>`;
  }).join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img" aria-labelledby="t${mapIndex} d${mapIndex}" data-map-id="${map.id}">
<title id="t${mapIndex}">${esc(map.title)}</title>
<desc id="d${mapIndex}">${esc(map.subtitle)}. Fictional Keeper cartography for the Kepler hunt: plausible terrain, named places from the gazetteer, and no claim about real distances or travel times.</desc>
<defs>
  <pattern id="tree" width="30" height="26" patternUnits="userSpaceOnUse" patternTransform="rotate(9)">
    <path d="M15 21V8M9.5 13L15 4.5L20.5 13M10 17L15 10L20 17" stroke="#6f8562" stroke-width="1" fill="none" opacity=".42"/>
  </pattern>
</defs>
<style>
  .paper{fill:#f7f2e4}
  .contour{fill:none;stroke:#c2a982;stroke-width:.8;opacity:.85}
  .contour.index{stroke:#a8875c;stroke-width:1.5}
  .stream{fill:none;stroke:#8db4c9;stroke-width:2;stroke-linecap:round;opacity:.9}
  .river{fill:none;stroke:#8db4c9;stroke-width:12;stroke-linecap:round;opacity:.95}
  .pond{fill:#a7c8d8;stroke:#7fa5ba;stroke-width:1}
  .forest{fill:#7f9a6d;opacity:.13}
  .forest-trees{fill:url(#tree)}
  .roof{fill:#c9a1a1;stroke:#8a5a45;stroke-width:1.1}
  .spot circle{fill:#6b5b45}
  .spot text{font:italic 10px Georgia, serif;fill:#6b5b45}
  .radius{fill:none;stroke:#8a5c9c;stroke-width:2;stroke-dasharray:9 7;opacity:.75}
  .radiuslbl{font:italic 13px ${UI};fill:#7b4b8a}
  .lbl{font:13px ${UI};fill:#4b4034;paint-order:stroke;stroke:#f7f2e4;stroke-width:3.5;stroke-linejoin:round}
  .lbl.town{font:700 17px ${UI};fill:#33402f}
  .lbl.water{font:italic 13px ${FONT};fill:#4a6b7e}
  .lbl.feature{font:italic 14px ${FONT};fill:#5b5340}
  .lbl.index{font:9px ${UI};fill:#9c8259}
  .legend{font:11.5px ${UI};fill:#5d5344}
  .title{font:700 26px ${FONT};fill:#2f3b2b}
  .subtitle{font:12.5px ${UI};fill:#6b6252}
  .note{font:10.5px ${UI};fill:#857a66}
  .pin{fill:#3f5c43;stroke:#f7f2e4;stroke-width:2}
  .pinlbl{font:700 11px ${UI};fill:#f7f2e4;text-anchor:middle}
  .marker{cursor:pointer}
  .marker.secret .pin{fill:#7b4b8a}
  .marker.later .pin{fill:#a9702f}
  .marker:hover .pin,.marker:focus .pin{fill:#c08a3e;stroke:#5c3b22}
  .marker:focus{outline:none}
  .cartouche{fill:#fbf7ec;stroke:#b39a72;stroke-width:1}
  .north{fill:none;stroke:#4b4034;stroke-width:1.6}
  .scale{stroke:#4b4034;stroke-width:1.6}
  .scale-t{font:10px ${UI};fill:#6b6252}
</style>
<rect width="${W}" height="${H}" class="paper"/>
${forestSvg}
${contourSvg}
${drainSvg}
${waterSvg}
${roadSvg}
${cave}
${gateRing}
${buildingSvg}
<section data-layer="labels">${labelsSvg}${spotsSvg}</section>
${markersSvg}
<g class="cartouche" transform="translate(24 22)"><rect width="470" height="86" rx="8" class="cartouche"/>
${label(44, 52, map.title, 'title', 'start')}
${label(44, 74, map.subtitle, 'subtitle', 'start')}
${label(44, 94, 'Fictional Keeper cartography · evidence-labelled · not to scale', 'note', 'start')}</g>
<g transform="translate(24 812)">
  <rect width="336" height="164" rx="8" class="cartouche"/>
  ${label(42, 838, 'LEGEND', 'subtitle', 'start')}
  ${legendItems}
  ${label(42, 992 - 0, 'Places are numbered and clickable. Purple ring = Keeper-only.', 'note', 'start')}
  ${label(42, 962, 'Amber pin = later-campaign site.', 'note', 'start')}
</g>
<g transform="translate(1330 60)"><path d="M0 34 L0 -4 L-8 8 M0 -4 L8 8" class="north"/><path d="M0 34 L0 44" class="north"/></g>
${label(1330, 60, 'N', 'note')}
<g transform="translate(1060 966)">
  <line x1="0" y1="0" x2="120" y2="0" class="scale"/><line x1="0" y1="-4" x2="0" y2="4" class="scale"/><line x1="120" y1="-4" x2="120" y2="4" class="scale"/>
  ${label(60, -8, 'schematic span — not a measured distance', 'scale-t')}
</g>
</svg>`;
}

const riverRegion = [[20, 900], [180, 878], [340, 872], [520, 862], [720, 842], [900, 812], [1080, 776], [1240, 742], [1390, 716]];
const riverTown = [[10, 862], [200, 856], [420, 866], [640, 872], [880, 878], [1120, 884], [1390, 880]];

const MAPS = {
  // River valley floor, one working ridge and the national forest behind it.
  region: {
    seed: 17,
    interval: 20,
    forest: [
      [[540, 300], [740, 210], [980, 190], [1230, 240], [1330, 420], [1250, 610], [1050, 670], [840, 610], [690, 520], [580, 420]],
      [[110, 620], [300, 540], [440, 630], [410, 790], [220, 830], [100, 760]],
    ],
    field: {
      base: 700,
      seed: 5,
      noiseAmp: 3.2,
      tilt: [-24, 34],
      relief: [
        { type: 'hill', x: 1040, y: 236, amp: 210, width: 210 },
        { type: 'hill', x: 640, y: 330, amp: 90, width: 190 },
        { type: 'hill', x: 210, y: 470, amp: 70, width: 150 },
        { type: 'hill', x: 1290, y: 560, amp: 60, width: 130 },
        { type: 'valley', pts: [[520, 470], [545, 570], [560, 680], [540, 780], [520, 870]], amp: 120, width: 96 },
        { type: 'valley', pts: [[815, 400], [800, 500], [780, 610], [755, 700], [735, 846]], amp: 130, width: 104 },
        { type: 'valley', pts: [[985, 360], [960, 470], [935, 570], [905, 660], [880, 812]], amp: 140, width: 108 },
        { type: 'valley', pts: [[1190, 350], [1165, 450], [1125, 560], [1085, 680], [1045, 760]], amp: 130, width: 100 },
        { type: 'valley', pts: [[345, 430], [365, 520], [385, 620], [405, 720], [415, 862]], amp: 110, width: 92 },
        { type: 'valley', pts: [[190, 560], [215, 660], [245, 760], [262, 878]], amp: 90, width: 86 },
        { type: 'valley', pts: [[1255, 480], [1270, 600], [1258, 700], [1245, 792]], amp: 80, width: 78 },
      ],
    },
    river: riverRegion,
    spots: [{ x: 1040, y: 236 }, { x: 640, y: 330 }, { x: 210, y: 470 }, { x: 1290, y: 560 }],
    streams: [
      [[520, 470], [545, 570], [560, 680], [540, 780], [520, 870]],
      [[815, 400], [800, 500], [780, 610], [755, 700], [735, 846]],
      [[985, 360], [960, 470], [935, 570], [905, 660], [880, 812]],
      [[1190, 350], [1165, 450], [1125, 560], [1085, 680], [1045, 760]],
      [[345, 430], [365, 520], [385, 620], [405, 720], [415, 862]],
      [[190, 560], [215, 660], [245, 760], [262, 878]],
      [[1255, 480], [1270, 600], [1258, 700], [1245, 792]],
      [[700, 340], [720, 430], [738, 520], [742, 560]],
      [[900, 300], [915, 370], [930, 430], [940, 480]],
      [[280, 700], [320, 760], [360, 800]],
    ],
    roads: [
      { kind: 'highway', pts: [[30, 812], [230, 806], [430, 800], [640, 792], [860, 760], [1040, 730], [1210, 700], [1380, 660]] },
      { kind: 'paved', pts: [[700, 792], [760, 720], [820, 660], [880, 590], [930, 530], [900, 470], [820, 452], [748, 486], [720, 540]] },
      { kind: 'dirt', pts: [[868, 560], [936, 500], [986, 404], [986, 336]] },
      { kind: 'dirt', pts: [[706, 742], [712, 690], [742, 640], [742, 596]] },
      { kind: 'paved', pts: [[1120, 700], [1180, 742], [1260, 752], [1330, 740]] },
    ],
    buildings: [
      { x: 520, y: 742, w: 44, h: 22 }, { x: 486, y: 706, w: 30, h: 16 }, { x: 552, y: 708, w: 34, h: 16 },
      { x: 380, y: 760, w: 26, h: 14 }, { x: 432, y: 764, w: 24, h: 14 },
      { x: 742, y: 596, w: 26, h: 14 }, { x: 776, y: 610, w: 24, h: 12 },
      { x: 986, y: 336, w: 60, h: 30, kind: 'dome', r: 20 }, { x: 948, y: 340, w: 22, h: 40 }, { x: 1022, y: 340, w: 22, h: 40 },
      { x: 668, y: 652, w: 34, h: 18 }, { x: 1032, y: 262, w: 48, h: 20 }, { x: 1120, y: 300, w: 30, h: 16 },
      { x: 900, y: 430, w: 34, h: 18 }, { x: 1180, y: 742, w: 40, h: 20 },
    ],
    labels: [
      { x: 700, y: 560, text: 'MONONGAHELA NATIONAL FOREST', cls: 'lbl feature', rot: -6 },
      { x: 300, y: 866, text: 'Greenbrier River', cls: 'lbl water', rot: -2 },
      { x: 1180, y: 486, text: 'deep pines', cls: 'lbl feature', rot: -12 },
      { x: 1042, y: 200, text: 'MOUNT KEPLER', cls: 'lbl town' },
      { x: 900, y: 600, text: 'forest service land', cls: 'lbl feature', rot: 8 },
      { x: 560, y: 800, text: 'RIVERSIDE', cls: 'lbl town' },
      { x: 830, y: 470, text: 'TOPSIDE', cls: 'lbl town' },
    ],
  },
  // One main street in the valley, a switchback to the resort bench above.
  town: {
    seed: 23,
    interval: 8,
    forest: [
      [[1060, 300], [1260, 250], [1360, 380], [1330, 520], [1180, 540], [1080, 450]],
      [[1180, 600], [1390, 590], [1390, 760], [1240, 720]],
      [[180, 240], [420, 260], [640, 340], [660, 420], [500, 460], [300, 420]],
    ],
    field: {
      base: 652,
      seed: 9,
      noiseAmp: 1.1,
      tilt: [10, 30],
      relief: [
        { type: 'hill', x: 960, y: 396, amp: 70, width: 150 },
        { type: 'hill', x: 400, y: 300, amp: 60, width: 150 },
        { type: 'hill', x: 1200, y: 420, amp: 60, width: 140 },
        { type: 'valley', pts: [[420, 520], [440, 600], [430, 660], [420, 706]], amp: 46, width: 54 },
        { type: 'valley', pts: [[905, 470], [922, 560], [900, 620], [880, 682]], amp: 50, width: 56 },
        { type: 'valley', pts: [[1122, 480], [1140, 560], [1140, 640], [1118, 700]], amp: 44, width: 52 },
        { type: 'valley', pts: [[640, 340], [660, 420], [700, 500], [700, 600], [690, 696]], amp: 60, width: 62 },
        { type: 'valley', pts: [[1005, 340], [1022, 420], [1000, 500], [982, 560], [960, 640], [944, 704]], amp: 54, width: 58 },
        { type: 'valley', pts: [[240, 640], [300, 690], [360, 760], [400, 860]], amp: 40, width: 48 },
        { type: 'valley', pts: [[1300, 700], [1300, 800], [1280, 884]], amp: 34, width: 44 },
        { type: 'valley', pts: [[770, 330], [780, 400], [800, 470], [820, 540]], amp: 36, width: 46 },
      ],
    },
    river: riverTown,
    spots: [{ x: 960, y: 396 }, { x: 1200, y: 420 }, { x: 400, y: 300 }],
    streams: [
      [[420, 520], [440, 600], [430, 660], [420, 700]],
      [[905, 470], [922, 560], [900, 620], [880, 676]],
      [[1122, 480], [1140, 560], [1140, 640], [1118, 700]],
      [[640, 340], [660, 420], [700, 500], [700, 600], [690, 694]],
      [[1005, 340], [1022, 420], [1000, 500], [982, 560], [960, 640], [944, 704]],
      [[240, 640], [300, 690], [360, 760], [400, 850]],
      [[1300, 700], [1300, 800], [1280, 880]],
      [[770, 330], [780, 400], [800, 470], [820, 540]],
      [[1180, 380], [1200, 460], [1210, 540], [1220, 620]],
    ],
    roads: [
      { kind: 'highway', pts: [[20, 706], [220, 700], [420, 694], [620, 700], [820, 706], [1020, 704], [1200, 696], [1390, 688]] },
      { kind: 'paved', pts: [[700, 708], [716, 770], [770, 822], [900, 828], [1010, 810], [1080, 760]] },
      { kind: 'paved', pts: [[660, 700], [742, 668], [860, 632], [980, 586], [1060, 520], [1040, 470], [960, 430], [880, 420], [800, 410], [760, 436]] },
      { kind: 'paved', pts: [[420, 694], [430, 620], [400, 560], [330, 540], [280, 560]] },
      { kind: 'dirt', pts: [[800, 410], [720, 370], [640, 344], [560, 330], [500, 300]] },
      { kind: 'trail', pts: [[900, 420], [950, 380], [1000, 352], [1040, 330]] },
      { kind: 'paved', pts: [[560, 830], [600, 828], [650, 836], [700, 840]] },
    ],
    buildings: [
      { x: 214, y: 690, w: 40, h: 22 }, { x: 470, y: 690, w: 34, h: 18 }, { x: 540, y: 716, w: 30, h: 16 },
      { x: 610, y: 690, w: 30, h: 16 }, { x: 800, y: 672, w: 36, h: 20 }, { x: 880, y: 716, w: 34, h: 18 },
      { x: 918, y: 690, w: 26, h: 14 }, { x: 930, y: 676, w: 44, h: 24 }, { x: 1006, y: 676, w: 30, h: 18 },
      { x: 1058, y: 700, w: 36, h: 20 }, { x: 300, y: 560, w: 64, h: 30 }, { x: 372, y: 556, w: 26, h: 18 },
      { x: 700, y: 770, w: 20, h: 12 }, { x: 560, y: 690, w: 18, h: 14 }, { x: 900, y: 402, w: 46, h: 22 },
      { x: 984, y: 330, w: 34, h: 18 }, { x: 800, y: 336, w: 24, h: 20 }, { x: 772, y: 316, w: 20, h: 16 },
      { x: 830, y: 322, w: 20, h: 16 }, { x: 940, y: 356, w: 22, h: 16 },
    ],
    labels: [
      { x: 210, y: 728, text: 'Cryptonomica', cls: 'lbl' },
      { x: 700, y: 660, text: 'MAIN STREET (OLD HIGHWAY)', cls: 'lbl town', rot: 0 },
      { x: 300, y: 890, text: 'Greenbrier River', cls: 'lbl water' },
      { x: 900, y: 452, text: 'TOPSIDE', cls: 'lbl town' },
      { x: 1030, y: 250, text: 'MOUNT KEPLER', cls: 'lbl feature', rot: -18 },
      { x: 560, y: 962, text: 'To forest trails and Amnesty Lodge ↗', cls: 'lbl feature', anchor: 'start' },
      { x: 1180, y: 640, text: 'residential', cls: 'lbl feature', rot: 6 },
    ],
  },
  // Campground and trailhead in the valley, Lodge on the bench, gate in the pines.
  hunt: {
    seed: 31,
    interval: 8,
    forest: [
      [[60, 120], [400, 96], [700, 140], [900, 200], [1000, 340], [960, 520], [820, 620], [600, 600], [380, 520], [200, 380], [100, 220]],
      [[900, 640], [1140, 620], [1300, 700], [1320, 880], [1080, 920], [920, 840], [880, 740]],
      [[300, 640], [520, 620], [700, 660], [660, 780], [420, 800], [300, 720]],
    ],
    field: {
      base: 690,
      seed: 13,
      noiseAmp: 1.2,
      tilt: [-16, 26],
      relief: [
        { type: 'hill', x: 1010, y: 240, amp: 80, width: 150 },
        { type: 'hill', x: 300, y: 300, amp: 60, width: 160 },
        { type: 'hill', x: 1200, y: 700, amp: 60, width: 160 },
        { type: 'valley', pts: [[980, 520], [900, 556], [806, 592], [720, 640], [640, 692], [560, 760], [500, 830], [452, 906], [420, 962]], amp: 120, width: 92 },
        { type: 'valley', pts: [[860, 360], [840, 420], [818, 470], [798, 520], [778, 560]], amp: 70, width: 62 },
        { type: 'valley', pts: [[700, 380], [700, 450], [720, 520], [740, 580], [742, 606]], amp: 62, width: 58 },
        { type: 'valley', pts: [[600, 300], [600, 380], [620, 450], [640, 520], [660, 600], [680, 670], [660, 724]], amp: 66, width: 60 },
        { type: 'valley', pts: [[1120, 620], [1060, 660], [1000, 700], [920, 740], [862, 786]], amp: 56, width: 54 },
        { type: 'valley', pts: [[520, 600], [500, 680], [480, 740], [470, 800]], amp: 52, width: 52 },
        { type: 'valley', pts: [[1040, 540], [1000, 580], [960, 600]], amp: 40, width: 44 },
        { type: 'valley', pts: [[300, 820], [340, 860], [380, 900]], amp: 40, width: 44 },
      ],
    },
    river: [[980, 520], [900, 556], [806, 592], [720, 640], [640, 692], [560, 760], [500, 830], [452, 906], [420, 962]],
    spots: [{ x: 1010, y: 240 }, { x: 300, y: 300 }, { x: 1200, y: 700 }],
    streams: [
      [[860, 360], [840, 420], [818, 470], [798, 520], [778, 560]],
      [[700, 380], [700, 450], [720, 520], [740, 580], [742, 606]],
      [[600, 300], [600, 380], [620, 450], [640, 520], [660, 600], [680, 670], [660, 724]],
      [[1120, 620], [1060, 660], [1000, 700], [920, 740], [862, 786]],
      [[520, 600], [500, 680], [480, 740], [470, 800]],
      [[1040, 540], [1000, 580], [960, 600]],
      [[300, 820], [340, 860], [380, 900]],
      [[820, 300], [820, 380], [800, 440], [790, 500]],
      [[460, 380], [470, 460], [480, 540]],
    ],
    roads: [
      { kind: 'dirt', pts: [[760, 960], [720, 880], [700, 812], [690, 770], [660, 724], [640, 700]] },
      { kind: 'dirt', pts: [[700, 796], [790, 748], [830, 700], [848, 664], [862, 786]] },
      { kind: 'dirt', pts: [[862, 786], [880, 720], [900, 640], [920, 560], [960, 480], [1000, 420]] },
      { kind: 'trail', pts: [[640, 700], [680, 660], [720, 640], [742, 606], [760, 540], [800, 470], [860, 400], [930, 340], [980, 300]] },
      { kind: 'trail', pts: [[660, 724], [700, 640], [720, 596], [760, 540], [760, 470], [700, 400], [620, 350], [520, 320], [470, 340], [420, 300]] },
      { kind: 'trail', pts: [[742, 606], [800, 596], [860, 560], [900, 520], [960, 500], [1000, 470], [1080, 470], [1130, 470]] },
      { kind: 'trail', pts: [[470, 340], [470, 380], [480, 420], [500, 470], [560, 470]] },
    ],
    buildings: [
      { x: 640, y: 700, w: 26, h: 14 }, { x: 616, y: 728, w: 44, h: 20 }, { x: 676, y: 736, w: 30, h: 14 },
      { x: 400, y: 300, w: 30, h: 18, kind: 'dome', r: 20 }, { x: 372, y: 320, w: 16, h: 34 }, { x: 428, y: 320, w: 16, h: 34 },
      { x: 862, y: 786, w: 36, h: 20 }, { x: 980, y: 300, w: 10, h: 10 }, { x: 966, y: 288, w: 8, h: 8 }, { x: 996, y: 286, w: 8, h: 8 },
      { x: 500, y: 470, w: 20, h: 12 },
    ],
    labels: [
      { x: 400, y: 268, text: 'AMNESTY LODGE', cls: 'lbl town' },
      { x: 344, y: 210, text: 'hot springs', cls: 'lbl feature' },
      { x: 640, y: 790, text: 'LOT 5 · PARK AND CAMP RV', cls: 'lbl town' },
      { x: 980, y: 262, text: 'GATE CLEARING', cls: 'lbl town' },
      { x: 1130, y: 510, text: 'Crooked Bend Cave', cls: 'lbl' },
      { x: 862, y: 826, text: 'Ranger station', cls: 'lbl' },
      { x: 560, y: 452, text: 'ridge lookout', cls: 'lbl feature' },
      { x: 300, y: 660, text: 'MONONGAHELA FOREST', cls: 'lbl feature', rot: -14 },
      { x: 760, y: 590, text: 'creek crossing', cls: 'lbl water' },
    ],
    ring: { x: 980, y: 300, r: 168, label: '≈1 mile · Abominations stay near the gate for the first week' },
    cave: { x: 1130, y: 470 },
  },
};

// ---------------------------------------------------------------- run
const data = JSON.parse(readFileSync(dataUrl, 'utf8'));
if (data.maps.length !== 3) throw new Error('Expected exactly three Kepler maps.');
const ids = new Set();
for (const map of data.maps) {
  for (const place of map.places) {
    if (ids.has(place.id)) throw new Error('Duplicate place id: ' + place.id);
    ids.add(place.id);
    if (place.x < 0 || place.x > W || place.y < 0 || place.y > H) throw new Error('Marker off-canvas: ' + place.id);
    for (const field of ['name', 'type', 'summary', 'detail', 'evidence', 'tags']) {
      if (!place[field] || (Array.isArray(place[field]) && !place[field].length)) throw new Error(`${place.id} missing ${field}`);
    }
  }
}

const outputs = data.maps.map((map, i) => ({ name: map.file.replace('maps/', ''), svg: buildMap(map, i) }));
const jsonOut = JSON.stringify(data, null, 2) + '\n';

let stale = 0;
for (const dir of outDirs) {
  mkdirSync(dir, { recursive: true });
  for (const out of outputs) {
    const file = new URL(out.name, dir);
    let before = null;
    try { before = readFileSync(file, 'utf8'); } catch { /* new file */ }
    if (before !== out.svg) {
      stale += 1;
      if (!checkOnly) writeFileSync(file, out.svg);
    }
  }
  const jsonFile = new URL('kepler-maps.json', dir);
  let beforeJson = null;
  try { beforeJson = readFileSync(jsonFile, 'utf8'); } catch { /* new file */ }
  if (beforeJson !== jsonOut) {
    stale += 1;
    if (!checkOnly) writeFileSync(jsonFile, jsonOut);
  }
}

if (checkOnly && stale) {
  console.error(`Stale Kepler map output (${stale} file(s)): run node tools/build-kepler-maps.mjs`);
  process.exit(1);
}
console.log(`Built ${outputs.length} Kepler maps: ${outputs.map(o => o.name).join(', ')}`);
