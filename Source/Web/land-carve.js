// SPDX-License-Identifier: MIT
// Rain-carved land. Raindrops roll downhill, pick up soil where they run fast and leave it where they slow.
// Written for Jago from the published droplet method. The same seed always gives the same land.
(function (root) {
  'use strict';
  const random = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  // Ground to start from: ridged, warped noise that repeats at its edges when `wrap` is on.
  function ground(size, seed, { ridges = 0.6, scale = 4, wrap = true } = {}) {
    const r = random(seed), P = 256, perm = new Uint8Array(P * 2), gx = new Float32Array(P), gy = new Float32Array(P);
    const order = Array.from({ length: P }, (_, i) => i); for (let i = P - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
    for (let i = 0; i < P; i++) { perm[i] = perm[i + P] = order[i]; const a = r() * Math.PI * 2; gx[i] = Math.cos(a); gy[i] = Math.sin(a); }
    const at = (x, y, n) => perm[perm[((x % n) + n) % n] + (((y % n) + n) % n)];
    const noise = (x, y, n) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * u * (u * (u * 6 - 15) + 10), b = v * v * v * (v * (v * 6 - 15) + 10), g = (X, Y) => { const k = at(i + X, j + Y, n); return gx[k] * (u - X) + gy[k] * (v - Y); }; return (g(0, 0) * (1 - a) + g(1, 0) * a) * (1 - b) + (g(0, 1) * (1 - a) + g(1, 1) * a) * b; };
    const out = new Float32Array(size * size); let lo = 1e9, hi = -1e9;
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const u = x / size, v = y / size, wx = noise(u * 3 + 0.3, v * 3, wrap ? 3 : P) * 0.09, wy = noise(u * 3, v * 3 + 0.7, wrap ? 3 : P) * 0.09;
      let h = 0, w = 1, f = scale, carry = 1;
      for (let o = 0; o < 6; o++) { const n = noise((u + wx) * f, (v + wy) * f, wrap ? f : P), ridge = 1 - Math.abs(n) * 2.6, k = (n + 0.12) * (1 - ridges) * 1.6 + ridge * ridge * carry * ridges; h += k * w; carry = Math.max(0.15, Math.min(1, ridge * 1.2)); w *= 0.48; f *= 2; }
      out[y * size + x] = h; lo = Math.min(lo, h); hi = Math.max(hi, h);
    }
    for (let i = 0; i < out.length; i++) out[i] = (out[i] - lo) / Math.max(1e-6, hi - lo);
    return out;
  }
  // Rain falls on `height` in place. Returns how much water ran over each point, for rivers.
  function rain(height, width, tall, { drops = 60000, seed = 1, wrap = false, strength = 1, keep = null, rivers = null } = {}) {
    const r = random(seed), flow = rivers || new Float32Array(height.length), brush = [];
    for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) { const w = Math.max(0, 2.6 - Math.hypot(x, y)); if (w) brush.push([x, y, w]); }
    const total = brush.reduce((n, b) => n + b[2], 0); for (const b of brush) b[2] /= total;
    const X = wrap ? (v) => ((v % width) + width) % width : (v) => Math.max(0, Math.min(width - 1, v)), Y = wrap ? (v) => ((v % tall) + tall) % tall : (v) => Math.max(0, Math.min(tall - 1, v));
    for (let d = 0; d < drops; d++) {
      let x = r() * width, y = r() * tall, dx = 0, dy = 0, speed = 1, water = 1, soil = 0;
      for (let life = 0; life < 42; life++) {
        const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, x0 = X(i), x1 = X(i + 1), y0 = Y(j) * width, y1 = Y(j + 1) * width, a = height[y0 + x0], b = height[y0 + x1], c = height[y1 + x0], e = height[y1 + x1];
        const sx = (b - a) * (1 - v) + (e - c) * v, sy = (c - a) * (1 - u) + (e - b) * u, here = (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + e * u) * v;
        dx = dx * 0.08 - sx * 0.92; dy = dy * 0.08 - sy * 0.92; const len = Math.hypot(dx, dy); if (len < 1e-9) break; dx /= len; dy /= len;
        const nx = x + dx, ny = y + dy; if (!wrap && (nx < 1 || ny < 1 || nx >= width - 2 || ny >= tall - 2)) break;
        const I = Math.floor(nx), J = Math.floor(ny), U = nx - I, V = ny - J, X0 = X(I), X1 = X(I + 1), Y0 = Y(J) * width, Y1 = Y(J + 1) * width, next = (height[Y0 + X0] * (1 - U) + height[Y0 + X1] * U) * (1 - V) + (height[Y1 + X0] * (1 - U) + height[Y1 + X1] * U) * V, drop = next - here;
        const room = Math.max(-drop, 0.0016) * speed * water * 5;
        flow[y0 + x0] += water;
        if (soil > room || drop > 0) {
          const put = drop > 0 ? Math.min(drop, soil) : (soil - room) * 0.3; soil -= put;
          height[y0 + x0] += put * (1 - u) * (1 - v); height[y0 + x1] += put * u * (1 - v); height[y1 + x0] += put * (1 - u) * v; height[y1 + x1] += put * u * v;
        } else {
          const take = Math.min((room - soil) * 0.3 * strength, -drop); 
          for (const [bx, by, w] of brush) { const k = Y(j + by) * width + X(i + bx), hold = keep ? keep[k] : 0, bite = Math.min(height[k], take * w * (1 - hold)); height[k] -= bite; soil += bite; }
        }
        speed = Math.sqrt(Math.max(0, speed * speed - drop * 4)); water *= 0.985; x = nx; y = ny; if (wrap) { x = ((x % width) + width) % width; y = ((y % tall) + tall) % tall; }
      }
    }
    return flow;
  }
  const api = { ground, rain, random };
  if (typeof module !== 'undefined') module.exports = api; else root.JagoLand = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
