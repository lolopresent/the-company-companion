// THE COMPANY Companion — 미니게임 5종 (도트 그림은 전부 코드로 찍는다)
// 결과는 'good'(성공) / 'close'(아슬아슬) / 'bad'(실패) 로 돌려준다. 실리태번에 의존하지 않는다.
(() => {
  const rnd = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const el = (html) => { const d = document.createElement('div'); d.innerHTML = html.trim(); return d.firstElementChild; };
  const calm = () => !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  // ───────── 도트 도구 (288×192로 그리고 3배로 또렷하게 키운다) ─────────
  const W = 288, H = 192, UP = 2, INK = '#140c12', TAU = Math.PI * 2;
  const FUR = ['#2a1f45', '#43326b', '#6650a0', '#8d74cf', '#b7a2f0'], BELLY = ['#8a76b6', '#b9a6dc', '#ddd0f5', '#f6f0ff'], PAW = ['#c65f86', '#f08fb0', '#ffc0d3'];
  const SUIT = ['#7d2a0b', '#bb480f', '#ee6f1a', '#ff9640', '#ffc68a'], STEEL = ['#2c3633', '#4a5651', '#74827c', '#a2b0aa', '#dbe5e0'], WOOD = ['#38190a', '#5a2e14', '#854820', '#b06a33', '#d99a58'];
  const GLASS = ['#0c211d', '#143a31', '#22614f'], SKIN = ['#d98a62', '#f7bd93', '#ffdcbf'], BRASS = ['#8a5a10', '#d99a22', '#ffd04f', '#fff0a8'], BOOT = ['#24130b', '#432616', '#6a4026'], MINT = ['#1d5a52', '#2f8a7b', '#58bda6', '#93e4cb', '#d2fbe9'];
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => v / 16 - 0.47);
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d', { willReadFrequently: w <= 400 }); return c; };
  const R = Math.round;
  let BB = null; const seen = (x, y, w, h) => { if (!BB) return; if (x < BB[0]) BB[0] = x; if (y < BB[1]) BB[1] = y; if (x + w > BB[2]) BB[2] = x + w; if (y + h > BB[3]) BB[3] = y + h; };
  const box = (g, c, x, y, w, h) => { seen(x, y, w, h); g.fillStyle = c; g.fillRect(R(x), R(y), Math.max(1, R(w)), Math.max(1, R(h))); };
  function oval(g, c, cx, cy, rx, ry) { seen(cx - rx, cy - ry, rx * 2, ry * 2); g.fillStyle = c; rx = Math.max(0.6, rx); ry = Math.max(0.6, ry); for (let y = -Math.ceil(ry); y < ry; y++) { const q = 1 - ((y + 0.5) / ry) ** 2; if (q <= 0) continue; const w = R(rx * Math.sqrt(q)); if (w > 0) g.fillRect(R(cx) - w, R(cy) + y, w * 2, 1); } }
  function line(g, c, x0, y0, x1, y1, t = 1) { seen(Math.min(x0, x1) - t, Math.min(y0, y1) - t, Math.abs(x1 - x0) + t * 2, Math.abs(y1 - y0) + t * 2); const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)))); g.fillStyle = c; for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n, y = y0 + (y1 - y0) * i / n; if (t > 3) oval(g, c, x, y, t / 2, t / 2); else g.fillRect(R(x - t / 2), R(y - t / 2), t, t); } }
  function ring(g, c, cx, cy, r, a0, a1, t = 1) { seen(cx - r, cy - r, r * 2 + t, r * 2 + t); g.fillStyle = c; const n = Math.ceil(r * 4); for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; g.fillRect(R(cx + Math.cos(a) * r), R(cy + Math.sin(a) * r), t, t); } }
  // 빛을 받는 공: 왼쪽 위에서 오는 빛을 디더링으로 찍는다
  const balls = new Map();
  function ball(g, pal, cx, cy, rx, ry, soft = 0.55) {
    rx = Math.max(1, R(rx)); ry = Math.max(1, R(ry)); seen(cx - rx, cy - ry, rx * 2, ry * 2); const key = pal.join() + rx + '|' + ry + '|' + soft; let c = balls.get(key);
    if (!c) { c = mk(rx * 2, ry * 2); const q = c.getContext('2d'); for (let y = 0; y < ry * 2; y++) for (let x = 0; x < rx * 2; x++) { const nx = (x + 0.5 - rx) / rx, ny = (y + 0.5 - ry) / ry, d = nx * nx + ny * ny; if (d >= 1) continue; const l = clamp(0.4 - nx * 0.36 - ny * 0.46 + Math.sqrt(1 - d) * 0.3); const v = clamp(Math.floor(l * pal.length + BAYER[(y & 3) * 4 + (x & 3)] * soft), 0, pal.length - 1); q.fillStyle = pal[v]; q.fillRect(x, y, 1, 1); } if (balls.size > 500) balls.clear(); balls.set(key, c); }
    g.drawImage(c, R(cx) - rx, R(cy) - ry);
  }
  // 둥근 상자: 윗면 밝게, 아랫면 어둡게
  function slab(g, pal, x, y, w, h, r = 2) { x = R(x); y = R(y); w = R(w); h = R(h); seen(x, y, w, h); const m = pal.length >> 1; for (let i = 0; i < h; i++) { const e = Math.min(i, h - 1 - i), n = e < r ? r - e : 0; g.fillStyle = i < 2 ? pal[Math.min(pal.length - 1, m + 1)] : i > h - 3 ? pal[Math.max(0, m - 1)] : pal[m]; g.fillRect(x + n, y + i, w - n * 2, 1); } g.fillStyle = pal[Math.max(0, m - 1)]; g.fillRect(x + w - 2, y + r, 2, h - r * 2); }
  // 외곽선: 따로 그린 뒤 검은 그림자를 네 방향으로 깔고 얹는다
  const L1 = mk(W + 16, H + 16), L2 = mk(W + 16, H + 16);
  // fn이 그린 부분만 잘라 색칠본(L2)을 만들고 [x, y, w, h]를 돌려준다
  function cut(fn, col) { const a = L1.getContext('2d'), b = L2.getContext('2d'), keep = BB; BB = [1e9, 1e9, -1e9, -1e9]; a.setTransform(1, 0, 0, 1, 0, 0); a.save(); a.translate(8, 8); fn(a); a.restore(); const x = clamp(Math.floor(BB[0]) + 5, 0, L1.width), y = clamp(Math.floor(BB[1]) + 5, 0, L1.height), w = clamp(Math.ceil(BB[2]) + 12, 0, L1.width) - x, h = clamp(Math.ceil(BB[3]) + 12, 0, L1.height) - y; BB = keep; if (w <= 0 || h <= 0) return null; b.globalCompositeOperation = 'copy'; b.save(); b.beginPath(); b.rect(x, y, w, h); b.clip(); b.clearRect(x, y, w, h); b.globalCompositeOperation = 'source-over'; b.drawImage(L1, x, y, w, h, x, y, w, h); b.globalCompositeOperation = 'source-in'; b.fillStyle = col; b.fillRect(x, y, w, h); b.restore(); return [x, y, w, h]; }
  const stick = (g, c, r, dx, dy) => g.drawImage(c, r[0], r[1], r[2], r[3], r[0] - 8 + dx, r[1] - 8 + dy, r[2], r[3]);
  const paintOver = (r, tint) => { const a = L1.getContext('2d'); a.save(); a.beginPath(); a.rect(...r); a.clip(); a.globalCompositeOperation = 'source-atop'; a.fillStyle = tint; a.fillRect(...r); a.restore(); };
  function inked(g, fn, { ink = INK, tint = null } = {}) { const r = cut(fn, ink); if (!r) return; for (const [x, y] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) stick(g, L2, r, x, y); if (tint) paintOver(r, tint); stick(g, L1, r, 0, 0); L1.getContext('2d').clearRect(...r); }
  const shake = (g, n) => { if (n > 0 && !calm()) g.translate(R(rnd(-n, n)), R(rnd(-n, n))); };
  const seed = (n) => () => { n = (n * 16807) % 2147483647; return n / 2147483647; };
  const baked = new Map(); function bake(g, key, fn) { let c = baked.get(key); if (!c) { c = mk(W, H); fn(c.getContext('2d')); baked.set(key, c); } g.drawImage(c, 0, 0); }

  // ───────── 빛 ─────────
  // 빛 한 덩이를 점묘로 구워 둔다. mul(비추기)과 add(번지기) 둘 다 이걸 쓴다
  const rgb = (h) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const lamps = new Map();
  function orb(r, col, pow = 1.7) { r = R(r); const key = `o${r}|${col}|${pow}`; let c = lamps.get(key); if (c) return c; c = mk(r * 2, r * 2); const q = c.getContext('2d'), im = q.createImageData(r * 2, r * 2), [a, b, d] = rgb(col); for (let y = 0, i = 0; y < r * 2; y++) for (let x = 0; x < r * 2; x++, i += 4) { const v = Math.max(0, 1 - Math.hypot(x + 0.5 - r, y + 0.5 - r) / r) ** pow; im.data[i] = a; im.data[i + 1] = b; im.data[i + 2] = d; im.data[i + 3] = clamp(Math.floor(v * 16 + BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16) * 255; } q.putImageData(im, 0, 0); lamps.set(key, c); return c; }
  function beam(len, spread, col) { const key = `b${len}|${spread}|${col}`; let c = lamps.get(key); if (c) return c; const w = R(len * spread * 2) + 12; c = mk(w, len); const q = c.getContext('2d'), im = q.createImageData(w, len), [a, b, d] = rgb(col); for (let y = 0, i = 0; y < len; y++) for (let x = 0; x < w; x++, i += 4) { const hw = 5 + y * spread, e = Math.abs(x + 0.5 - w / 2) / hw, v = e >= 1 ? 0 : (1 - e ** 3) * (1 - (y / len) ** 1.6); im.data[i] = a; im.data[i + 1] = b; im.data[i + 2] = d; im.data[i + 3] = clamp(Math.floor(v * 16 + BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16) * 255; } q.putImageData(im, 0, 0); lamps.set(key, c); return c; }
  const LM = mk(W, H);
  function put(q, l) { q.globalAlpha = clamp(l.a ?? 1); if (l.len) { const s = beam(l.len, l.spread, l.c); q.save(); q.translate(R(l.x), R(l.y)); q.rotate(l.ang || 0); q.drawImage(s, -s.width / 2, 0); q.restore(); } else { const s = orb(l.r, l.c, l.pow), sx = l.sx || 1, sy = l.sy || 1; q.drawImage(s, R(l.x - l.r * sx), R(l.y - l.r * sy), l.r * 2 * sx, l.r * 2 * sy); } q.globalAlpha = 1; }
  function light(g, ambient, list) { const q = LM.getContext('2d'); q.imageSmoothingEnabled = false; q.globalCompositeOperation = 'source-over'; q.fillStyle = ambient; q.fillRect(0, 0, W, H); q.globalCompositeOperation = 'lighter'; for (const l of list) put(q, l); g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'multiply'; g.drawImage(LM, 0, 0); g.restore(); }
  function shine(g, list) { g.save(); g.globalCompositeOperation = 'lighter'; for (const l of list) put(g, l); g.restore(); }
  const motes = (g, t, x, y, w, h, n, c, up = 0.12) => { g.save(); g.globalCompositeOperation = 'lighter'; for (let i = 0; i < n; i++) { const p = (i * 0.618 + t * up * (0.5 + (i % 4) * 0.25)) % 1, px = x + ((i * 97.3) % w) + Math.sin(t * 0.8 + i * 2) * 6, py = y + h * (1 - p); g.globalAlpha = Math.sin(p * Math.PI) * (0.35 + 0.4 * Math.abs(Math.sin(t * 1.6 + i))); box(g, c, px, py, i % 5 ? 1 : 2, 1); } g.restore(); };
  function vignette(g, a = 1) { let c = baked.get('vig'); if (!c) { c = mk(W, H); const q = c.getContext('2d'), im = q.createImageData(W, H); for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i += 4) { const v = clamp((Math.hypot((x - W / 2) / (W / 2), (y - H / 2) / (H / 2)) - 0.72) * 1.35); im.data[i + 3] = clamp(Math.floor(v * 14 + BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 14) * 235; } q.putImageData(im, 0, 0); baked.set('vig', c); } g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = a; g.drawImage(c, 0, 0); g.restore(); }

  // ───────── 등장인물 ─────────
  // ───────── 뼈대 ─────────
  const VOID = '#040206', EDGE = '#08060b', mix = (a, b, p) => a + (b - a) * p, fps = (t, n = 18) => Math.floor(t * n) / n;
  function dark(g, fn, { rim = '#5a4a78', from = [-1, -1], tint = null, a = 1 } = {}) { const r = cut(fn, rim); if (!r) return; if (tint) paintOver(r, tint); g.globalAlpha = a; stick(g, L1, r, 0, 0); g.globalAlpha = 1; L1.getContext('2d').clearRect(...r); }
  const smoke = (g, x, y, k, t, n, w, h, a = 0.5) => { for (let i = 0; i < n; i++) { const p = (i * 0.618 + t * 0.28) % 1, s = i % 2 ? 1 : -1, r = R((7 + (i * 5) % 9) * k), o = orb(r, VOID, 1.1); g.globalAlpha = Math.sin(p * Math.PI) * a; g.drawImage(o, R(x + s * w * ((i * 37) % 10) / 10 * k + Math.sin(t * 1.6 + i) * 5 * k - r), R(y - p * h * k - r)); } g.globalAlpha = 1; };
  function glare(g, x, y, k, { c = '#ffffff', halo = '#ff3b3b', a = 1, slit = 1 } = {}) { if (slit > 0.08) shine(g, [{ x, y, r: Math.max(4, 11 * k), c: halo, a: 0.75 * a, pow: 1.5 }]); if (slit <= 0.08) return; g.globalAlpha = a; oval(g, c, x, y, 2.5 * k, 2.9 * k * slit); g.globalAlpha = 1; }
  function grin(g, x, y, k, o, c = '#ffe9e0') { const n = 9, w = 13 * k; shine(g, [{ x, y, r: 24 * k * (0.5 + o * 0.5), c: '#ff2a2a', a: 0.5 * o }]); for (let i = 0; i < n; i++) { const u = (i / (n - 1)) * 2 - 1, xx = x + u * w, sag = (1 - u * u) * 7 * k, h = (2 + o * 6 * (1 - u * u * 0.7)) * k, gap = o * 9 * k * (1 - u * u); for (let j = 0; j < h; j++) { const q = Math.max(1, (w / n) * 1.5 * (1 - j / h)); box(g, c, xx - q / 2, y - gap / 2 + sag * 0.5 + j, q, 1); box(g, c, xx - q / 2, y + gap / 2 + sag + h * 0.4 - j, q, 1); } } }
  // 굵기가 변하는 살덩이: 점들을 매끄럽게 잇고 굵기를 이어 준다. pts = [[x, y, 반지름], …]
  let SA = new Int16Array(1024), SB = new Int16Array(1024), S0 = 1e9, S1 = -1e9; SA.fill(1); SB.fill(0);
  function blob(g, cx, cy, r) {
    seen(cx - r, cy - r, r * 2, r * 2); const X = R(cx), Y = R(cy);
    for (let y = -Math.ceil(r); y < r; y++) { const q = 1 - ((y + 0.5) / r) ** 2; if (q <= 0) continue; const w = R(r * Math.sqrt(q)), i = Y + y + 400; if (w <= 0 || i < 0 || i > 1023) continue;
      const a = X - w, b = X + w; if (SA[i] > SB[i]) { SA[i] = a; SB[i] = b; } else if (a <= SB[i] && b >= SA[i]) { if (a < SA[i]) SA[i] = a; if (b > SB[i]) SB[i] = b; } else { g.fillRect(SA[i], i - 400, SB[i] - SA[i], 1); SA[i] = a; SB[i] = b; }
      if (i < S0) S0 = i; if (i > S1) S1 = i; }
  }
  function blobs(g) { for (let i = S0; i <= S1; i++) if (SA[i] <= SB[i]) { let n = 1; while (i + n <= S1 && SA[i + n] === SA[i] && SB[i + n] === SB[i]) { SA[i + n] = 1; SB[i + n] = 0; n++; } g.fillRect(SA[i], i - 400, SB[i] - SA[i], n); SA[i] = 1; SB[i] = 0; i += n - 1; } S0 = 1e9; S1 = -1e9; }
  function flesh(g, c, pts, ox = 0, oy = 0, grow = 0) {
    g.fillStyle = c;
    const n = pts.length; for (let i = 0; i < n - 1; i++) { const a = pts[Math.max(0, i - 1)], b = pts[i], d = pts[i + 1], e = pts[Math.min(n - 1, i + 2)], m = Math.max(1, Math.ceil(Math.hypot(d[0] - b[0], d[1] - b[1]) / Math.max(0.9, Math.min(b[2], d[2]) * 0.42))); for (let j = 0; j <= m; j++) { const u = j / m, u2 = u * u, u3 = u2 * u, f = (q) => 0.5 * (2 * b[q] + (d[q] - a[q]) * u + (2 * a[q] - 5 * b[q] + 4 * d[q] - e[q]) * u2 + (3 * b[q] - a[q] - 3 * d[q] + e[q]) * u3), r = mix(b[2], d[2], u) + grow; if (r < 1) box(g, c, f(0) + ox - 0.5, f(1) + oy - 0.5, 1, 1); else blob(g, f(0) + ox, f(1) + oy, r); } }
    blobs(g);
  }
  const meat = (g, pts) => { flesh(g, EDGE, pts, 0, 0, 0.9); flesh(g, VOID, pts); }; // 겹쳐도 구분되게 옅은 테를 두른다
  // 두 마디 관절: 시작과 끝을 주면 무릎·팔꿈치 자리를 찾는다. bend = 접히는 쪽(+1/-1)
  function joint(ax, ay, bx, by, l1, l2, bend) { const dx = bx - ax, dy = by - ay, d = clamp(Math.hypot(dx, dy), Math.abs(l1 - l2) + 0.5, l1 + l2 - 0.3), a = Math.atan2(dy, dx), c = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1)); return [ax + Math.cos(a + c * bend) * l1, ay + Math.sin(a + c * bend) * l1, ax + Math.cos(a) * d, ay + Math.sin(a) * d]; }
  // 그림자 손: 손바닥 + 마디 셋인 손가락 넷 + 엄지. curl 0 폄 ~ 1 움켜쥠
  function hand(q, x, y, ang, k, { curl = 0.25, spread = 0.24, side = 1, t = 0 } = {}) {
    const at = (a, d, o = 0) => [x + Math.cos(a) * d - Math.sin(ang) * o, y + Math.sin(a) * d + Math.cos(ang) * o], P = at(ang, 9 * k);
    const digit = (bx, by, a, len, w, c, ph) => { const pts = [[bx, by, w]]; let aa = a, px = bx, py = by; for (let i = 0; i < 3; i++) { aa += side * c * (0.35 + i * 0.4) + Math.sin(t * 3 + ph + i) * 0.05; const l = len * [0.44, 0.32, 0.3][i]; px += Math.cos(aa) * l; py += Math.sin(aa) * l; pts.push([px, py, w * [0.95, 0.72, 0.3][i]]); } meat(q, pts); };
    digit(...at(ang, 3 * k, -side * 3.6 * k), ang - side * 0.95, 13 * k, 1.7 * k, curl * 0.9 + 0.12, 9);
    meat(q, [[x, y, 2.9 * k], [...at(ang, 5 * k), 4.4 * k], [...P, 4.3 * k]]);
    for (let i = 0; i < 4; i++) { const o = (i - 1.5) * 2.5 * k * side; digit(...at(ang, 9.5 * k - Math.abs(i - 1.3) * 0.8 * k, o), ang + (i - 1.5) * spread * side, [17, 20, 19, 15][i] * k, 1.55 * k, curl, i * 1.4); }
  }
  // 촉수: 뿌리에서 끝으로 갈수록 늦게 따라 움직인다
  function tentacle(q, x, y, ang, len, w, t, { ph = 0, curl = 0, wave = 0.16, suck = 1 } = {}) { const n = 22, st = len / n, pts = []; let a = ang; for (let i = 0; i <= n; i++) { const u = i / n; pts.push([x, y, Math.max(0.6, w * (1 - u) ** 0.8), a]); a += curl * u * u * 0.42 + Math.sin(t * 2.6 + ph - i * 0.34) * wave * (0.25 + u); x += Math.cos(a) * st; y += Math.sin(a) * st; } meat(q, pts); for (let i = 2; i < n - 2; i += 2) { const [px, py, r, d] = pts[i]; if (r < 1.6) break; const sx = px - Math.sin(d) * r * 0.55 * suck, sy = py + Math.cos(d) * r * 0.55 * suck; oval(q, '#33243a', sx, sy, r * 0.42, r * 0.42); box(q, '#0d0810', sx, sy, 1, 1); } return pts[n]; }

  // 길쭉이. step = 걸음 위상(라디안, 이동 거리에 맞춰 준다), pace 0이면 서 있다
  function maw(g, x, y, k, o) { const w = 4.9 * k, h = (1.4 + 5.4 * o) * k; oval(g, '#2a0508', x, y, w, h); shine(g, [{ x, y, r: 13 * k, c: '#ff2a22', a: 0.55 * o }]); const n = 5; for (let i = 0; i < n; i++) { const u = (i / (n - 1)) * 1.64 - 0.82, e = Math.sqrt(1 - u * u) * h, th = Math.min(e * 0.8, (1.2 + 1.9 * o) * k), xx = x + u * w; for (let j = 0; j < th; j++) { const q = Math.max(1, 1.7 * k * (1 - j / th)); box(g, '#f3e6d8', xx - q / 2, y - e + j, q, 1); box(g, '#d9c8b8', xx - q / 2, y + e - 1 - j, q, 1); } } }
  function shade(g, x, y, k, t, { look = -1, open = 0, reach = 0, step = 0, pace = 0, rim, from, eyes = 1, a = 1, halo } = {}) {
    t = fps(t); const L = look || 1, dip = Math.abs(Math.sin(step)) * 3.5 * pace * k, br = Math.sin(t * 1.7), hipx = x, hipy = y - 53 * k + dip + br * 0.5 * k, chx = x + L * (5 + pace * 3) * k + br * 0.6 * k, chy = y - 86 * k + dip + br * 1.2 * k, jerk = !calm() && Math.sin(t * 5.3) * Math.sin(t * 1.9) > 0.84 ? L * 2.5 * k : 0, hx = chx + L * (12 + reach * 3) * k + jerk, hy = chy - (17 - reach * 3) * k + br * k, face = look === 0 ? 0 : 1;
    const leg = (q, d) => { const p = step + (d > 0 ? 0 : Math.PI), fx = pace ? x + Math.cos(p) * 17 * k * pace : x + d * 9 * k, fy = y - Math.max(0, -Math.sin(p) * L * L) * 8 * k * pace, [kx, ky, ex, ey] = joint(hipx + d * 3.5 * k, hipy, fx, fy - 2 * k, 28 * k, 28 * k, face ? -L : -d); meat(q, [[hipx + d * 3 * k, hipy - 2 * k, 5.2 * k], [mix(hipx, kx, 0.45) + d * k, mix(hipy, ky, 0.45), 4.1 * k], [kx, ky, 2.7 * k], [mix(kx, ex, 0.4) - L * 0.8 * k, mix(ky, ey, 0.4), 2.9 * k], [ex, ey, 1.8 * k]]); meat(q, [[ex - L * 2 * k, ey + k, 1.7 * k], [ex + (face ? L * 5 : d * 3) * k, ey + 1.4 * k, 1.5 * k], [ex + (face ? L * 11 : d * 6) * k, ey + 2 * k, 0.8 * k]]); };
    const arm = (q, d, r) => { const sx = chx + d * (face ? 7 : 12) * k, sy = chy + 3 * k, sw = pace ? -Math.cos(step + (d > 0 ? 0 : Math.PI)) * 9 * pace * k : Math.sin(t * 1.3 + d) * 1.5 * k, lx = sx + d * 4 * k + sw, ly = sy + 49 * k, rx = sx + L * 47 * k, ry = sy + (13 + Math.sin(t * 1.9) * 3) * k, tx = mix(lx, rx, r), ty = mix(ly, ry, r), [ex, ey, wx, wy] = joint(sx, sy, tx, ty, 27 * k, 26 * k, r > 0.3 ? L * (L > 0 ? 1 : 1) : (face ? L : d)); meat(q, [[chx + d * 3 * k, chy, 5 * k], [sx, sy, 4.7 * k], [mix(sx, ex, 0.5), mix(sy, ey, 0.5), 3.4 * k], [ex, ey, 2.4 * k], [mix(ex, wx, 0.35), mix(ey, wy, 0.35), 2.9 * k], [wx, wy, 1.8 * k]]); hand(q, wx, wy, r > 0.3 ? Math.atan2(wy - ey, wx - ex) * 0.6 + (L < 0 ? (wy - ey < 0 ? -1 : 1) * Math.PI * 0.4 : 0) : Math.PI / 2 + sw * 0.012, k * 0.82, { curl: r > 0.3 ? 0.12 + Math.sin(t * 2.2) * 0.12 : 0.24, spread: r > 0.3 ? 0.3 : 0.12, side: L > 0 ? 1 : -1, t }); };
    const near = L, far = -L;
    dark(g, (q) => {
      arm(q, far, 0); leg(q, far);
      meat(q, [[hipx, hipy, 6.4 * k], [mix(hipx, chx, 0.35) - L * 1.5 * k, mix(hipy, chy, 0.38), 5 * k], [chx - L * 1.5 * k, chy + 10 * k, 9.4 * k], [chx, chy, 9 * k], [chx + L * k, chy - 5 * k, 6 * k]]);
      for (let i = 0; i < 4; i++) ring(q, '#08060b', chx - L * k, chy + (2 + i * 4) * k, 6.5 * k, L > 0 ? 0.2 : Math.PI - 1, L > 0 ? 1 : Math.PI - 0.2);
      leg(q, near); meat(q, [[chx + L * 2 * k, chy - 4 * k, 4 * k], [mix(chx, hx, 0.55), mix(chy, hy, 0.5), 2.7 * k], [hx - L * 2 * k, hy + 5 * k, 3 * k]]);
      oval(q, VOID, hx, hy - 2 * k, 7.6 * k, 8.6 * k); flesh(q, VOID, [[hx + L * k, hy + 3 * k, (6 + open * 1.4) * k], [hx + L * 1.6 * k, hy + (9 + open * 4) * k, (3.4 + open * 3.2) * k]]);
      for (let i = 0; i < 8; i++) { const u = i / 7 - 0.5, w = Math.sin(t * 2 + i * 0.8) * 2.5 * k - L * pace * 5 * k; flesh(q, VOID, [[hx + u * 12 * k, hy - 6 * k, 1.3], [hx + u * 17 * k - L * 4 * k + w * 0.5, hy + 4 * k, 0.9], [hx + u * 19 * k - L * 6 * k + w, hy + (13 + (i * 5) % 8) * k, 0.5]]); }
      arm(q, near, reach);
    }, { rim, from, a });
    smoke(g, x, y, k, t, 14, 22, 85, 0.45 * a);
    if (eyes) { const bl = !open && !reach && Math.sin(t * 1.1) > 0.985 ? 0 : 1; for (const s of [-1, 1]) glare(g, hx + L * face * 2.2 * k + s * 3.3 * k, hy - 1.5 * k, k * (s === -L && face ? 0.66 : 0.8), { slit: bl, a: a * eyes, halo }); if (open > 0.05) maw(g, hx + L * 1.5 * k, hy + 9.2 * k, k, open); }
    return [hx, hy];
  }
  // 바닥 틈에서 올라온 촉수. lash 0~1 = 후려치는 정도, dir = 때릴 방향의 끝점
  function kraken(g, x, y, t, { lash = 0, hit = 0, melt = 0, tint = null, rim, from, a = 1, eyes = true, to = [60, 120] } = {}) {
    t = fps(t, 24); const up = 1 - melt, T = [[-30, -2.0, 74, 6, 0.9], [-17, -1.75, 98, 8, -0.8], [22, -1.25, 92, 7.5, 0.9], [36, -0.95, 70, 6, -1], [-40, -2.65, 52, 5, 1.2], [46, -0.4, 50, 5, -1.2]];
    dark(g, (q) => {
      T.forEach(([dx, an, len, w, cu], i) => { const rec = hit * (i % 2 ? 1 : 0.6); tentacle(q, x + dx * 0.8, y - 1, an + (an > -Math.PI / 2 ? 1 : -1) * (melt * 0.9 + rec * 0.35), len * (0.35 + up * 0.65) * (1 + rec * 0.12), w * (0.5 + up * 0.5), t * (1 + rec * 2), { ph: i * 1.9, curl: cu * (1 - rec * 0.7), wave: 0.12 + rec * 0.1, suck: dx < 0 ? 1 : -1 }); });
      const h = 34 * up; if (up > 0.04) { q.save(); q.beginPath(); q.rect(-40, -40, W + 80, y + 43); q.clip(); meat(q, [[x + 3, y - 6 * up, 25 * (0.35 + up * 0.65)], [x + 3, y - h * 0.6, 21 * (0.3 + up * 0.7)], [x + 1, y - h - Math.sin(t * 2.1) * 2, 14 * (0.2 + up * 0.8)]]); q.restore(); } oval(q, VOID, x, y, 50 + melt * 14, 7);
      if (lash > 0.02 && melt < 0.3) { const bx = x - 12, by = y - 6, e = lash, mx = mix(bx - 6, (bx + to[0]) / 2, e), my = mix(by - 74, Math.min(by, to[1]) - 46 * (1 - e * 0.55), e), ex = mix(bx - 34 - 14 * Math.sin(t * 3), to[0], e), ey = mix(by - 92, to[1], e); const pts = []; for (let i = 0; i <= 14; i++) { const u = i / 14, v = 1 - u; pts.push([v * v * bx + 2 * v * u * mx + u * u * ex, v * v * by + 2 * v * u * my + u * u * ey + Math.sin(u * 7 - t * 9) * 3 * (1 - e), 9 * v ** 0.75 + 0.8]); } meat(q, pts); for (let i = 2; i < 12; i++) oval(q, '#33243a', pts[i][0], pts[i][1] + pts[i][2] * 0.5, pts[i][2] * 0.4, pts[i][2] * 0.35); }
      else if (melt < 0.3) tentacle(q, x - 12, y - 4, -2.15 - hit * 0.3, 104 * (1 - hit * 0.15), 9, t, { ph: 0.7, curl: -1.3 + hit * 1.2, wave: 0.15 });
    }, { rim, from, tint, a });
    if (!tint) smoke(g, x, y, 1.1, t, 14, 50, 60, 0.45 * a);
    if (eyes && !tint && melt < 0.85) { const h = 34 * up, w = clamp(0.75 + hit * 0.5 + lash * 0.3), lx = -3; shine(g, [{ x: x - 1, y: y - h * 0.72, r: 26, c: '#ff3b3b', a: 0.8 * up }]); oval(g, '#fff4e6', x - 1, y - h * 0.72, 8.5, 6 * w * up + 0.6); oval(g, '#c21f1a', x - 1 + lx, y - h * 0.72, 4.4, 5 * w * up); oval(g, VOID, x - 1 + lx, y - h * 0.72, 1.3, 4.6 * w * up); box(g, '#ffffff', x - 2 + lx, y - h * 0.72 - 3, 2, 2); for (const [a1, b1] of [[-13, -0.35], [13, -0.45], [9, -0.95]]) glare(g, x + a1, y + h * b1 - 4, 0.5, { a: up }); }
  }
  // 화면 아래에서 올라와 움켜쥐는 손
  function claw(g, x, y, k, t, lean = 0, rim = '#8a3a44') { const c = 0.3 + Math.sin(fps(t) * 5 + x) * 0.28, an = -Math.PI / 2 + lean * 0.3; shine(g, [{ x: x - lean * 6 * k, y: y + 6 * k, r: 46 * k, c: '#ff3a22', a: 0.5 + Math.sin(t * 3 + x) * 0.08 }]); dark(g, (q) => { meat(q, [[x - lean * 34 * k, y + 80 * k, 7 * k], [x - lean * 14 * k, y + 36 * k, 5.2 * k], [x - lean * 3 * k, y + 8 * k, 3.4 * k], [x, y, 3 * k]]); hand(q, x, y, an, k, { curl: c, spread: 0.3, side: lean > 0 ? 1 : -1, t }); }, { rim, from: [lean > 0 ? 1 : -1, -1] }); }

  // ───────── 크루 ─────────
  function cloth(q, pts, dim = 0) { flesh(q, SUIT[dim ? 0 : 1], pts); flesh(q, SUIT[dim ? 1 : 2], pts, -0.8, -0.8, -1.1); flesh(q, SUIT[dim ? 2 : 3], pts, -1.6, -1.6, -2.8); }
  function glove(q, x, y, ang = 0, dim = 0) { const c = Math.cos(ang), n = Math.sin(ang); flesh(q, BOOT[dim ? 0 : 1], [[x - c * 2, y - n * 2, 3.4], [x + c * 2.5, y + n * 2.5, 3.6]]); if (!dim) flesh(q, BOOT[2], [[x - c * 2 - 1, y - n * 2 - 1, 1.5], [x + c * 2 - 1, y + n * 2 - 1, 1.5]]); flesh(q, BOOT[dim ? 0 : 2], [[x - n * 2, y + c * -2, 1.6], [x + c * 3 + n * 3, y + n * 3 - c * 3, 1.3]]); }
  function shoe(q, x, y, dir, tilt = 0, dim = 0) { const c = Math.cos(tilt), n = Math.sin(tilt) * dir; flesh(q, BOOT[dim ? 0 : 1], [[x - dir * 1.5 * c, y - 3 - n * 1.5, 3.8], [x + dir * 4 * c, y - 2 + n * 4, 3.4], [x + dir * 8 * c, y - 1.6 + n * 8, 2.5]]); flesh(q, INK, [[x - dir * 4 * c, y + 0.6 - n * 4, 0.9], [x + dir * 9 * c, y + 0.6 + n * 9, 0.9]]); if (!dim) flesh(q, BOOT[2], [[x, y - 5, 1], [x + dir * 5 * c, y - 4 + n * 5, 1]]); }
  function visor(q, x, y, t, { fog = 0, alarm = 0 } = {}) { oval(q, INK, x, y, 9.5, 8); oval(q, '#0a1a1c', x, y, 8.5, 7); oval(q, '#12343a', x + 1, y - 2, 6.5, 4); if (alarm > 0) { q.globalAlpha = alarm; oval(q, '#a3221c', x, y + 1, 7.5, 5.5); q.globalAlpha = 1; } if (fog > 0) { q.globalAlpha = fog; oval(q, '#c9e6e2', x + 2, y + 3, 6, 3.6); q.globalAlpha = 1; } line(q, '#8fdcd2', x - 6, y - 2, x - 3, y - 5, 1); box(q, '#e8fffb', x - 4, y - 5, 2, 1); box(q, '#3d8a86', x + 4 + Math.sin(t * 1.3), y - 3, 2, 1); }
  function lid(q, x, y, back) { ball(q, SUIT, x, y, 12, 12, 0.8); line(q, SUIT[1], x - 1, y - 12, x - 1, y + (back ? 8 : -6), 2); box(q, SUIT[4], x - 4, y - 10, 3, 1); slab(q, STEEL, x + (back ? -4 : 1), y - 15, 8, 5, 1); box(q, '#fff6cf', x + (back ? -2 : 6), y - 14, 3, 3); }
  // 옆모습. lean 앞으로 기울기, grip = [[앞손], [뒷손]] 목표 자리, feet = [앞발 x, 뒷발 x], squat 0~1
  function sideCrew(g, x, y, { pose = 'stand', t = 0, fog = 0, alarm = 0, tint = null, head = 0, lean = 0, grip = null, feet = [9, -8], squat = 0.12, between = null } = {}) {
    const low = pose === 'crouch', br = Math.sin(t * 2.6) * 0.8, hipx = x - 2 - lean * 2, hipy = low ? y - 13 : y - 30 + squat * 12, cx = hipx + (low ? 5 : 2) + lean * 9, cy = hipy - (low ? 15 : 18) + br * 0.6, hx = cx + 3 + lean * 5, hy = cy - 20 + br + head;
    const leg = (q, f, dim) => { const fx = x + f, [kx, ky, ex, ey] = low ? (dim ? joint(hipx, hipy, x - 13, y - 3, 14, 15, -1) : joint(hipx + 1, hipy, x + 13, y - 3, 17, 16, -1)) : joint(hipx + (dim ? -2 : 2), hipy, fx, y - 5, 15, 15, -1); cloth(q, [[hipx + (dim ? -1 : 1), hipy, 6.6], [mix(hipx, kx, 0.55), mix(hipy, ky, 0.55), 6], [kx, ky, 5], [mix(kx, ex, 0.5), mix(ky, ey, 0.5), 4.8], [ex, ey, 4.2]], dim); shoe(q, ex, y, 1, 0, dim); };
    const arm = (q, h, dim) => { const sx = cx + (dim ? 3 : -2), sy = cy - 7, [ex, ey, wx, wy] = joint(sx, sy, h[0], h[1], 14, 14, 1); cloth(q, [[sx, sy, 5.6], [mix(sx, ex, 0.5), mix(sy, ey, 0.5), 4.7], [ex, ey, 4], [wx, wy, 3.5]], dim); line(q, STEEL[dim ? 1 : 3], wx - (wx - ex) * 0.2 - 2, wy - (wy - ey) * 0.2 - 2, wx - (wx - ex) * 0.2 + 2, wy - (wy - ey) * 0.2 + 2, 2); glove(q, wx, wy, Math.atan2(wy - ey, wx - ex), dim); };
    const G = grip || (low ? [[x + 17, cy + 5 + br], [x + 19, cy + 8 + br]] : [[cx + 9, cy + 13 + br], [cx + 12, cy + 12 + br]]);
    inked(g, (q) => { arm(q, G[1], 1); leg(q, feet[1], 1); between?.(q);
      slab(q, STEEL, cx - 21, cy - 11, 12, 23, 3); box(q, STEEL[1], cx - 19, cy, 8, 1); box(q, STEEL[1], cx - 19, cy + 3, 8, 1); box(q, '#dd4a36', cx - 18, cy - 7, 4, 4); line(q, INK, cx - 15, cy - 11, hx - 8, hy + 7, 2);
      flesh(q, SUIT[1], [[hipx, hipy, 8.5], [mix(hipx, cx, 0.5), mix(hipy, cy, 0.5), 10], [cx, cy - 2, 11.5], [cx + 1, cy - 7, 9]]); flesh(q, SUIT[2], [[hipx - 1, hipy - 1, 6.5], [cx - 1.5, cy - 3, 9.4], [cx - 1, cy - 7, 7]]); flesh(q, SUIT[3], [[cx - 4, cy + 4, 2.4], [cx - 4, cy - 7, 4]]); line(q, BOOT[0], hipx - 8, hipy - 5, hipx + 9, hipy - 4, 3); slab(q, BRASS, hipx + 2, hipy - 7, 6, 6, 1); box(q, '#f3ead2', cx + 2, cy - 5, 7, 5); box(q, SUIT[1], cx + 3, cy - 3, 4, 1);
      leg(q, feet[0], 0); slab(q, STEEL, hx - 9, hy + 9, 17, 5, 2); lid(q, hx - 1, hy); visor(q, hx + 4, hy + 1, t, { fog, alarm }); if (!between) arm(q, G[0], 0);
    }, { tint }); return { arm: (q) => arm(q, G[0], 0), chest: [cx, cy], head: [hx, hy] };
  }
  // 뒷모습 달리기: 디딘 다리는 몸을 받치고, 찬 다리는 접혀 올라오며 신발 바닥이 보인다
  function backCrew(g, x, y, t, { run = 1, tint = null, lean = 0 } = {}) {
    const cad = 2.7 * TAU / 2, ph = run ? fps(t, 21) * cad * 1.15 : 0, s = Math.sin(ph), bounce = run ? Math.abs(Math.cos(ph)) * 6.5 : 0, br = run ? 0 : Math.sin(t * 2.6) * 0.8, tw = s * 2.4 * run, L = lean * 7, by = y - bounce, hipx = x + L * 0.2 + tw * 0.4, hipy = by - 29, cx = x + L * 0.65 - tw * 0.3, cy = by - 45 + run * 2 + br, hx = x + L + tw * 0.25, hy = cy - 18 + run * 3 + br;
    inked(g, (q) => {
      for (const d of [-1, 1]) { const p = ph + (d > 0 ? 0 : Math.PI), up = run ? Math.max(0, Math.sin(p)) : 0, fwd = run ? Math.max(0, -Math.sin(p)) : 0, jx = hipx + d * 6, fx = x + d * (7 - up * 2) + L * 0.05, fy = run ? mix(y, by - 19, up) - fwd * 4 : y, kx = mix(jx, fx, 0.5) + d * (1 + up * 1.6), ky = mix(hipy, fy, 0.5) + up * 5.5 - fwd * 1.5;
        cloth(q, [[jx, hipy, 6.6], [mix(jx, kx, 0.5), mix(hipy, ky, 0.5), 6.1], [kx, ky, 5.2], [mix(kx, fx, 0.5), mix(ky, fy - 5, 0.55), 4.9 + up * 0.5], [fx, fy - 5, 4.4]], up < 0.15 && run ? 1 : 0);
        if (up > 0.35) { slab(q, BOOT, fx - 5, fy - 9, 10, 13, 3); box(q, INK, fx - 4, fy - 8, 8, 11); for (let i = 0; i < 4; i++) box(q, BOOT[2], fx - 3, fy - 7 + i * 3, 6, 1); } else { flesh(q, BOOT[1], [[fx, fy - 4, 4.6], [fx, fy - 2, 5]]); box(q, INK, fx - 5, fy - 1, 10, 2); box(q, BOOT[2], fx - 3, fy - 7, 4, 1); } }
      flesh(q, SUIT[1], [[hipx, hipy + 1, 9], [mix(hipx, cx, 0.5), mix(hipy, cy, 0.5), 10.5], [cx, cy - 1, 12.5], [cx, cy - 6, 10.5]]); flesh(q, SUIT[2], [[hipx - 1, hipy, 7], [cx - 1.5, cy - 3, 10.4]]); line(q, BOOT[0], hipx - 9, hipy - 3, hipx + 9, hipy - 3, 3);
      for (const d of [-1, 1]) { const p = ph + (d > 0 ? Math.PI : 0), sw = run ? Math.sin(p) : 0, sx = cx + d * 11, sy = cy - 6 - d * tw * 0.5, ex = run ? sx + d * (8.5 - sw * 1.5) : sx + d * 3.5, ey = run ? sy + 10 - sw * 5 : sy + 13, wx = run ? ex - d * (sw < 0 ? 5 + -sw * 4 : 1) : ex - d * 0.5, wy = run ? ey + (sw > 0 ? 6 + sw * 3 : -3 + sw * 6) : ey + 12; cloth(q, [[sx, sy, 5.6], [mix(sx, ex, 0.55), mix(sy, ey, 0.55), 4.8], [ex, ey, 4.3], [wx, wy, 3.6 + (sw > 0 ? sw * 0.7 : 0)]], sw < -0.2 ? 1 : 0); if (!(run && sw < -0.35)) glove(q, wx, wy + 1, Math.PI / 2, 0); }
      slab(q, STEEL, hx - 9, hy + 8, 18, 5, 2); lid(q, hx, hy, true); const bx = cx + Math.sin(ph - 0.6) * run * 0.9, by2 = cy + Math.abs(Math.cos(ph - 0.7)) * run * 1.6; slab(q, STEEL, bx - 11, by2 - 11, 22, 25, 3); for (const d of [-1, 1]) slab(q, ['#5c1712', '#a02c20', '#dd4a36', '#ff8d7a'], bx + d * 5 - 4, by2 - 8, 8, 18, 3); box(q, STEEL[4], bx - 7, by2 - 6, 1, 12); box(q, '#7dffb4', bx - 1, by2 + 11, 3, 2);
    }, { tint }); return { step: run && Math.abs(Math.cos(ph)) < 0.35 ? 1 : 0, ph };
  }
  // 벨을 누르는 손. 검지 끝이 (x, y). press 0 뗌 ~ 1 꾹 누름
  const GLOVE = ['#4a3428', '#8d7058', '#c4a684', '#ecd9b8', '#fff6e2'];
  function finger(q, pts, tone = 0) { flesh(q, INK, pts, 0, 0, 1.3); flesh(q, GLOVE[1 - (tone > 1 ? 1 : 0)], pts); flesh(q, GLOVE[2 - (tone > 1 ? 1 : 0)], pts, 0.7, -0.7, -1); if (!tone) flesh(q, GLOVE[3], pts, 1.3, -1.3, -2.4); }
  function pointer(g, x, y, press, dim) { inked(g, (q) => {
    const P = (a) => a.map(([u, v, r]) => [x + u, y + v, r]), b = press * 3;
    // 팔: 화면 왼쪽 위에서 내려온다
    flesh(q, SUIT[0], P([[-190, -150, 17], [-66, -62 + b, 15]])); flesh(q, SUIT[1], P([[-190, -151, 15.5], [-66, -63 + b, 13.6]])); flesh(q, SUIT[2], P([[-188, -154, 11], [-65, -66 + b, 10]])); flesh(q, SUIT[3], P([[-184, -159, 4], [-62, -71 + b, 4]]));
    for (let i = 0; i < 5; i++) { const u = -84 - i * 24, v = -75.5 - i * 17 + b; line(q, SUIT[0], x + u - 6, y + v + 12, x + u + 6, y + v - 13, 2); }
    // 약지·새끼는 뒤에서 말아 쥔다
    finger(q, P([[-31, -25 + b, 5], [-27, -13 + b, 4.8], [-33, -8 + b, 4.2]]), 2); finger(q, P([[-24, -25 + b, 5.4], [-18, -12 + b, 5.2], [-25, -6 + b, 4.5]]), 2); finger(q, P([[-17, -26 + b, 5.8], [-9, -14 + b, 5.4], [-16, -7 + b, 4.8]]), 1);
    // 손등
    finger(q, P([[-54, -54 + b, 11], [-40, -42 + b, 13.5], [-25, -34 + b, 12.5], [-17, -32 + b, 9.5]]), 0);
    // 검지: 손등에서 나와 한 번 꺾이고 곧게 내려가 꼭지를 누른다
    finger(q, P([[-19, -36 + b, 7], [-7, -34 + b * 1.2, 6], [-1, -25 + b, 5.4], [0, -12, 4.8], [0, -4, 4.3]]), 0);
    line(q, GLOVE[1], x - 5, y - 24 + b, x + 3, y - 26 + b, 1); line(q, GLOVE[1], x - 4, y - 13, x + 4, y - 13, 1); line(q, GLOVE[4], x - 6, y - 38 + b, x + 1, y - 33 + b, 1);
    // 엄지: 말아 쥔 손가락 앞을 가로지른다
    finger(q, P([[-41, -31 + b, 7], [-31, -20 + b, 6.2], [-20, -16 + b, 5.2], [-13, -17 + b, 4.4]]), 0); line(q, GLOVE[1], x - 25, y - 22 + b, x - 23, y - 13 + b, 1);
    // 손목 고리
    flesh(q, INK, P([[-66, -47 + b, 5.2], [-51, -70 + b, 5.2]])); flesh(q, STEEL[2], P([[-66, -47 + b, 4], [-51, -70 + b, 4]])); flesh(q, STEEL[4], P([[-61, -57 + b, 1.4], [-52, -71 + b, 1.6]]));
  }, { tint: `rgba(20,8,14,${dim})` }); }
  function crate(g, x, y, w, h, key = 1) { // 왼쪽 위 기준
    x = R(x); y = R(y); w = R(w); h = R(h); box(g, INK, x - 1, y - 1, w + 2, h + 2); if (w < 8) return box(g, WOOD[2], x, y, w, h); const n = Math.max(2, R(h / 9)), f = Math.max(2, R(w * 0.09));
    for (let i = 0; i < n; i++) { const yy = R(y + i * h / n), hh = R(y + (i + 1) * h / n) - yy; box(g, WOOD[2 + ((i + key) % 2)], x, yy, w, hh); box(g, WOOD[4], x, yy, w, 1); box(g, WOOD[1], x, yy + hh - 1, w, 1); if (w > 24) for (let j = 0; j < 3; j++) box(g, WOOD[1], x + ((i * 37 + j * 23 + key * 11) % (w - 10)) + 3, yy + 2 + (j % Math.max(1, hh - 3)), 6, 1); }
    line(g, WOOD[1], x + f, y + h - f, x + w - f, y + f + 1, f); line(g, WOOD[3], x + f, y + h - f - 1, x + w - f, y + f, Math.max(1, f - 2));
    for (const [a, b, c, d] of [[x, y, w, f], [x, y + h - f, w, f], [x, y, f, h], [x + w - f, y, f, h]]) { box(g, WOOD[3], a, b, c, d); box(g, WOOD[4], a, b, c > d ? c : 1, c > d ? 1 : d); box(g, WOOD[1], a + (c > d ? 0 : c - 1), b + (c > d ? d - 1 : 0), c > d ? c : 1, c > d ? 1 : d); }
    if (w > 18) for (const a of [x + f / 2 - 1, x + w - f / 2 - 1]) for (const b of [y + f / 2 - 1, y + h - f / 2 - 1]) box(g, '#ffe2a8', a, b, 2, 2);
  }
  // 벽: 벽돌 하나하나 색을 달리하고, 이끼와 얼룩을 찍는다
  function wall(g, key, P, extra) { bake(g, key, (q) => {
    const r = seed(77); box(q, P[0], 0, 0, W, H);
    for (let y = 0, j = 0; y < 146; y += 12, j++) for (let x = -(j % 2) * 14; x < W; x += 28) { const v = r(), c = v < 0.2 ? P[1] : v < 0.85 ? P[2] : P[3]; box(q, c, x + 1, y + 1, 26, 10); box(q, P[4], x + 1, y + 1, 26, 1); box(q, P[1], x + 1, y + 10, 26, 1); if (r() < 0.35) { const a = x + 3 + r() * 18; box(q, P[1], a, y + 3 + r() * 5, 4, 1); box(q, P[1], a + 2, y + 5 + r() * 3, 2, 1); } }
    for (let i = 0; i < 900; i++) { const x = r() * W, y = r() * 146; if (r() < y / 220) box(q, P[0], x, y, 1, 1); } for (let i = 0; i < 9; i++) { const x = r() * W, n = 10 + r() * 26; for (let k = 0; k < n; k++) if (r() < 0.7) box(q, '#3f7a4f', x + Math.sin(k) * 2 + r() * 5, 142 - k * r(), 2, 1); }
    box(q, P[5], 0, 144, W, 48); for (let y = 150, d = 7; y < H; y += d, d += 3) box(q, P[0], 0, y, W, 1); for (let i = -9; i < 19; i++) line(q, P[0], 144 + (i - 5) * 21, 144, 144 + (i - 5) * 40, H, 1); for (let i = 0; i < 260; i++) box(q, r() < 0.5 ? P[0] : P[6], r() * W, 147 + r() * 45, 1 + r() * 2, 1); box(q, P[4], 0, 141, W, 3); box(q, INK, 0, 144, W, 1); extra?.(q, r);
  }); }
  const COOL = ['#26332f', '#3c524b', '#557168', '#6a897e', '#8dac9f', '#40554e', '#577068'], DUST = ['#2f2a30', '#4b444d', '#6c626d', '#837785', '#a597a6', '#4d454e', '#665c68'];
  function pipe(q, y) { box(q, INK, 0, y - 1, W, 10); [2, 4, 3, 2, 1].forEach((n, i) => box(q, STEEL[n], 0, y + [0, 1, 2, 4, 6][i], W, 2)); for (const x of [40, 132, 236]) { box(q, INK, x - 1, y - 3, 11, 14); slab(q, STEEL, x, y - 2, 9, 12, 1); box(q, INK, x + 4, y + 3, 1, 2); } for (let i = 0; i < 40; i++) box(q, '#8a4a28', (i * 61) % W, y + 5 + (i % 3), 2 + (i % 4), 1); }
  function drip(g, x, y0, y1, t, c = '#bfe6f0') { const p = (t * 0.55 + x * 0.013) % 1; if (p < 0.55) { const q = (p / 0.55) ** 2; box(g, c, x, y0 + (y1 - y0) * q, 1, 3); } else { const q = (p - 0.55) / 0.45; g.globalAlpha = 1 - q; box(g, c, x - 2 - q * 7, y1, 4, 1); box(g, c, x - 1 + q * 7, y1, 4, 1); g.globalAlpha = 1; } }
  function steam(g, x, y, t, d = 1) { for (let i = 0; i < 9; i++) { const p = (t * 0.8 + i / 9) % 1; g.globalAlpha = (1 - p) * 0.28; oval(g, '#c8d8d4', x + d * p * 34, y + p * 12 + Math.sin(t * 5 + i) * 2, 2 + p * 9, 2 + p * 6); } g.globalAlpha = 1; }
  function bulb(g, x, y, len, ang, on, c) { const bx = x + Math.sin(ang) * len, by = y + Math.cos(ang) * len; line(g, INK, x, y, bx, by, 2); inked(g, (q) => { oval(q, STEEL[1], bx, by, 11, 5); oval(q, STEEL[3], bx - 2, by - 2, 7, 2); box(q, on ? c : '#4a4638', bx - 5, by + 4, 10, 3); }); return [bx, by + 6]; }

  // ───────── 장면 ─────────
  const DRAW = {
    // s: {t, near, soon, x(0 멀다~1 바로 앞), on, breath, heard}
    숨참기(g, s) {
      const t = s.t, far = 1 - s.x, tense = s.x; shake(g, s.heard ? 1.6 : 0);
      wall(g, 'hold', COOL, (q) => { pipe(q, 12); box(q, INK, 200, 34, 74, 110); slab(q, STEEL, 202, 36, 70, 108, 3); box(q, '#030304', 209, 43, 56, 101); for (let i = 0; i < 10; i++) box(q, i % 2 ? INK : BRASS[2], 202 + i * 7, 36, 7, 4); box(q, '#cfc4a4', 22, 44, 32, 40); box(q, '#a02c20', 25, 47, 26, 7); for (let i = 0; i < 5; i++) box(q, '#7d725a', 26, 59 + i * 4, 21 - (i % 2) * 6, 1); inked(q, (z) => { slab(z, STEEL, 84, 60, 26, 34, 2); for (let i = 0; i < 5; i++) box(z, INK, 87, 65 + i * 5, 20, 2); }); });
      const sw = Math.sin(t * 1.5) * (0.13 + tense * 0.1), fl = s.near ? (Math.sin(t * 31) > 0.5 || Math.sin(t * 13) > 0.8 ? 0.25 : 0.75) : Math.sin(t * 17) * Math.sin(t * 2.3) > 0.9 ? 0.4 : 1, col = s.near ? '#ff6a48' : '#ffdf9e', [bx, by] = [132 + Math.sin(sw) * 34, 20 + Math.cos(sw) * 34];
      steam(g, 40, 22, t);
      if (s.x > 0 && s.x < 1) shade(g, 214 - s.x * 40, 150, 1.25 + far * 0.5, t, { pace: 1, step: s.x * 7, a: 0.42, eyes: 0, rim: VOID }); // 벽에 먼저 비치는 그림자
      const j = s.on && s.breath < 0.4 && !calm() ? R(rnd(-1, 1)) : 0, puff = s.on ? 0 : 0.35 + 0.35 * Math.sin(t * 4.5); oval(g, 'rgba(0,0,0,.55)', 74 - sw * 40, 175, 28, 5); sideCrew(g, 76 + j, 174, { pose: 'crouch', t: s.on ? 0 : t * 1.8, fog: puff, alarm: s.on ? clamp((0.55 - s.breath) * 1.6) * (0.6 + 0.4 * Math.sin(t * 12)) : 0, head: s.on ? 3 : 0, grip: s.on ? [[91 + j, 141], [93 + j, 146]] : null });
      light(g, s.near ? '#3a2226' : '#303c44', [{ x: bx, y: by, len: 170, spread: 0.62, c: col, ang: -sw * 1.4, a: fl }, { x: bx, y: by, r: 70, c: col, a: fl * 0.8 }, { x: 88, y: 144, r: 74, c: s.near ? '#ff9068' : '#cfe0d8', a: 0.85, pow: 1.1 }, { x: 236, y: 90, r: 56, c: s.near ? '#5a1010' : '#1c3a44', a: 0.8 }]);
      bulb(g, 132, 20, 30, sw, fl > 0.3, s.near ? '#ff9a78' : '#fff6d8'); shine(g, [{ x: bx, y: by, len: 170, spread: 0.62, c: col, ang: -sw * 1.4, a: 0.2 * fl }, { x: bx, y: by, r: 26, c: col, a: 0.9 * fl }]); motes(g, t, 70, 60, 130, 100, 26, s.near ? '#ff9a78' : '#ffe9b8');
      if (s.x > 0) { const x = 246 - s.x * 66, k = 0.98 + s.x * 0.34; oval(g, 'rgba(0,0,0,.65)', x + 6, 172, 32, 5); shade(g, x, 170, k, t, { pace: s.near ? 0 : 1, step: s.x * 7, reach: s.near ? 0.62 + Math.sin(t * 1.7) * 0.18 + (s.heard ? 0.5 : 0) : 0, open: s.heard ? 1 : 0, rim: s.near ? '#c2492f' : '#8a7a4e' }); }
      drip(g, 182, 22, 158, t); if (s.on) { const h = Math.max(0, Math.sin(t * (6 + (1 - s.breath) * 8))) ** 6; shine(g, [{ x: 76, y: 152, r: 24, c: '#ff3b2e', a: h * (0.25 + (1 - s.breath) * 0.5) }]); } else for (let i = 0; i < 4; i++) { const p = (t * 0.9 + i / 4) % 1; g.globalAlpha = (1 - p) * 0.4; oval(g, '#cfe4e0', 92 + p * 26, 136 - p * 14, 1 + p * 6, 1 + p * 4); g.globalAlpha = 1; }
      if (s.heard) for (let i = 0; i < 3; i++) { const r = 12 + ((t * 60 + i * 16) % 48); g.globalAlpha = 1 - r / 62; ring(g, '#ffb38a', 92, 138, r, -0.9, 0.6, 2); g.globalAlpha = 1; }
      g.save(); g.filter = 'none'; crate(g, -16, 124, 58, 74); crate(g, 44, 173, 68, 34, 2); g.globalAlpha = 0.5; box(g, '#05070a', -16, 124, 58, 74); box(g, '#05070a', 44, 173, 68, 34); g.globalAlpha = 1; box(g, s.near ? '#c2492f' : '#b99a5c', 0, 123, 42, 1); box(g, s.near ? '#c2492f' : '#b99a5c', 44, 172, 68, 1); g.restore(); vignette(g, 0.75 + tense * 0.25);
    },
    // s: {t, x(차선 실수), rows:[{p, blocks}], hits, flash}
    질주(g, s) {
      const t = s.t, Y = (z) => 54 + 122 * z, X = (l, z) => 144 + (l - 1) * (14 + 70 * z), spd = t * 2.1, roll = spd % 1, base = Math.floor(spd), sway = Math.sin(t * 6) * 1.5; g.translate(calm() ? 0 : R(sway), calm() ? 0 : R(Math.abs(Math.cos(t * 9.75)) * 2)); shake(g, s.flash * 4); box(g, '#0a1210', -6, -6, W + 12, H + 12);
      const flares = [];
      for (let i = 11; i >= -1; i--) { const p = clamp((i + roll) / 10, 0, 1.25), z = p * p, p2 = (i + 1 + roll) / 10, z2 = p2 * p2, y = Y(z), y2 = Y(z2), hw = 24 + 112 * z, hw2 = 24 + 112 * z2, top = 44 - 62 * z, top2 = 44 - 62 * z2, id = i - base, odd = ((id % 2) + 2) % 2 === 0;
        g.fillStyle = odd ? '#5d7a70' : '#4f695f'; for (let q = Math.floor(y); q < y2 && q < H + 4; q++) { const m = (q - y) / Math.max(1, y2 - y), w = hw + (hw2 - hw) * m; g.fillRect(R(144 - w), q, R(w * 2), 1); } box(g, '#9ab8ac', 144 - hw, y, hw * 2, 1 + z); for (let n = 0; n < 7; n++) box(g, '#33463f', 144 + ((((id * 53 + n * 91) % 200) + 200) % 200 - 100) / 100 * hw, y + (y2 - y) * ((n * 0.37) % 1), 1 + z * 9, 1 + z);
        for (const d of [-1, 1]) { for (let q = 0; q <= 1; q += 2 / Math.max(3, Math.abs(hw2 - hw))) { const x = 144 + d * (hw + (hw2 - hw) * q), a = top + (top2 - top) * q, b = y + (y2 - y) * q; box(g, odd ? '#4a6158' : '#40554d', x - 1, a, 3, b - a); box(g, '#a8542a', x - 1, a + (b - a) * 0.62, 3, Math.max(1, (b - a) * 0.05)); box(g, '#2c3c36', x - 1, a + (b - a) * 0.9, 3, Math.max(1, (b - a) * 0.1)); } const px = 144 + d * hw, w = 2 + z * 9; box(g, INK, px - w / 2 - 1, top, w + 2, y - top); box(g, '#77877f', px - w / 2, top, w, y - top); box(g, '#c3d2cb', px - w / 2 + (d > 0 ? 0 : w * 0.7), top, Math.max(1, w * 0.3), y - top); if (((id % 3) + 3) % 3 === 0 && z > 0.015) flares.push([px - d * w, top + (y - top) * 0.3, z, ((id % 2) + 2) % 2]); }
        box(g, INK, 144 - hw, top - 1, hw * 2, 3 + z * 7); box(g, '#64756d', 144 - hw, top, hw * 2, 1 + z * 5); }
      for (const l of [0.5, 1.5]) for (let q = 0; q < 1; q += 0.12) { const p = (q + roll * 0.12 * 1.2) % 1, z = p * p; box(g, BRASS[2], X(l, z) - z * 1.5, Y(z), 1 + z * 3, 1 + z * 9); }
      for (const r of [...s.rows].sort((a, b) => a.p - b.p)) { if (r.p < 0.05 || r.p > 1.14) continue; const z = r.p * r.p, w = Math.max(4, (14 + 70 * z) * 0.86), h = 6 + 44 * z, y = Y(z); for (const l of r.blocks) { const x = X(l, z); g.fillStyle = 'rgba(0,0,0,.55)'; for (let q = 0; q < 4 + z * 22; q++) g.fillRect(R(x - w / 2 + (x - 144) * q * 0.012), R(y + q), R(w * (1 + q * 0.006)), 1); crate(g, x - w / 2, y - h, w, h, l + 1); } }
      const cx = X(s.x, 0.94); g.fillStyle = 'rgba(0,0,0,.6)'; for (let q = 0; q < 16; q++) g.fillRect(R(cx - 11 - q * 0.5), 176 + q, 22 + q, 1); const gait = backCrew(g, cx, 176, t, { lean: clamp(s.lean || 0, -1, 1), tint: s.flash > 0.6 ? 'rgba(255,240,220,.8)' : null });
      const pulse = Math.max(...flares.map(f => f[2] > 0.25 && f[2] < 1.1 ? 1 - Math.abs(f[2] - 0.7) * 1.8 : 0), 0), alarm = 0.5 + 0.5 * Math.sin(t * 7), ch = clamp(s.hits / 5);
      light(g, '#10181c', [{ x: 144, y: 52, r: 74, c: '#fff0c4', a: 1 }, { x: cx + (144 - cx) * 0.55, y: 104, r: 92, c: '#cfe4ff', a: 0.78, sy: 0.72, pow: 1.3 }, { x: cx, y: 128, r: 60, c: '#ffb36a', a: 0.35 + pulse * 0.65 }, { x: 144, y: H, r: 120, c: '#ff2a22', a: (0.18 + ch * 0.6) * alarm }, ...flares.map(([x, y, z, k]) => ({ x, y: y + z * 20, r: 12 + z * 70, c: k ? '#ffb04a' : '#ff5a3a', a: 0.95 }))]);
      shine(g, [{ x: 144, y: 51, r: 34, c: '#fff0c4', a: 0.95 }, { x: 144, y: 51, r: 70, c: '#ffcf80', a: 0.25 }, ...flares.map(([x, y, z, k]) => ({ x, y, r: 5 + z * 26, c: k ? '#ffb04a' : '#ff5a3a', a: 0.95 }))]); for (const [x, y, z] of flares) box(g, '#fff6dc', x - 1 - z * 2, y - 1 - z * 3, 2 + z * 5, 3 + z * 8); box(g, '#ffffff', 138, 46, 12, 10); box(g, '#1f8a55', 134, 36, 20, 7); box(g, '#d2fbe9', 137, 38, 14, 3); shine(g, [{ x: 144, y: 39, r: 16, c: '#38ffa0', a: 0.5 }]);
      { const p = ((gait.ph / Math.PI) % 1 + 1) % 1, side = Math.floor(gait.ph / Math.PI) % 2 ? 1 : -1; for (let i = 0; i < 6; i++) { g.globalAlpha = 0.5 * (1 - p); oval(g, '#a9b9b2', cx + side * 6 + (i - 2.5) * (3 + p * 6), 178 + p * 5 - (i % 2) * p * 5, 1.5 + p * 4, 1 + p * 2.4); } g.globalAlpha = 1; } g.globalAlpha = 0.3; for (let i = 0; i < 12; i++) { const p = (t * 1.8 + i * 0.37) % 1, an = i * 2.4, r0 = 30 + p * p * 150; line(g, '#dcefe8', 144 + Math.cos(an) * r0, 60 + Math.sin(an) * r0 * 0.8, 144 + Math.cos(an) * (r0 + 5 + p * 16), 60 + Math.sin(an) * (r0 + 5 + p * 16) * 0.8, 1); } g.globalAlpha = 1;
      vignette(g, 0.8); const up = 14 + s.hits * 15; for (const d of [-1, 1]) { claw(g, 144 + d * 116, H + 30 - up + Math.sin(t * 6 + d) * 6, 1.75, t, -d); if (s.hits > 0) claw(g, 144 + d * 78, H + 44 - up + Math.sin(t * 5 + d * 2) * 6, 1.5, t + 3, -d * 0.6); if (s.hits > 2) claw(g, 144 + d * 44, H + 58 - up + Math.sin(t * 7 + d * 3) * 6, 1.4, t + 6, -d * 0.3); } if (s.hits > 1) for (const d of [-1, 1]) glare(g, 144 + d * 128, H - 20 - up * 0.4, 1.3, { a: ch });
    },
    // s: {t, left(1→0), typed, n, bad, open(0~1)}
    문코드(g, s) {
      const t = s.t, near = s.open ? 0.35 : 1 - s.left, a = t * 3.2, sweep = Math.sin(a), front = Math.cos(a) > -0.2; shake(g, s.bad ? 2 : 0);
      wall(g, 'code', COOL, (q) => { pipe(q, 6); box(q, INK, 70, 20, 132, 124); slab(q, STEEL, 72, 22, 128, 122, 4); for (const x of [75, 194]) for (let y = 30; y < 140; y += 18) oval(q, STEEL[4], x + 1.5, y, 2, 2); box(q, '#05080a', 82, 32, 108, 112); for (let i = 0; i < 4; i++) line(q, INK, 252, 100 + i * 2, 288, 70 + i * 9, 2); });
      if (s.open > 0) { box(g, '#fff6d8', 82, 32, 108, 112); box(g, '#ffffff', 100, 32, 72, 112); }
      const o = R(s.open * 50), jit = !s.open && near > 0.75 && !calm() ? R(rnd(-1, 1)) : 0; g.save(); g.beginPath(); g.rect(82, 32, 108, 112); g.clip(); for (const d of [-1, 1]) { const x = (d < 0 ? 82 - o : 136 + o) + jit; slab(g, STEEL, x, 30, 54, 116, 0); box(g, STEEL[4], x + 1, 32, 1, 112); for (let i = 0; i < 160; i++) box(g, i % 3 ? STEEL[1] : STEEL[3], x + 4 + (i * 29) % 46, 36 + (i * 47) % 102, 2 + (i % 3), 1); for (let i = 0; i < 5; i++) line(g, '#8a4a28', x + 8 + i * 9, 132, x + 7 + i * 9, 140 + i % 3, 2); slab(g, STEEL, x + 9, 42, 36, 26, 2); for (let i = 0; i < 3; i++) line(g, STEEL[0], x + 14 + i * 7 + d * 4, 74, x + 6 + i * 7 + d * 6, 94, 1); for (let i = 0; i < 9; i++) { g.fillStyle = i % 2 ? INK : BRASS[2]; for (let y = 0; y < 12; y++) g.fillRect(x + i * 7 + 6 - (y >> 1), 98 + y, 7, 1); } for (const [u, v] of [[5, 38], [47, 38], [5, 136], [47, 136], [5, 90], [47, 90]]) { oval(g, STEEL[1], x + u + 1, v + 1, 2, 2); oval(g, STEEL[4], x + u, v, 2, 2); } } g.restore();
      inked(g, (q) => { slab(q, STEEL, 124, 14, 24, 7, 2); }); inked(g, (q) => { slab(q, STEEL, 212, 46, 40, 58, 3); box(q, '#04170c', 217, 51, 30, 12); for (let i = 0; i < 9; i++) slab(q, ['#7f8c86', '#dbe5e0', '#ffffff'], 218 + (i % 3) * 10, 68 + Math.floor(i / 3) * 10, 8, 8, 1); });
      if (!s.open && near > 0.1) shade(g, 84 + near * 34, 146, 0.9 + near * 0.42, t, { look: 1, pace: 0.8, step: -near * 22, a: 0.2 + near * 0.35, eyes: 0, rim: VOID }); // 문 위로 덮이는 그림자
      g.fillStyle = 'rgba(0,0,0,.55)'; if (s.open) for (let q = 0; q < 9; q++) g.fillRect(203 + q, 182 + q, 24, 1); else oval(g, 'rgba(0,0,0,.55)', 214, 184, 20, 4); backCrew(g, 212 + (s.left < 0.4 && !s.open && !calm() ? R(rnd(-1, 1)) : 0), 184, t, { run: 0 });
      const red = s.open ? '#38ffa0' : '#ff3626', kp = s.bad ? '#ff4a3a' : '#48ffa0';
      light(g, s.open ? '#3a3a38' : '#2a323c', [{ x: 136, y: 18, r: 74, c: red, a: s.open ? 0.5 : 0.65 }, ...(s.open ? [{ x: 136, y: 96, r: 190, c: '#fff0c0', a: s.open }, { x: 136, y: 96, r: 110, c: '#ffffff', a: s.open }] : [{ x: 136, y: 18, len: 210, spread: 0.34, c: red, ang: sweep * 1.25, a: front ? 0.95 : 0.35 }]), { x: 232, y: 74, r: 58, c: kp, a: 0.75 }, { x: 212, y: 134, r: 70, c: '#ffd9b0', a: 0.75, pow: 1.1 }, { x: 150, y: 96, r: 62, c: '#cfe4ff', a: s.open ? 0 : 0.55, sy: 0.8 }]);
      for (let i = 0; i < s.n; i++) box(g, i < s.typed ? '#b8ffd8' : '#1f5b3a', 219 + i * 5.6, 55, 4, 5); shine(g, [{ x: 136, y: 13, r: 30, c: red, a: 0.95 }, ...(s.open ? [{ x: 136, y: 90, r: 130, c: '#ffe9a8', a: 0.55 * s.open }, { x: 136, y: 140, r: 90, c: '#fff6d8', a: 0.6 * s.open, sy: 0.45 }] : [{ x: 136, y: 18, len: 210, spread: 0.34, c: red, ang: sweep * 1.25, a: front ? 0.24 : 0.07 }]), { x: 232, y: 58, r: 26, c: kp, a: 0.55 }, { x: 212, y: 118, r: 14, c: '#7dffb4', a: 0.12 }]); inked(g, (q) => { oval(q, red, 136, 12, 8, 6); oval(q, '#ffffff', 136 + sweep * 4, 11, 2.5, 2.5); }); motes(g, t, 60, 30, 190, 120, 22, s.open ? '#fff6d8' : '#ff8f80');
      if (!s.open && near > 0.55 && Math.sin(t * 19) > 0.2) for (let i = 0; i < 6; i++) { const p = (t * 2.4 + i * 0.17) % 1; box(g, '#ffe9a8', 254 + ((i * 7) % 14) - 6, 100 + p * p * 60, 1, 2); }
      if (!s.open) { const x = 4 + near * 50, k = 0.62 + near * 0.72; if (near > 0.04) { oval(g, 'rgba(0,0,0,.6)', x, 158 + near * 22, 30 * k, 5 * k); shade(g, x, 156 + near * 24, k, t, { look: 1, pace: near < 0.97 ? 0.85 : 0, step: -near * 22, reach: clamp((near - 0.35) * 1.6), open: s.left <= 0 ? 1 : 0, rim: front && sweep < 0.3 ? '#d0402c' : '#4a3a4e', from: [1, -1], a: clamp(0.35 + near * 1.4) }); } } else { shade(g, 34 - s.open * 34, 178, 1.12, t, { look: 1, pace: 0.9, step: s.open * 6, rim: '#ffe9a8', from: [2, 0], halo: '#ff3b3b' }); } vignette(g, s.open ? 0.35 : 0.75 + near * 0.25);
    },
    // s: {t, swing(0~1), res('ok'|'no'|''), n, down}
    타격(g, s) {
      const t = s.t, mid = Math.sin(clamp(s.swing) * Math.PI), hitNow = s.swing > 0.35 && s.swing < 1, burst = s.res === 'ok' && s.swing > 0.36 ? clamp(1 - (s.swing - 0.36) / 0.4) : 0, sw = Math.sin(t * 2.1) * 0.24 + mid * 0.1, [bx, by] = [148 + Math.sin(sw) * 36, 20 + Math.cos(sw) * 36], fl = Math.sin(t * 21) * Math.sin(t * 3.7) > 0.86 ? 0.35 : 1; shake(g, hitNow ? 2.2 : 0);
      wall(g, 'hit', DUST, (q) => { pipe(q, 10); inked(q, (z) => { slab(z, STEEL, 12, 44, 44, 98, 3); for (let i = 0; i < 4; i++) { slab(z, STEEL, 16, 50 + i * 23, 36, 19, 1); slab(z, BRASS, 28, 58 + i * 23, 12, 4, 1); } }); inked(q, (z) => { box(z, '#d9cdb0', 84, 46, 40, 30); box(z, '#dd5f16', 84, 46, 40, 7); oval(z, '#d9a83f', 94, 64, 6, 6); box(z, '#8a7f66', 104, 59, 16, 1); box(z, '#8a7f66', 104, 64, 13, 1); box(z, '#8a7f66', 104, 69, 15, 1); }); for (const y of [0, 1, 2]) line(q, INK, 218 + y * 9, 52, 206 + y * 10, 92, 2); for (let i = 0; i < 9; i++) inked(q, (z) => box(z, '#cfc4a4', 126 + i * 18 + (i % 3) * 4, 150 + (i * 13) % 34, 10, 6)); });
      const back = s.res === 'ok' ? mid * 14 : 0, dx = 214 + back, melt = s.down ? clamp((s.swing - 0.45) * 2.2) : 0, px = 62 - (s.res === 'no' ? mid * 16 : 0) + (s.res === 'ok' ? mid * 18 : 0);
      const hitk = s.res === 'ok' && hitNow ? 1 - clamp((s.swing - 0.36) * 1.5) : 0, lash = s.res === 'no' ? (s.swing < 0.3 ? 0 : clamp((s.swing - 0.3) * 5) * (1 - clamp((s.swing - 0.72) * 3.4))) : 0;
      g.save(); g.translate(R((dx - bx) * 0.22), 0); kraken(g, dx, 142, t, { lash, hit: hitk, melt, rim: VOID, eyes: false, a: 0.42, to: [px + 20, 96] }); g.restore(); // 벽에 진 그림자
      g.fillStyle = 'rgba(0,0,0,.5)'; for (let q = 0; q < 9; q++) g.fillRect(R(px - 18 - (bx - px) * 0.012 * q * 4), 171 + q, 36 - q, 1);
      // 삽: 뒤로 젖혔다가(감기) 체중을 앞발에 싣고 후려친 뒤 천천히 돌아온다
      const w = s.swing, sw1 = w > 0 && w < 1, wind = sw1 ? clamp(w / 0.16) * (1 - clamp((w - 0.16) / 0.16)) : 0, blow1 = sw1 ? clamp((w - 0.16) / 0.2) ** 2 : 0, rest = sw1 ? clamp((w - 0.62) / 0.38) : 0, pw = blow1 * (1 - rest), a = -1.95 + Math.sin(t * 2.6) * 0.05 - wind * 0.55 + pw * 2.0, c = Math.cos(a), n = Math.sin(a), lean = -0.25 * wind + pw * 0.75 + (s.res === 'no' ? -mid * 0.5 : 0), hx = px + 12 + pw * 11 - wind * 5, hy = 133 - pw * 3 - wind * 4, G2 = [hx - c * 9, hy - n * 9], G1 = [hx + c * 9, hy + n * 9], L = 42;
      const shovel = (q) => { line(q, WOOD[1], hx - c * 19, hy - n * 19, hx + c * L, hy + n * L, 4); line(q, WOOD[4], hx - c * 18 + n, hy - n * 18 - c, hx + c * L + n, hy + n * L - c, 1); line(q, STEEL[2], hx - c * 21 - n * 6, hy - n * 21 + c * 6, hx - c * 21 + n * 6, hy - n * 21 - c * 6, 4); for (let d = 0; d < 28; d += 0.5) { const z = d < 5 ? 9 : d < 17 ? 10 : 10 * Math.sqrt(Math.max(0, 1 - ((d - 17) / 11) ** 2)); for (let e = -z; e <= z; e += 0.5) box(q, e < -z + 2.5 ? '#ffffff' : e > z - 3 ? STEEL[1] : Math.abs(e) < 1 && d < 15 ? STEEL[1] : (R(d) + R(e)) % 5 === 0 ? STEEL[4] : STEEL[3], hx + c * (L + d) - n * e, hy + n * (L + d) + c * e, 1, 1); } };
      if (sw1 && blow1 > 0.05 && w < 0.55) { for (let r = 44; r < 70; r += 2) { g.globalAlpha = 0.3 * ((r - 42) / 28); ring(g, '#eaf4f0', hx, hy, r, -2.4, a, 1); } g.globalAlpha = 1; }
      const tnt = s.res === 'no' && hitNow ? 'rgba(255,60,40,.35)' : null, crew = sideCrew(g, px, 172, { t, lean, squat: 0.2 + wind * 0.35 + pw * 0.25, feet: [11 + pw * 8, -10 - wind * 3 - pw * 5], grip: [G1, G2], alarm: s.res === 'no' ? mid : 0, tint: tnt, between: () => {} }); inked(g, shovel); inked(g, (q) => crew.arm(q), { tint: tnt });
      light(g, '#352f3c', [{ x: bx, y: by, len: 176, spread: 0.85, c: '#ffd08a', ang: -sw * 1.5, a: fl }, { x: bx, y: by, r: 84, c: '#ffd08a', a: 0.8 * fl }, { x: px + 14, y: 126, r: 84, c: '#ffe2c0', a: 0.8, pow: 1.1 }, ...(burst ? [{ x: 172, y: 134, r: 150, c: '#ffffff', a: burst }] : []), ...(s.res === 'no' ? [{ x: px + 10, y: 130, r: 110, c: '#ff3a26', a: mid }] : [])]);
      bulb(g, 148, 20, 32, sw, fl > 0.5, '#fff6d8'); shine(g, [{ x: bx, y: by, len: 176, spread: 0.85, c: '#ffd08a', ang: -sw * 1.5, a: 0.17 * fl }, { x: bx, y: by, r: 28, c: '#ffd08a', a: fl }]); motes(g, t, 60, 50, 190, 110, 30, '#ffe0a8');
      kraken(g, dx, 171, t, { lash, hit: hitk, melt, tint: burst > 0.6 ? '#fff4e4' : null, rim: '#d9a860', to: [px + 20, 122] });
      if (s.res === 'ok' && hitNow) { const p = (s.swing - 0.35) / 0.65; for (let i = 0; i < 26; i++) { const q = i * 2.4, v = 26 + (i * 17) % 46, x = 172 + Math.cos(q) * v * p, y = 134 + Math.sin(q) * v * p + p * p * 30; if (i % 3) oval(g, VOID, x, y, (1 - p) * 2.6 + 0.6, (1 - p) * 2.6 + 0.6); else { box(g, '#fff0b8', x, y, 2, 2); } } shine(g, [{ x: 172, y: 134, r: 56, c: '#fff0c4', a: burst }]); if (burst > 0.3) for (let i = 0; i < 8; i++) { const q = i * TAU / 8 + 0.3; line(g, '#ffffff', 172 + Math.cos(q) * 10, 134 + Math.sin(q) * 10, 172 + Math.cos(q) * (18 + (i % 2) * 18) , 134 + Math.sin(q) * (18 + (i % 2) * 18), 2); } } vignette(g, 0.85);
    },
    // s: {t, n, since(누른 뒤 초), wake(0~1)}
    벨(g, s) {
      const t = s.t, heat = clamp(s.n / 6), hot = s.wake > 0, u = s.since, gust = u < 0.9 ? Math.exp(-u * 4) : 0; shake(g, hot ? 3.5 * (1 - s.wake * 0.6) : u < 0.1 ? 1 : 0); box(g, '#060308', 0, 0, W, H);
      const flame = hot ? clamp(1 - s.wake * 2.2) : clamp(0.86 + Math.sin(t * 13) * 0.07 + Math.sin(t * 7.3) * 0.07 - gust * 0.6 - heat * 0.18), fx = 226 + Math.sin(t * 5) * 0.8;
      bake(g, 'bell', (q) => { for (let i = 0; i < 5; i++) { inked(q, (z) => { slab(z, STEEL, 8 + i * 58, 0, 40, 134, 1); for (let y = 8; y < 130; y += 24) { box(z, INK, 11 + i * 58, y, 34, 20); for (let k = 0; k < 5; k++) box(z, ['#8a7f66', '#6b4a32', '#59635d', '#7a3a2a', '#a89a78'][(k + i + y) % 5], 13 + i * 58 + k * 6, y + 4 + ((k * 5 + i) % 6), 5, 16 - ((k * 5 + i) % 6)); } }); } });
      bakeDesk(g); inked(g, (q) => { oval(q, BRASS[1], 226, 162, 15, 5); oval(q, BRASS[2], 224, 160, 11, 3); slab(q, ['#8a7a5a', '#cdbb90', '#f0e2ba', '#fff8dc'], 221, 136, 11, 25, 2); box(q, '#f0e2ba', 219, 141, 3, 9); box(q, INK, 226, 132, 1, 4); });
      const jump = u < 0.5 ? Math.abs(Math.sin(u * 20)) * Math.exp(-u * 7) * 4 : 0, decay = u < 1.2 ? Math.exp(-u * 4.2) : 0, wob = calm() ? 0 : Math.sin(u * 46) * 7.5 * decay + (s.n >= 3 && !hot ? Math.sin(t * 38) * 0.9 * Math.min(2, s.n - 2) * (Math.sin(t * 2.3) > 0.2 ? 1 : 0) : 0), sq = u < 0.16 ? Math.sin(u / 0.16 * Math.PI) : 0, bx = 130, by = 170 - jump, hg = 34 - sq * 9, rx = 38 + sq * 7, press = u < 0.14 ? 5 : 0;
      g.fillStyle = 'rgba(0,0,0,.6)'; for (let q = 0; q < 8; q++) g.fillRect(R(bx - 62 - q * 3 - wob), 170 + q, 84, 1); inked(g, (q) => { slab(q, BRASS, bx - 43, by - 1, 86, 9, 3); box(q, BRASS[3], bx - 10, by, 46, 1); const dm = dome(R(hg), R(rx)); for (let y = 0; y <= R(hg); y++) { q.save(); q.translate(R(bx + wob * y / hg) + dm.width / 2, R(by - 2 - y)); q.scale(-1, 1); q.drawImage(dm, 0, y, dm.width, 1, 0, 0, dm.width, 1); q.restore(); } const tx = bx + wob, ty = by - hg - 9 + press; slab(q, STEEL, tx - 4, ty + 4, 9, 8 - press, 1); ball(q, BRASS, tx + 0.5, ty + 2, 7, 5 - press * 0.3); });
      const low = hot ? '#4a1410' : '#1c1620'; light(g, low, [{ x: fx - 30, y: 130, r: 230, c: '#ffc27a', a: flame, pow: 1 }, { x: bx, y: 146, r: 84, c: '#ffd9a0', a: flame * 0.7, pow: 1.1 }, { x: 70, y: 96, r: 90, c: '#ffc890', a: flame * 0.6, pow: 1.1 }, ...(hot ? [{ x: 144, y: 70, r: 170, c: '#ff2a1e', a: clamp(s.wake * 1.4) }] : [{ x: 144, y: 50, r: 120, c: '#6a1420', a: heat * 0.7 }])]);
      g.save(); g.beginPath(); g.rect(-8, -8, W + 16, 137); g.clip();
      g.globalAlpha = 0.55 + heat * 0.35; g.fillStyle = '#030104'; for (let y = 0; y < 129; y++) { const w = 104 + heat * 36 + Math.sin(y * 0.09 + t * 1.3) * 7 + Math.sin(y * 0.21 - t * 2) * 4; g.fillRect(R(118 - w), y, R(w * 1.75), 1); } g.globalAlpha = 1; // 선반 앞을 메운 어둠
      if (!hot) { const EY = [[118, 58, 1.7], [54, 82, 1.15], [178, 40, 1.05], [28, 40, 0.8], [84, 22, 0.75], [206, 78, 0.7], [150, 92, 0.65]]; EY.forEach(([x, y, k], i) => { const o = clamp(s.n * 0.9 - i - 0.4); if (o <= 0) return; const bl = u > 0.4 && Math.sin(t * 1.7 + i * 2) > 0.94 ? 0 : 1, wide = u < 0.35 ? 1.35 : 1, dxe = Math.sin(t * 0.7 + i) * 2; for (const d of [-1, 1]) glare(g, x + dxe + d * 6.5 * k, y + (d * (i % 2 ? 1 : -1)) * k, k * wide, { slit: bl, a: o }); }); }
      else { const q = clamp(s.wake * 1.5), k = 1 + q * 1.3; dark(g, (z) => { oval(z, VOID, 144, 150 - q * 78, 34 * k, 42 * k); oval(z, VOID, 144, 190 - q * 40, 80 * k, 40 * k); for (let i = 0; i < 13; i++) line(z, VOID, 144 + (i - 6) * 10, 110 - q * 60, 144 + (i - 6) * 17 + Math.sin(t * 3 + i) * 5, 40 - q * 60 + (i * 13) % 30, 3); }, { rim: '#ff3a26', from: [0, -1] }); for (const d of [-1, 1]) glare(g, 144 + d * 16 * k, 128 - q * 72, 1.9 * k); grin(g, 144, 142 - q * 62, 1.55 * k, clamp(q * 1.1)); }
      g.restore();
      if (s.n >= 4 || hot) { const c = hot ? 1 : clamp((s.n - 3) * 0.55); for (const d of [-1, 1]) dark(g, (z) => { const x = d < 0 ? 38 : 262, y = 116 + (1 - c) * 22; meat(z, [[x + d * 34, y - 170, 10], [x + d * 30, y - 78, 7.4], [x + d * 14, y - 32, 5.6], [x, y - 3, 4.6]]); hand(z, x, y, Math.PI / 2 - d * 0.12, 1.55, { curl: -0.03 + Math.max(0, Math.sin(t * 2.4 + d)) * 0.16, spread: 0.2, side: d, t }); }, { rim: '#b9743a', from: [1, 0] }); }
      if (!hot) { const lift = u < 0.13 ? 0 : clamp((u - 0.13) * 4.5) * 20 + (u > 0.4 ? Math.sin(t * 2.2) * 1.5 : 0); pointer(g, bx + wob * 0.3, by - hg - 11 + press - lift, u < 0.13 ? 1 : 0, 0.34 - flame * 0.24); }
      if (flame > 0.05) { const h = 13 * flame + Math.sin(t * 17) * 1.5, ln = Math.sin(t * 6) * 1.5 - gust * 7; for (let i = 0; i < h; i++) { const w = Math.sin((i / h) ** 0.7 * Math.PI) * 4 + 0.6; box(g, i < h * 0.3 ? '#7ab8ff' : i < h * 0.7 ? '#fff2b8' : '#ff9a3a', fx + ln * (i / h) ** 1.5 - w / 2, 133 - i, w, 1); } shine(g, [{ x: fx, y: 127, r: 30, c: '#ffb04a', a: flame * 0.9 }, { x: fx, y: 127, r: 74, c: '#ff8a2a', a: flame * 0.3 }]); } else for (let i = 0; i < 8; i++) { const p = (t * 0.7 + i / 8) % 1; g.globalAlpha = (1 - p) * 0.4; oval(g, '#8a8a92', 226 + Math.sin(p * 9 + t) * 5, 130 - p * 50, 1 + p * 4, 1 + p * 3); g.globalAlpha = 1; }
      shine(g, [{ x: bx + 22 + wob, y: by - 24, r: 9, c: '#fff0c4', a: 0.9 * flame }, { x: bx + wob, y: by - hg - 8, r: 6, c: '#ffe08a', a: 0.7 * flame }]); if (u < 0.7 && !hot) { for (const d of [0, Math.PI]) for (let i = 0; i < 3; i++) { const r = 46 + u * 70 + i * 9; g.globalAlpha = clamp(1 - u * 1.5) * 0.8; ring(g, '#ffd27a', bx, by - 20, r, d - 0.45, d + 0.45, 2); } g.globalAlpha = 1; } motes(g, t, 150, 60, 130, 90, 18, '#ffcf80'); if (s.n >= 1 && u < 0.9) for (let i = 0; i < 26; i++) box(g, i % 3 ? '#a8865a' : '#ffe0a8', (i * 53) % W, 133 - Math.sin(clamp(u * 1.6) * Math.PI) * (3 + (i * 7) % 12), 1 + (i % 2), 1); vignette(g, 0.8);
    },
  };
  // 벨 몸통: 줄마다 따로 저장해 두고(0번 줄이 맨 아래) 기울기만 바꿔 얹는다
  function dome(h, r) { const key = 'dome' + h + '|' + r; let c = baked.get(key); if (c) return c; c = mk(r * 2 + 2, h + 1); const q = c.getContext('2d'); for (let y = 0; y <= h; y++) { const w = r * Math.sqrt(1 - (y / (h + 0.6)) ** 2), ww = R(w * 2), x = R(r + 1 - w); for (let i = 0; i < ww; i++) { const m = i / ww, l = m < 0.08 ? 1.6 : m < 0.2 ? 3 : m < 0.3 ? 4.4 : m < 0.52 ? 3.2 : m < 0.78 ? 2.2 : m < 0.93 ? 1.1 : 1.9; box(q, STEEL[clamp(Math.floor(l + BAYER[(y & 3) * 4 + (i & 3)] * 0.9), 0, 4)], x + i, y, 1, 1); } if (y === 5 || y === 7) box(q, STEEL[1], x + 1, y, ww - 2, 1); } baked.set(key, c); return c; }
  function bakeDesk(g) { let c = baked.get('desk'); if (!c) { c = mk(W, H); const q = c.getContext('2d'), r = seed(5); box(q, INK, 0, 129, W, 63); box(q, WOOD[3], 0, 131, W, 61); box(q, WOOD[4], 0, 131, W, 2); box(q, WOOD[1], 0, 136, W, 1); for (let y = 137, d = 9; y < H; y += d, d += 3) { box(q, WOOD[2], 0, y, W, d); box(q, WOOD[3], 0, y, W, 1); box(q, WOOD[1], 0, y + d - 1, W, 1); for (let i = 0; i < 26; i++) box(q, r() < 0.5 ? WOOD[1] : WOOD[3], r() * W, y + 2 + r() * (d - 4), 6 + r() * 18, 1); for (let i = 0; i < 2; i++) { const x = r() * W; ring(q, WOOD[1], x, y + d / 2, 3, 0, TAU); box(q, WOOD[0], x, y + d / 2, 2, 1); } } inked(q, (z) => { box(z, '#f3ead2', 14, 158, 46, 26); for (let i = 0; i < 4; i++) box(z, '#a89a78', 19, 163 + i * 5, 34 - (i % 2) * 9, 1); box(z, '#c23a2a', 40, 172, 14, 8); }); baked.set('desk', c); } g.drawImage(c, 0, 0); }
  // ───────── 새 장면 4개 ─────────
  const GORE = ['#1c0305', '#46070a', '#7a100f', '#ab1b16', '#d8392b'];
  // 액체 얼룩: 크고 작은 방울이 뭉친 모양을 시드로 찍는다
  function splat(q, x, y, rad, n, sd, sx = 1, sy = 1) { const r = seed(sd), S = []; for (let i = 0; i < n; i++) { const a = r() * TAU, v = r() ** 0.7, d = rad * v * 1.05; S.push([x + Math.cos(a) * d * sx, y + Math.sin(a) * d * sy, rad * (0.5 - v * 0.36) * (0.5 + r() * 0.7)]); } for (const [k, dx, m] of [[1, 0, 1], [2, -0.6, 0.78], [3, -1, 0.42]]) for (const [a, b, c] of S) oval(q, GORE[k], a + dx, b + dx, c * m * (sx > 1.4 ? 1.3 : 1), c * m * Math.max(sy, 0.45)); for (let i = 0; i < n; i++) { const a = r() * TAU, d = rad * (1 + r() * 1.5), c = 0.6 + r() * 2; oval(q, GORE[1 + (i % 3)], x + Math.cos(a) * d * sx, y + Math.sin(a) * d * sy, c, c * Math.max(0.6, sy)); } }
  function gore(g, t = 0) { bake(g, 'gore', (q) => { q.save(); wall(q, 'gore-w', COOL, (z) => pipe(z, 84)); q.restore();
      splat(q, 150, 122, 17, 26, 11, 1.25, 0.9); const r = seed(9); for (let i = 0; i < 9; i++) { const x = 130 + i * 5 + r() * 3, n = 6 + r() * 20; for (let k = 0; k < n; k++) { const w = k > n - 4 ? 3 : 2; box(q, GORE[2], x, 124 + k, w, 1); } box(q, GORE[4], x, 124 + n - 3, 1, 2); }
      for (const [x, y, a] of [[196, 116, 0.5], [207, 126, 0.75]]) { oval(q, GORE[2], x, y, 4.4, 4); for (let f = 0; f < 4; f++) line(q, GORE[2], x + (f - 1.5) * 2.2, y - 2, x + (f - 1.5) * 3.2 + a * 2, y - 11 + Math.abs(f - 1.4) * 1.4, 2); line(q, GORE[2], x - 3, y, x - 8, y - 3, 2); for (let f = 0; f < 4; f++) for (let k = 0; k < 14; k++) if ((k * 7 + f) % 5) box(q, GORE[1], x + (f - 1.5) * 2.4 + k * a, y + 3 + k, 2, 1); }
      splat(q, 138, 170, 26, 34, 23, 1.75, 0.36); for (let i = 0; i < 260; i++) { const u = i / 260, x = 165 + u * 128; if (((i * 31) % 100) / 100 < u * 0.55) continue; box(q, GORE[1 + (i % 3 === 0 ? 1 : 0)], x, 164 + Math.sin(u * 5) * 4 + ((i * 17) % 13), 5, 1); }
      for (const [x, y] of [[126, 168], [146, 172], [112, 171]]) box(q, '#ff9a86', x, y, 5, 1); }); }
  Object.assign(DRAW, {
    // s: {t, dial(0~1), sig(0~1), lock(0~1), left(1→0)}
    무전(g, s) {
      const t = s.t, sig = s.sig, noise = 1 - sig, near = 1 - s.left; box(g, '#07090c', 0, 0, W, H);
      wall(g, 'radio', COOL, (q) => { inked(q, (z) => { slab(z, STEEL, 164, 14, 108, 82, 5); box(z, '#04070c', 172, 22, 92, 66); }); const r = seed(31); for (let i = 0; i < 60; i++) box(q, i % 4 ? '#5d7f9a' : '#e6f2ff', 173 + r() * 90, 23 + r() * 42, 1, 1); for (let x = 0; x < 92; x++) box(q, '#0d151a', 172 + x, 72 + Math.sin(x * 0.12) * 4 + Math.sin(x * 0.31) * 2, 1, 18); for (const x of [217]) box(q, STEEL[1], x, 22, 3, 66); });
      bakeDesk(g);
      if (near > 0.25) shade(g, 246 - near * 22, 142, 0.72 + near * 0.12, t, { look: -1, a: clamp((near - 0.25) * 1.6), rim: '#4a6a8a', pace: 0, reach: near > 0.8 ? 0.5 : 0 }); if (near > 0.25) { box(g, STEEL[1], 217, 22, 3, 66); box(g, WOOD[2], 164, 131, 124, 14); box(g, WOOD[4], 164, 131, 124, 2); }
      inked(g, (q) => { line(q, STEEL[3], 34, 74, 14, 8, 2); oval(q, '#ff5a45', 14, 8, 2.5, 2.5); slab(q, ['#1c2420', '#33423a', '#4d6256', '#6d8576', '#97ae9f'], 22, 70, 142, 94, 6); box(q, '#33423a', 28, 158, 130, 2); for (const [x, y] of [[27, 75], [156, 75], [27, 156], [156, 156]]) { oval(q, '#1c2420', x, y, 2, 2); box(q, '#97ae9f', x - 1, y - 1, 1, 1); } box(q, INK, 32, 80, 84, 40); box(q, '#03120a', 34, 82, 80, 36); box(q, INK, 32, 126, 122, 14); box(q, '#2a1a08', 34, 128, 118, 10); for (let i = 0; i < 11; i++) box(q, i % 5 ? '#c98a3a' : '#ffe0a0', 38 + i * 11, 128, 1, i % 5 ? 4 : 7); oval(q, INK, 136, 100, 16, 16); oval(q, STEEL[1], 136, 100, 14, 14); oval(q, STEEL[2], 135, 99, 12, 12); oval(q, STEEL[3], 133, 97, 7, 7); const a = -2.4 + s.dial * 4.8 - Math.PI / 2; line(q, '#fff0c4', 136 + Math.cos(a) * 5, 100 + Math.sin(a) * 5, 136 + Math.cos(a) * 12, 100 + Math.sin(a) * 12, 2); for (let i = 0; i < 5; i++) for (let k = 0; k < 9; k++) box(q, INK, 40 + k * 7, 145 + i * 3, 4, 1); });
      const hot = clamp(sig * 1.2); light(g, '#39424c', [{ x: 93, y: 134, r: 100, c: '#ffc070', a: 0.95 }, { x: 74, y: 100, r: 70, c: sig > 0.7 ? '#58ffa8' : '#4aa070', a: 0.55 + hot * 0.4 }, { x: 218, y: 50, r: 74, c: '#6f9ac4', a: 0.6 }, { x: 90, y: 60, r: 120, c: '#ffd9a0', a: 0.6 }, { x: 180, y: 170, r: 110, c: '#ffb870', a: 0.55 }]);
      for (let i = 0; i < 4; i++) box(g, '#0c3a22', 34, 88 + i * 8, 80, 1); let py = 100; for (let x = 0; x < 80; x++) { const v = Math.sin(x * 0.33 + t * 9) * 9 * Math.sin(x * 0.075 + t * 2) * (0.25 + sig), y = 100 + v * sig + rnd(-14, 14) * noise * (0.35 + 0.65 * Math.abs(Math.sin(x * 0.2 + t * 6))); box(g, sig > 0.7 ? '#b8ffd8' : '#4fd48a', 34 + x, Math.min(py, y), 1, Math.max(1, Math.abs(y - py))); py = y; }
      const nx = 38 + s.dial * 110; box(g, '#ff4a36', nx, 127, 2, 12); shine(g, [{ x: nx, y: 133, r: 16, c: '#ff4a36', a: 0.7 }, { x: 74, y: 100, r: 60, c: '#38ffa0', a: 0.12 + hot * 0.2 }, { x: 93, y: 133, r: 66, c: '#ffb04a', a: 0.22 }]);
      for (let i = 0; i < 8; i++) box(g, i < s.lock * 8 ? '#7dffb4' : '#16241c', 118 + (i % 4) * 9, 146 + Math.floor(i / 4) * 6, 7, 4); if (s.lock > 0) shine(g, [{ x: 133, y: 150, r: 22, c: '#38ffa0', a: s.lock * 0.6 }]);
      g.globalAlpha = noise * 0.16; for (let i = 0; i < 130; i++) box(g, i % 2 ? '#ffffff' : '#000000', rnd(0, W), rnd(0, H), 2, 1); g.globalAlpha = 1; motes(g, t, 20, 40, 140, 90, 12, '#ffcf80'); vignette(g, 0.85);
    },
    // s: {t, pile:[{x,w}], cur:{x,w}|null, fall:{x,w,y,vx}|null, left, tilt}
    적재(g, s) {
      const t = s.t, near = 1 - s.left, bh = 17, lift = Math.max(0, s.pile.length - 5) * bh, base = 158 + lift; shake(g, near > 0.85 ? 1 : 0);
      bake(g, 'hold-bay', (q) => { box(q, '#4a5751', 0, 0, W, H); for (let i = 0; i < 8; i++) { slab(q, STEEL, i * 38 - 6, 0, 36, 160, 2); for (let y = 12; y < 156; y += 22) { box(q, STEEL[1], i * 38 - 2, y, 28, 1); oval(q, STEEL[1], i * 38 + 1, y + 6, 1.4, 1.4); } } box(q, INK, 190, 26, 98, 134); box(q, '#05070c', 196, 32, 92, 128); const r = seed(41); for (let i = 0; i < 50; i++) box(q, '#7f93ab', 197 + r() * 90, 34 + r() * 60, 1, 1); for (let x = 0; x < 92; x++) box(q, '#0b0f14', 196 + x, 116 + Math.sin(x * 0.09) * 5, 1, 44); for (let i = 0; i < 18; i++) box(q, i % 2 ? INK : BRASS[2], 190, 26 + i * 8, 6, 8); box(q, STEEL[1], 0, 160, W, 32); box(q, STEEL[3], 0, 160, W, 2); for (let x = -20; x < W; x += 16) for (let k = 0; k < 14; k++) box(q, STEEL[0], x + k, 166 + k * 1.6, 3, 1); });
      if (near > 0.15) for (const [d, x, k] of [[0.15, 262, 0.62], [0.5, 232, 0.7], [0.72, 276, 0.8]]) if (near > d) shade(g, x - (near - d) * 34, 152 + k * 10, k, t + x, { look: -1, pace: 0.8, step: near * 40 + x, a: clamp((near - d) * 5), rim: '#7a5a3a' });
      box(g, BRASS[2], 28, 158, 124, 3); box(g, INK, 28, 161, 124, 2); g.save(); if (lift) { g.beginPath(); g.rect(0, 0, W, 158); g.clip(); }
      const one = (b, y, i, tilt = 0) => { g.save(); if (tilt) { g.translate(R(b.x), R(y)); g.rotate(tilt); g.translate(-R(b.x), -R(y)); } const x = b.x - b.w / 2; if (i % 3 === 0) crate(g, x, y - bh, b.w, bh, i + 1); else if (i % 3 === 1) inked(g, (q) => { slab(q, STEEL, x, y - bh, b.w, bh, 2); for (let k = 6; k < b.w - 4; k += 7) box(q, STEEL[1], x + k, y - bh + 3, 2, bh - 6); box(q, '#a8542a', x + 3, y - 4, Math.max(2, b.w * 0.3), 2); }); else inked(g, (q) => { slab(q, SUIT, x, y - bh, b.w, bh, 3); box(q, '#f3ead2', b.x - Math.min(8, b.w * 0.25), y - bh + 4, Math.min(16, b.w * 0.5), 6); box(q, SUIT[0], x + 2, y - 3, b.w - 4, 1); }); g.restore(); };
      s.pile.forEach((b, i) => one(b, base - i * bh, i)); if (s.fall) one(s.fall, s.fall.y + lift, s.pile.length, s.fall.rot || 0);
      if (s.cur) { const y = base - s.pile.length * bh - 26; line(g, INK, s.cur.x, -20, s.cur.x, y - bh - 8, 3); line(g, BRASS[1], s.cur.x, -20, s.cur.x, y - bh - 8, 1); inked(g, (q) => { slab(q, BRASS, s.cur.x - 7, y - bh - 10, 14, 6, 2); for (const d of [-1, 1]) line(q, STEEL[3], s.cur.x + d * 5, y - bh - 4, s.cur.x + d * (s.cur.w / 2 - 2), y - bh + 1, 2); }); one(s.cur, y, s.pile.length); } g.restore();
      const spin = Math.sin(t * 5); const lit = s.fall || (s.cur && { x: s.cur.x, y: base - s.pile.length * bh - 26 }); light(g, '#3a4048', [...(lit ? [{ x: lit.x, y: lit.y + (s.fall ? lift : 0) - 8, r: 62, c: '#fff0d0', a: 0.95 }] : []), { x: 92, y: 158 - Math.min(5, s.pile.length) * bh / 2, r: 84, c: '#ffe6c0', a: 0.8 }, { x: 92, y: 4, len: 190, spread: 0.55, c: '#ffd08a', a: 1 }, { x: 92, y: 120, r: 90, c: '#ffd9a8', a: 0.5 }, { x: 186, y: 20, r: 110, c: near > 0.6 ? '#ff3a26' : '#ffb04a', a: 0.35 + 0.5 * Math.max(0, spin) }, { x: 246, y: 90, r: 70, c: '#6a86a8', a: 0.6 }]);
      shine(g, [{ x: 92, y: 4, len: 190, spread: 0.55, c: '#ffd08a', a: 0.12 }, { x: 186, y: 18, r: 26, c: near > 0.6 ? '#ff3a26' : '#ffb04a', a: 0.4 + 0.6 * Math.max(0, spin) }]); inked(g, (q) => { slab(q, STEEL, 180, 20, 13, 5, 1); oval(q, near > 0.6 ? '#ff5a45' : BRASS[2], 186, 18, 5, 5); }); if (near > 0.15) for (const [d, x, k] of [[0.15, 262, 0.62], [0.5, 232, 0.7], [0.72, 276, 0.8]]) if (near > d) { const xx = x - (near - d) * 34, y = 152 + k * 10; for (const e of [-1, 1]) glare(g, xx - 16 * k + e * 3, y - 103 * k, 0.55, { a: clamp((near - d) * 5) }); }
      const mm = Math.max(0, Math.ceil(s.left * 20)); inked(g, (q) => { slab(q, STEEL, 10, 12, 50, 20, 2); box(q, '#1a0505', 13, 15, 44, 14); }); const seg = '23:' + String(59 - Math.floor(mm * 0.9)).padStart(2, '0'); digits(g, seg, 17, 18, '#ff5a45'); shine(g, [{ x: 35, y: 22, r: 28, c: '#ff3a26', a: 0.35 }]); motes(g, t, 40, 20, 110, 130, 18, '#ffe0a8'); vignette(g, 0.75);
    },
    // s: {t, beat(0~1 다음 박까지), press(누른 뒤 초), life(0~1), flash}
    응급(g, s) {
      const t = s.t, push = s.press < 0.22 ? Math.sin(s.press / 0.22 * Math.PI) : 0, warm = s.life; shake(g, push > 0.6 ? 0.6 : 0);
      wall(g, 'aid', COOL, (q) => { pipe(q, 10); inked(q, (z) => { slab(z, ['#5a1410', '#8f2018', '#c23a2a', '#e8604a', '#ff9a86'], 24, 52, 40, 32, 4); box(z, '#fff0e0', 40, 58, 8, 20); box(z, '#fff0e0', 34, 64, 20, 8); }); splat(q, 206, 168, 14, 16, 77, 1.9, 0.35); });
      const cx = 176, cy = 158; oval(g, 'rgba(0,0,0,.55)', 184, 172, 74, 6);
      inked(g, (q) => { const sink = push * 3; for (const d of [1, 0]) { cloth(q, [[cx + 24, cy + 4 - d * 2, 7], [cx + 44, cy - 6 - d * 6, 6.2], [cx + 62, cy + 6 - d, 5]], d); shoe(q, cx + 66, cy + 13 - d * 2, 1, -0.9, d); } flesh(q, SUIT[1], [[cx + 26, cy + 3, 9], [cx + 8, cy + 1 + sink * 0.6, 11.5], [cx - 12, cy + 1 + sink, 12.5], [cx - 20, cy + 2, 9]]); flesh(q, SUIT[2], [[cx + 24, cy, 6.5], [cx + 6, cy - 3 + sink * 0.7, 8.5], [cx - 12, cy - 4 + sink, 9]]); box(q, '#f3ead2', cx - 4, cy - 8 + sink, 7, 5); cloth(q, [[cx - 14, cy + 3, 5.4], [cx - 6, cy + 11, 4.6], [cx + 8, cy + 12, 3.8]]); glove(q, cx + 11, cy + 12, 0); slab(q, STEEL, cx - 29, cy - 8, 6, 18, 2); ball(q, SUIT, cx - 38, cy, 13, 12, 0.8); const vx = cx - 40, vy = cy - 4; oval(q, INK, vx, vy, 8.6, 6.8); oval(q, '#0a1a1c', vx, vy, 7.6, 5.8); if (warm > 0.15) { q.globalAlpha = warm * (0.35 + 0.35 * Math.sin(t * 2.6)); oval(q, '#c9e6e2', vx - 1, vy + 1, 5.6, 3.4); q.globalAlpha = 1; } line(q, '#8fdcd2', vx - 4, vy - 2, vx - 1, vy - 4, 1); for (let i = 0; i < 4; i++) line(q, '#c9d6d2', vx - 2, vy - 1, vx - 6 + i * 4, vy - 5 + (i % 2) * 8, 1); });
      sideCrew(g, 128, 172, { pose: 'crouch', t: 0, head: push * 4, lean: 0.9 + push * 0.4, grip: [[162, cy - 12 + push * 5], [165, cy - 10 + push * 5]] });
      const hb = s.beat < 0.14 ? 1 - s.beat / 0.14 : 0, bad = warm < 0.25; light(g, '#20262e', [{ x: 160, y: 140, r: 96, c: '#ffd9b0', a: 0.75, pow: 1.1 }, { x: 160, y: 120, r: 120, c: bad ? '#ff3a26' : '#5affb0', a: 0.18 + hb * 0.55 }, { x: 60, y: 40, r: 80, c: '#6a86a8', a: 0.5 }]);
      inked(g, (q) => { slab(q, STEEL, 96, 30, 168, 50, 4); box(q, '#03120a', 101, 35, 158, 40); }); for (let x = 0; x < 158; x += 13) box(g, '#0c3a22', 101 + x, 35, 1, 40); for (let y = 0; y < 40; y += 10) box(g, '#0c3a22', 101, 35 + y, 158, 1); const col = bad ? '#ff8a70' : '#8dffc4', head = (t * 70) % 158; let py = 57; for (let x = 0; x < 158; x++) { const age = (head - x + 158) % 158, u = ((x / 70 + Math.floor(t * 70 / 158) * 158 / 70) * s.rate) % 1, a = 0.25 + warm * 0.75, y = 57 - (u > 0.4 && u < 0.45 ? 5 * a : u > 0.47 && u < 0.51 ? 19 * a : u > 0.51 && u < 0.55 ? -9 * a : u > 0.68 && u < 0.76 ? 5 * a : 0); g.globalAlpha = clamp(1 - age / 150); box(g, col, 101 + x, Math.min(py, y), 1, Math.max(1, Math.abs(y - py))); py = y; } g.globalAlpha = 1; shine(g, [{ x: 101 + head, y: 55, r: 12, c: col, a: 0.8 }, { x: 180, y: 55, r: 90, c: col, a: 0.1 + hb * 0.12 }]);
      const rr = 6 + s.beat * 34; g.globalAlpha = clamp(1.2 - s.beat); ring(g, '#ffd27a', 163, cy - 10, rr, 0, TAU, 2); g.globalAlpha = 1; ring(g, '#ffffff', 163, cy - 10, 7, 0, TAU, 1); if (s.flash > 0) shine(g, [{ x: 163, y: cy - 10, r: 46, c: s.flash > 1 ? '#5affb0' : '#ff4a36', a: s.flash % 1 || 0.9 }]); if (!warm) for (const e of [-1, 1]) glare(g, 266 + e * 4, 118, 0.6, { a: 0.8 }); motes(g, t, 60, 60, 180, 90, 14, '#ffe0c0'); vignette(g, 0.85);
    },
    // s: {t, map, cols, rows, me:[x,y], goal:[x,y], foes:[[x,y]], caught}
    안내(g, s) {
      const t = s.t, cw = 22, ox = 12 + (264 - s.cols * cw) / 2, oy = 12 + (168 - s.rows * cw) / 2; shake(g, s.caught ? 3 : 0); box(g, '#0a0f0d', 0, 0, W, H); inked(g, (q) => slab(q, STEEL, 2, 2, W - 4, H - 4, 8)); box(g, INK, 9, 9, W - 18, H - 18); box(g, '#03130b', 11, 11, W - 22, H - 22);
      const cell = (x, y) => [ox + x * cw + cw / 2, oy + y * cw + cw / 2], sweep = (t * 1.9) % TAU, mx = ox + s.cols * cw / 2, my = oy + s.rows * cw / 2; g.save(); g.beginPath(); g.rect(11, 11, W - 22, H - 22); g.clip();
      for (let y = 0; y < s.rows; y++) for (let x = 0; x < s.cols; x++) { const v = s.map[y][x], px = ox + x * cw, py = oy + y * cw; box(g, '#07281a', px + 3, py + 3, cw - 6, cw - 6); if (v & 2) box(g, '#07281a', px + cw - 4, py + 3, 8, cw - 6); if (v & 4) box(g, '#07281a', px + 3, py + cw - 4, cw - 6, 8); const c = '#2fae70'; if (!(v & 1)) box(g, c, px + 1, py + 1, cw - 1, 2); if (!(v & 8)) box(g, c, px + 1, py + 1, 2, cw - 1); if (!(v & 2)) box(g, c, px + cw - 1, py + 1, 2, cw - 1); if (!(v & 4)) box(g, c, px + 1, py + cw - 1, cw - 1, 2); }
      for (let i = 0; i < 26; i++) { const a = sweep - i * 0.035; g.globalAlpha = 0.16 * (1 - i / 26); g.fillStyle = '#38ffa0'; g.beginPath(); g.moveTo(mx, my); g.arc(mx, my, 190, a - 0.04, a); g.fill(); } g.globalAlpha = 1; line(g, '#1f8a55', mx, my, mx + Math.cos(sweep) * 190, my + Math.sin(sweep) * 190, 1);
      const [gx, gy] = cell(...s.goal), bl = Math.sin(t * 5) > 0; box(g, bl ? '#d2fbe9' : '#58bda6', gx - 6, gy - 6, 12, 12); box(g, '#07281a', gx - 4, gy - 4, 8, 10); box(g, bl ? '#d2fbe9' : '#58bda6', gx - 1, gy - 2, 2, 6); shine(g, [{ x: gx, y: gy, r: 24, c: '#7dffd0', a: 0.45 }]);
      const [fx, fy] = cell(...s.me); shine(g, [{ x: fx, y: fy, r: 24, c: '#ffb347', a: 0.8 }]); inked(g, (q) => { ball(q, SUIT, fx, fy - 1, 6, 6, 0.6); oval(q, '#0a1a1c', fx, fy, 3.6, 2.6); box(q, '#8fdcd2', fx - 2, fy - 1, 2, 1); });
      for (const [a, b] of s.foes) { const [x, y] = cell(a, b), an = Math.atan2(y - my, x - mx), age = ((sweep - an) % TAU + TAU) % TAU, seenA = s.caught ? 1 : clamp(1.15 - age / 3.1); if (seenA <= 0.02) continue; shine(g, [{ x, y, r: 26, c: '#ff2a22', a: seenA * 0.9 }]); g.globalAlpha = seenA; oval(g, VOID, x, y, 6, 6.5); for (let i = 0; i < 7; i++) { const q = i * TAU / 7 + t * 1.4; line(g, VOID, x, y, x + Math.cos(q) * (8 + Math.sin(t * 6 + i) * 2), y + Math.sin(q) * (8 + Math.sin(t * 6 + i) * 2), 2); } box(g, '#ffffff', x - 3, y - 2, 2, 2); box(g, '#ffffff', x + 2, y - 2, 2, 2); g.globalAlpha = 1; }
      g.globalAlpha = 0.2; for (let y = 11; y < H - 11; y += 3) box(g, '#000000', 11, y, W - 22, 1); g.globalAlpha = 1; const roll = (t * 40) % 220; g.globalAlpha = 0.05; box(g, '#9affd0', 11, roll, W - 22, 16); g.globalAlpha = 1; if (s.caught) { g.globalAlpha = 0.35; box(g, '#ff2a22', 0, 0, W, H); g.globalAlpha = 1; } g.restore(); vignette(g, 0.55);
    },
  });
  function digits(g, str, x, y, c) { const F = { 0: '757', 1: '262', 2: '', 3: '' }, S = { 0: ['111', '101', '101', '101', '111'], 1: ['010', '110', '010', '010', '111'], 2: ['111', '001', '111', '100', '111'], 3: ['111', '001', '111', '001', '111'], 4: ['101', '101', '111', '001', '001'], 5: ['111', '100', '111', '001', '111'], 6: ['111', '100', '111', '101', '111'], 7: ['111', '001', '010', '010', '010'], 8: ['111', '101', '111', '101', '111'], 9: ['111', '101', '111', '001', '111'], ':': ['0', '1', '0', '1', '0'] }; for (const ch of str) { const m = S[ch]; m.forEach((r, j) => [...r].forEach((b, i) => { if (b === '1') box(g, c, x + i * 2, y + j * 2, 2, 2); })); x += m[0].length * 2 + 2; } }
  const SAMPLE = {
    숨참기: { t: 1, near: true, x: 1, on: true, breath: 0.6 }, 질주: { t: 0.42, x: 1, rows: [{ p: 0.45, blocks: [0, 1] }, { p: 0.76, blocks: [2] }], hits: 2, flash: 0 },
    문코드: { t: 2.35, left: 0.25, typed: 2, n: 4, bad: false, open: 0 }, 타격: { t: 0.2, swing: 0.6, res: 'ok', n: 1 }, 벨: { t: 0.3, n: 4, since: 0.2, wake: 0 },
    무전: { t: 0.8, dial: 0.36, sig: 0.95, lock: 0.6, left: 0.35 }, 적재: { t: 0.7, pile: [{ x: 92, w: 84 }, { x: 96, w: 82 }, { x: 90, w: 78 }], cur: { x: 116, w: 76 }, fall: null, left: 0.35 }, 응급: { t: 1.35, beat: 0.4, press: 0.1, life: 0.6, flash: 0, rate: 1.4 },
    안내: { t: 1.2, cols: 11, rows: 7, map: [[6, 10, 12, 6, 10, 10, 14, 10, 12, 6, 12], [5, 6, 11, 9, 6, 12, 5, 6, 9, 5, 5], [5, 5, 6, 10, 9, 5, 5, 5, 6, 9, 5], [7, 11, 13, 6, 10, 9, 5, 3, 13, 6, 9], [5, 6, 9, 5, 6, 10, 15, 12, 5, 3, 12], [5, 3, 12, 5, 5, 6, 9, 5, 3, 12, 5], [3, 10, 11, 9, 3, 11, 10, 11, 10, 11, 9]], me: [3, 3], goal: [10, 4], foes: [[7, 2], [5, 5]], caught: 0 },
  };
  const LOW = mk(W, H);
  function canvas(cls = 'tcg-cv') { const c = mk(W * UP, H * UP); c.className = cls; return c; }
  function blow(cv, src) { const g = cv.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(src, 0, 0, cv.width, cv.height); }
  // 그림은 초당 30장까지만, 폰이 느리면 더 드물게 그린다. 판정과 버튼은 매 프레임 그대로 돈다
  let cost = 0, drawn = 0;
let seenAt = 0, gap = 16, after = false;
  function paint(cv, name, st, must) {
    const t0 = performance.now(); if (!must) { const d = t0 - seenAt; seenAt = t0; if (d < 1000) { if (after) gap += (d - gap) * 0.2; after = false; if (t0 - drawn < Math.max(30, Math.min(80, gap * 1.8))) return; } }
    drawn = t0; after = !must; const g = LOW.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.imageSmoothingEnabled = false; g.save(); DRAW[name](g, st); g.restore(); blow(cv, LOW); 
  }
  function thumb(name) { if (!DRAW[name]) return null; const c = canvas('tcg-thumb'); c.setAttribute('aria-hidden', 'true'); paint(c, name, SAMPLE[name], true); return c; }
  // 성공: 열린 해치 너머 새벽. 바닥으로 빛이 길게 들어온다
  function dawn(g) {
    const x0 = 100, x1 = 188, top = 90, fl = 160, C = ['#1d3a52', '#2f5a72', '#5f8a8e', '#a8ac8c', '#e6bd7c', '#ffd98c', '#fff0bc'];
    box(g, '#07090c', 0, 80, W, 112); for (let i = 0; i < 9; i++) { slab(g, STEEL, i * 34 - 10, 78, 32, 84, 2); }
    g.globalAlpha = 0.62; box(g, '#05070a', 0, 78, W, 114); g.globalAlpha = 1;
    for (let y = top; y < fl; y++) { const u = (y - top) / (fl - top) * (C.length - 1), a = Math.floor(u), f = u - a; for (let x = x0; x < x1; x += 2) box(g, C[Math.min(C.length - 1, a + (f > ((x / 2 * 7 + y * 5) % 8) / 8 ? 1 : 0))], x, y, 2, 1); }
    const r = seed(5); for (let i = 0; i < 16; i++) box(g, '#e8f4ff', x0 + r() * 86, top + r() * 18, 1, 1);
    oval(g, '#fffbe0', 160, 148, 11, 11); for (let x = x0; x < x1; x++) { const h = 9 + Math.sin(x * 0.09) * 4 + Math.sin(x * 0.27) * 1.6; box(g, '#6d5a4c', x, fl - h, 1, h); const h2 = 5 + Math.sin(x * 0.06 + 2) * 3; box(g, '#33302f', x, fl - h2, 1, h2); }
    for (const [x, h] of [[112, 20], [117, 27], [123, 16]]) box(g, '#33302f', x, fl - h, 3, h); box(g, '#ffcf6a', 118, fl - 24, 1, 1);
    for (let y = fl; y < H; y++) { const u = (y - fl) / (H - fl), a = x0 - u * 46, b = x1 + u * 30; for (let x = 0; x < W; x += 2) { const inl = x > a && x < b, e = Math.min(x - a, b - x) / 9; box(g, inl && e > ((x / 2 * 3 + y * 5) % 7) / 7 ? (u < 0.18 ? '#ffe0a0' : u < 0.42 ? '#e0a566' : '#a87444') : '#10141a', x, y, 2, 1); } if ((y - fl) % 9 === 8) { g.globalAlpha = 0.25; box(g, '#000', 0, y, W, 1); g.globalAlpha = 1; } }
    for (const [x, w] of [[x0 - 9, 9], [x1, 9]]) { box(g, '#15181c', x, 84, w, fl - 84); box(g, x < 140 ? '#ffd08a' : '#c98f58', x < 140 ? x + w - 2 : x, top, 2, fl - top); } box(g, '#15181c', x0 - 9, 84, x1 - x0 + 18, 6); box(g, '#c98f58', x0, 89, x1 - x0, 1); box(g, '#fff0c4', x0, fl, x1 - x0, 1);
    shine(g, [{ x: 160, y: 148, r: 58, c: '#ffc868', a: 0.55 }, { x: 144, y: 176, r: 90, c: '#ffb45a', a: 0.28 }]); motes(g, 2, 84, 98, 124, 76, 30, '#fff0c0');
  }
  // 아슬아슬: 방금 닫힌 문. 틈으로 붉은 빛이 새고 긁힌 자국이 남았다
  function shut(g) {
    box(g, '#0b0d11', 0, 80, W, 112); for (let i = 0; i < 9; i++) slab(g, STEEL, i * 34 - 10, 78, 32, 84, 2); g.globalAlpha = 0.7; box(g, '#05070a', 0, 78, W, 114); g.globalAlpha = 1;
    box(g, '#0c0e11', 86, 82, 116, 80); for (const [x, w] of [[92, 51], [146, 50]]) { slab(g, ['#23282d', '#363d43', '#4a5259', '#5d666d', '#727c83'], x, 86, w, 75, 2); for (let y = 94; y < 158; y += 20) for (const e of [x + 4, x + w - 5]) oval(g, '#23282d', e, y, 1.5, 1.5); }
    for (let i = 0; i < 26; i++) box(g, i % 2 ? '#15120c' : '#c9962e', 92 + i * 4, 122, 4, 7); box(g, '#0c0e11', 143, 86, 3, 75); box(g, '#ff5a34', 144, 88, 1, 72);
    for (const [x, y, n, d] of [[118, 96, 4, 1], [170, 134, 4, -1]]) for (let i = 0; i < n; i++) { const a = x + i * 5; curve2(g, '#12151a', a, y + i % 2 * 3, a + d * 6, y + 25 - i * 2, 2); curve2(g, '#8d979e', a + 1, y + i % 2 * 3, a + d * 6 + 1, y + 25 - i * 2, 1); }
    for (let y = 162; y < H; y++) for (let x = 0; x < W; x += 2) { const u = (y - 162) / 30, e = Math.abs(x - 144.5) / (3 + u * 22); box(g, e < ((x / 2 * 3 + y * 5) % 7) / 7 ? '#8a2f1c' : (y % 10 === 0 ? '#090b0e' : '#12151a'), x, y, 2, 1); }
    shine(g, [{ x: 144, y: 126, r: 46, c: '#ff4a26', a: 0.5 }, { x: 144, y: 168, r: 50, c: '#ff4a26', a: 0.35 }, { x: 144, y: 60, r: 110, c: '#ffc890', a: 0.2 }]); motes(g, 1, 90, 90, 110, 80, 16, '#ffb090');
  }
  function curve2(g, c, x0, y0, x1, y1, w) { line(g, c, x0, y0, (x0 + x1) / 2 + 1, (y0 + y1) / 2, w); line(g, c, (x0 + x1) / 2 + 1, (y0 + y1) / 2, x1, y1, w); }
  function ending(res) { const lo = mk(W, H), g = lo.getContext('2d'), P = COOL; wall(g, 'hold-end', P, (q) => pipe(q, 88));
    const gy = 172; if (res === 'good') dawn(g); else if (res === 'close') shut(g);
    else { gore(g); light(g, '#2a2224', [{ x: 158, y: 90, len: 104, spread: 0.85, c: '#ffd2ae', a: 1 }, { x: 150, y: 150, r: 110, c: '#ffb49a', a: 0.65 }]); shine(g, [{ x: 158, y: 90, len: 104, spread: 0.85, c: '#ff9a78', a: 0.1 }]); motes(g, 2, 90, 96, 130, 70, 14, '#ffcfb8'); }
    vignette(g, 0.6); const c = mk(W * UP, 96 * UP), z = c.getContext('2d'); z.imageSmoothingEnabled = false; z.drawImage(lo, 0, 84, W, 96, 0, 0, c.width, c.height); return c; }

  // ───────── 규칙 ─────────
  // 매 장면 바뀌는 막대와 글자는 작은 캔버스에 그린다. 페이지 요소를 계속 고치면 실리태번이 채팅 전체를 다시 계산해 느려진다
  const gauge = (cls, w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; c.className = cls; c.setAttribute('aria-hidden', 'true'); c.getContext('2d'); return c; };
  function fill(cv, v, col) { const w = Math.round(cv.width * clamp(v)), key = w + col; if (cv.was === key) return; cv.was = key; const g = cv.getContext('2d'); g.fillStyle = '#2a1409'; g.fillRect(0, 0, cv.width, cv.height); g.fillStyle = col; g.fillRect(0, 0, w, cv.height); }
  const text = (e, t) => { if (e.was !== t) { e.was = t; e.textContent = t; } };
  const mark = (e, cls, v) => { const k = '_' + cls; if (e[k] !== v) { e[k] = v; e.classList.toggle(cls, v); } };

  // 숨참기: 붉을 때 누르고 버티고, 지나가면 떼서 숨을 쉰다
  function hold(root, k, done) {
    const cv = canvas(); root.append(el('<p class="tcg-how">놈이 앞에 오면 <b>누르고 버티고</b>, 지나가면 <b>떼서 숨을 쉬세요.</b></p>'), cv, el('<div class="tcg-hud"><span class="tcg-say">조용하다</span></div>'), el('<button type="button" class="tcg-big">숨 참기 (누르고 있기)</button>'));
    const say = root.querySelector('.tcg-say'), bar = gauge('tcg-bar', 400, 10), btn = root.querySelector('.tcg-big'); say.after(bar);
    const waves = []; let t = 1.6; for (let i = 0; i < 3; i++) { const len = rnd(1.5, 2.1) * (0.85 + 0.15 * k); waves.push([t, t + len]); t += len + rnd(1.3, 1.9) / k; }
    const end = waves[2][1] + 0.7; let phase = '', on = false, breath = 1, exposed = 0, last = 0, t0 = 0;
    const press = (v) => (e) => { e.preventDefault(); on = v; btn.classList.toggle('on', v); };
    btn.addEventListener('pointerdown', (e) => { press(true)(e); try { btn.setPointerCapture(e.pointerId); } catch { /* 없는 포인터면 무시 */ } }); for (const n of ['pointerup', 'pointercancel']) btn.addEventListener(n, press(false));
    btn.addEventListener('contextmenu', e => e.preventDefault());
    const key = (v) => (e) => { if (e.code === 'Space' && !e.repeat) press(v)(e); };
    return { get phase() { return phase; }, get breath() { return breath; }, keydown: key(true), keyup: key(false), tick(now) {
      if (!t0) { t0 = last = now; } const dt = Math.min(0.05, (now - last) / 1000); t0 += now - last - dt * 1000; const s = (now - t0) / 1000; last = now;
      const w = waves.find(v => s >= v[0] - 0.55 && s <= v[1] + 0.6), near = !!w && s >= w[0] && s <= w[1], soon = !!w && s < w[0];
      breath = clamp(breath + (on ? -0.3 : 0.75) * dt); const heard = near && (!on || breath <= 0); if (heard) exposed += dt;
      phase = near ? 'near' : soon ? 'soon' : ''; text(say, heard ? '들렸다' : near ? '바로 앞에 있다' : soon ? '온다' : '멀어졌다');
      fill(bar, breath, breath < 0.25 ? '#ff4b3a' : '#5cff9d');
      paint(cv, '숨참기', { t: s, near, x: !w ? 0 : near ? 1 : soon ? clamp((s - w[0] + 0.55) / 0.55) : clamp(1 - (s - w[1]) / 0.6), on, breath, heard });
      if (s > end) done(exposed < 0.45 ? 'good' : exposed < 1.3 ? 'close' : 'bad');
    } };
  }

  // 질주: 세 갈래 통로에서 상자를 피한다
  function run(root, k, done) {
    const cv = canvas(); root.append(el('<p class="tcg-how"><b>왼쪽 / 오른쪽</b>으로 상자를 피해 달리세요.</p>'), cv, el('<div class="tcg-two"><button type="button" data-d="-1">◀ 왼쪽</button><button type="button" data-d="1">오른쪽 ▶</button></div>'));
    let lane = 1, x = 1, hits = 0, flash = 0, last = 0, t0 = 0, free = 1; const speed = 0.62 * (0.8 + 0.2 * k), rows = [];
    for (let i = 0; i < 11; i++) { free = clamp(free + [-1, 0, 1][Math.floor(rnd(0, 3))], 0, 2); const blocks = [0, 1, 2].filter(l => l !== free); if (Math.random() < 0.35 / k) blocks.splice(Math.floor(rnd(0, 2)), 1); rows.push({ at: 1.3 + i * 0.82 / (0.85 + 0.15 * k), blocks, hit: false, p: 0 }); }
    const move = (d) => { lane = clamp(lane + d, 0, 2); };
    root.querySelectorAll('.tcg-two button').forEach(b => b.addEventListener('pointerdown', (e) => { e.preventDefault(); move(+b.dataset.d); }));
    return { rows, get lane() { return lane; }, keydown(e) { if (e.code === 'ArrowLeft') { e.preventDefault(); move(-1); } if (e.code === 'ArrowRight') { e.preventDefault(); move(1); } }, tick(now) {
      if (!t0) { t0 = last = now; } const s = (now - t0) / 1000, dt = Math.min(0.05, (now - last) / 1000); last = now; x += (lane - x) * Math.min(1, dt * 16); flash = Math.max(0, flash - dt * 3);
      for (const r of rows) { r.p = 1 - (r.at - s) * speed; if (!r.hit && r.p >= 0.98) { r.hit = true; if (r.blocks.includes(lane)) { hits++; flash = 1; } } }
      paint(cv, '질주', { t: s, x, lean: (lane - x) * 1.4, rows, hits: Math.min(5, hits), flash });
      if (s > rows.at(-1).at + 0.5) done(hits <= 1 ? 'good' : hits <= 3 ? 'close' : 'bad');
    } };
  }

  // 문코드: 잠깐 보인 코드를 기억해서 친다
  function code(root, k, done) {
    const KEYS = ['B', 'D', 'F', 'K', '2', '5', '7', '9', '△']; const n = k > 1.1 ? 5 : k < 1 ? 3 : 4, cv = canvas();
    const ans = Array.from({ length: n }, () => KEYS[Math.floor(rnd(0, 9))]), limit = 9 / k; let typed = 0, miss = 0, left = limit, shown = 1.5 / k + 0.5, last = 0, t0 = 0, bad = 0, over = '', at = 0;
    root.append(el('<p class="tcg-how">무전으로 들린 코드를 <b>기억했다가</b> 그대로 누르세요.</p>'), cv, el('<div class="tcg-code"></div>'), el(`<div class="tcg-pad">${KEYS.map(c => `<button type="button" data-c="${c}">${c}</button>`).join('')}</div>`));
    const out = root.querySelector('.tcg-code'), pad = root.querySelector('.tcg-pad');
    const put = (c) => { if (shown > 0 || over) return; if (ans[typed] === c) typed++; else { miss++; typed = 0; bad = 0.3; } };
    pad.addEventListener('pointerdown', (e) => { const b = e.target.closest('button'); if (b) { e.preventDefault(); put(b.dataset.c); } });
    return { ans, get open() { return shown <= 0 && !over; }, get typed() { return typed; }, keydown(e) { const c = e.key.toUpperCase(); if (KEYS.includes(c)) { e.preventDefault(); put(c); } }, tick(now) {
      if (!t0) { t0 = last = now; } const dt = Math.min(0.05, (now - last) / 1000), s = (now - t0) / 1000; last = now; bad = Math.max(0, bad - dt);
      if (shown > 0) { shown -= dt; text(out, ans.join(' ')); mark(pad, 'off', true); }
      else { mark(pad, 'off', false); text(out, ans.map((c, i) => i < typed ? c : '_').join(' ')); if (!over) { left -= dt; if (typed === n) { over = miss ? 'close' : 'good'; at = s; } else if (left <= 0 || miss >= 3) { over = 'bad'; at = s; } } }
      mark(out, 'no', bad > 0); const q = over ? clamp((s - at) / 0.45) : 0;
      paint(cv, '문코드', { t: s, left: over === 'bad' ? 0 : clamp(left / limit), typed, n, bad: bad > 0 || over === 'bad', open: over && over !== 'bad' ? q : 0 });
      if (over && s - at > 0.7) done(over);
    } };
  }

  // 타격: 바늘이 밝은 칸에 올 때 친다. 세 번
  function hit(root, k, done) {
    const cv = canvas(); root.append(el('<p class="tcg-how">바늘이 <b>밝은 칸</b>에 왔을 때 휘두르세요. 세 번이에요.</p>'), cv, gauge('tcg-swing', 600, 44), el('<div class="tcg-pips"><s></s><s></s><s></s></div>'), el('<button type="button" class="tcg-big">휘두른다</button>'));
    const sw = root.querySelector('.tcg-swing'), pips = root.querySelectorAll('s'); let n = 0, ok = 0, pos = 0, t0 = 0, c = 0.5, w = 0, at = 0, res = '';
    const place = () => { w = [0.3, 0.26, 0.22][n] / k; c = rnd(0.25, 0.75); }; place();
    const needle = () => { const g = sw.getContext('2d'); g.fillStyle = '#2a1409'; g.fillRect(0, 0, 600, 44); g.fillStyle = '#ffc94a'; g.fillRect((c - w / 2) * 600, 0, w * 600, 44); g.fillStyle = '#fff'; g.fillRect(clamp(pos) * 592, 0, 8, 44); };
    let from = 0, since = 0; // 휘두른 뒤에는 바늘이 멈춘 자리에서 이어서 움직인다
    const where = (now) => { const p = (from + Math.max(0, now - since) / 1000 * (0.75 + 0.15 * n) * k) % 2; return p < 1 ? p : 2 - p; }; // 누른 순간과 그 직전(0.07초)까지 본다. 화면이 조금 밀려도 눈에 보인 대로 맞는다
    const strike = (e) => { e?.preventDefault(); if (at || n > 2 || !t0) return; const at0 = performance.now(); res = [0, 35, 70].some(d => Math.abs(where(at0 - d) - c) <= w / 2 + 0.012) ? 'ok' : 'no'; pos = where(at0); if (res === 'ok') ok++; pips[n].className = res; n++; at = performance.now(); };
    root.querySelector('.tcg-big').addEventListener('pointerdown', strike);
    return { get off() { return at || n > 2 || !t0 ? null : Math.abs(where(performance.now()) - c); }, keydown(e) { if (e.code === 'Space' && !e.repeat) strike(e); }, tick(now) {
      if (!t0) t0 = since = now; const s = (now - t0) / 1000, q = at ? clamp((now - at) / 560) : 0;
      paint(cv, '타격', { t: s, swing: q, res: at ? res : '', n, down: n > 2 && ok === 3 && q > 0.45 });
      if (at) { if (now - at < (n > 2 ? 950 : 560)) return; at = 0; if (n > 2) return done(ok === 3 ? 'good' : ok >= 1 ? 'close' : 'bad'); from = pos; since = now; place(); }
      pos = where(now); needle(); if (s > 25) done('bad');
    } };
  }

  // 벨: 울릴수록 매입가가 오르지만, 언제 깨어날지 모른다
  function bell(root, k, done) {
    const cv = canvas('tcg-cv tcg-tap'); root.append(el('<p class="tcg-how">울릴 때마다 매입가 <b>+5%</b>. 너무 울리면 <b>깨어나요.</b></p>'), cv, el('<div class="tcg-hud"><strong>+0%</strong><span class="tcg-say">아무 소리도 없다</span></div>'), el('<div class="tcg-two"><button type="button" data-a="ring">벨을 울린다</button><button type="button" data-a="stop">손을 뗀다</button></div>'));
    const say = root.querySelector('.tcg-say'), pct = root.querySelector('strong'); let n = 0, at = -1e9, woke = 0, t0 = 0; const RISK = [0.04, 0.1, 0.18, 0.28, 0.4, 0.52, 0.65]; // n번째로 울릴 때 깨어날 확률
    const LINES = ['아무 소리도 없다', '먼지가 조금 움직였다', '뭔가 자세를 고쳐 앉는다', '저울이 저절로 기운다', '숨소리가 들린다', '카운터가 따뜻해졌다', '바로 뒤에 있다'];
    const ringIt = (e) => { e?.preventDefault(); if (woke) return; n++; at = performance.now(); if (Math.random() < Math.min(0.9, (RISK[n - 1] ?? 0.75) * k)) { woke = at + 260; say.textContent = '깨어났다'; return; } pct.textContent = `+${n * 5}%`; say.textContent = LINES[Math.min(6, n)]; };
    cv.addEventListener('pointerdown', ringIt); root.querySelector('[data-a=ring]').addEventListener('pointerdown', ringIt);
    root.querySelector('[data-a=ring]').addEventListener('click', (e) => { if (e.detail === 0) ringIt(e); }); // 키보드·보조기기로 눌렀을 때
    root.querySelector('[data-a=stop]').addEventListener('click', () => { if (!woke) done(n ? 'good' : 'close', n ? `매입가를 ${n * 5}% 올렸다.` : '벨을 울리지 않았다.'); });
    return { tick(now) { if (!t0) t0 = now; const q = woke ? clamp((now - woke) / 420) : 0; paint(cv, '벨', { t: (now - t0) / 1000, n, since: (now - at) / 1000, wake: q }); if (woke && now - woke > 850) done('bad', '카운터 너머의 무언가를 깨웠다.'); } };
  }

  // 무전: 다이얼을 돌려 레이 목소리를 찾고, 놓치지 않게 붙들고 있는다
  function radio(root, k, done) {
    const cv = canvas(); root.append(el('<p class="tcg-how">다이얼을 돌려 <b>파형이 또렷한 곳</b>을 찾고 그대로 버티세요.</p>'), cv, gauge('tcg-air', 720, 88), el('<input type="range" class="tcg-dial" min="0" max="1000" value="500" aria-label="주파수">'));
    const dial = root.querySelector('input'), air = root.querySelector('.tcg-air'), TXT = ['신입, 들려? 나야, 레이.', '왼쪽 문이야. 왼쪽. 뛰지 말고.', '네 뒤에 있는 거, 보지 마.', '숨소리 들린다. 계속 말해 줘.'][Math.floor(rnd(0, 4))];
    let goal = rnd(0.08, 0.92), lock = 0, t0 = 0, last = 0, moved = false; if (Math.abs(goal - 0.5) < 0.18) goal = goal < 0.5 ? goal - 0.2 : goal + 0.2; goal = clamp(goal, 0.05, 0.95); dial.value = 500; const wide = 0.075 / k, limit = 18 / (0.6 + 0.4 * k), drift = rnd(-1, 1) > 0 ? 1 : -1;
    const step = (d) => { dial.value = clamp(+dial.value + d, 0, 1000); };
    return { get goal() { return goal; }, keydown(e) { if (e.code === 'ArrowLeft') { e.preventDefault(); step(-12); } if (e.code === 'ArrowRight') { e.preventDefault(); step(12); } }, tick(now) {
      if (!t0) t0 = last = now; const s = (now - t0) / 1000, dt = Math.min(0.05, (now - last) / 1000); last = now; if (lock > 0.5 && !moved) { moved = true; } if (moved) { goal += drift * 0.018 * k * dt; if (goal < 0.04 || goal > 0.96) goal = clamp(goal, 0.04, 0.96); }
      const d = Math.abs(dial.value / 1000 - goal), sig = clamp(1.25 - d / wide / 1.6), on = d < wide; lock = clamp(lock + (on ? dt / 2.6 : -dt / 4)); const msg = [...TXT].map((c, i) => c === ' ' ? ' ' : ((i * 7.3 + Math.floor(s * 9)) % 10) / 10 < sig ? c : '░▒▓'[(i + Math.floor(s * 12)) % 3]).join('');
      if (air.was !== msg + on) { air.was = msg + on; const g = air.getContext('2d'); g.fillStyle = '#04170c'; g.fillRect(0, 0, 720, 88); g.fillStyle = on ? '#b8ffd8' : '#3f9a68'; g.font = "30px Galmuri11, DungGeunMo, sans-serif"; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(msg, 360, 46, 690); }
      paint(cv, '무전', { t: s, dial: dial.value / 1000, sig, lock, left: clamp(1 - s / limit) }); if (lock >= 1) done(s < limit * 0.6 ? 'good' : 'close'); else if (s > limit) done('bad');
    } };
  }

  // 적재: 흔들리는 고철을 떨어뜨려 쌓는다. 더 쌓을지 이륙할지는 욕심에 달렸다
  function stack(root, k, done) {
    const cv = canvas('tcg-cv tcg-tap'); root.append(el('<p class="tcg-how">때맞춰 <b>떨어뜨려</b> 쌓으세요. 무너지기 전에, <b>자정 전에</b> 이륙!</p>'), cv, el('<div class="tcg-hud"><strong>0개</strong><span class="tcg-say">5개부터 넉넉하다</span></div>'), el('<div class="tcg-two"><button type="button" data-a="drop">떨어뜨린다</button><button type="button" data-a="go">이륙한다</button></div>'));
    const num = root.querySelector('strong'), say = root.querySelector('.tcg-say'), pile = []; let w = 84, t0 = 0, since = 0, fall = null, last = 0, over = 0, res = '', extra = ''; const limit = 24 / (0.6 + 0.4 * k);
    const at = (now) => 92 + Math.sin((now - since) / 1000 * (1.25 + pile.length * 0.15) * k + 1.2) * 58; const finish = (r, x) => { if (!over) { over = performance.now(); res = r; extra = x; } };
    const drop = (e) => { e?.preventDefault(); if (fall || over || !t0) return; fall = { x: at(performance.now()), w, y: 158 - pile.length * 17 - 26, v: 0, rot: 0, vx: 0, dead: false }; };
    const go = () => { if (over || fall) return; const n = pile.length; finish(n >= 5 ? 'good' : n >= 2 ? 'close' : 'bad', n >= 5 ? `고철 ${n}개를 실었다.` : n ? `고철 ${n}개만 실었다.` : '빈손으로 이륙했다.'); };
    cv.addEventListener('pointerdown', drop); root.querySelector('[data-a=drop]').addEventListener('pointerdown', drop); root.querySelector('[data-a=go]').addEventListener('click', go);
    return { get aim() { return !fall && !over && t0 ? at(performance.now()) - (pile.at(-1)?.x ?? 92) : null; }, get count() { return pile.length; }, keydown(e) { if (e.code === 'Space' && !e.repeat) drop(e); }, tick(now) {
      if (!t0) t0 = since = last = now; const s = (now - t0) / 1000, dt = Math.min(0.05, (now - last) / 1000); last = now;
      if (fall) { fall.v += 620 * dt; fall.y += fall.v * dt; fall.x += fall.vx * dt; if (fall.dead) { fall.rot += fall.vx * 0.05 * dt; if (fall.y > 300) fall = null; } else { const top = 158 - pile.length * 17; if (fall.y >= top) { const u = pile.at(-1) || { x: 92, w: 116 }, a = Math.max(fall.x - fall.w / 2, u.x - u.w / 2), b = Math.min(fall.x + fall.w / 2, u.x + u.w / 2), keep = b - a; if (keep > fall.w * 0.45) { const near = Math.abs(fall.x - u.x) < 3.5; pile.push({ x: near && pile.length ? u.x : fall.x, w: fall.w }); if (!near && pile.length > 1) w = Math.max(52, w - (fall.w - keep) * 0.5); fall = null; since = now; num.textContent = `${pile.length}개`; say.textContent = near && pile.length > 1 ? '딱 맞았다' : pile.length >= 5 ? '더 실을까, 뜰까' : '5개부터 넉넉하다'; } else { fall.dead = true; fall.vx = fall.x < u.x ? -50 : 50; fall.v = 40; const lose = Math.ceil(pile.length / 2), n = pile.length - lose; pile.length = n; num.textContent = `${n}개`; say.textContent = '무너졌다'; finish(n >= 2 ? 'close' : 'bad', n ? `무너져서 고철 ${n}개만 건졌다.` : '고철을 전부 쏟았다.'); } } } }
      if (!over && s > limit) { const n = Math.floor(pile.length / 2); finish(n ? 'close' : 'bad', n ? `자정에 쫓겨 고철 ${n}개만 실었다.` : '자정에 쫓겨 빈손으로 이륙했다.'); }
      paint(cv, '적재', { t: s, pile, cur: fall || over ? null : { x: at(now), w }, fall, left: clamp(1 - s / limit) }); if (over && now - over > 900) done(res, extra);
    } };
  }

  // 응급: 고리가 가운데로 줄어드는 박자에 맞춰 가슴을 누른다
  function aid(root, k, done) {
    const cv = canvas('tcg-cv tcg-tap'); root.append(el('<p class="tcg-how">노란 고리가 <b>하얀 원에 겹칠 때</b> 누르세요. 열 번이에요.</p>'), cv, el('<div class="tcg-hud"><span class="tcg-say">맥이 없다</span></div>'), el('<button type="button" class="tcg-big">누른다</button>'));
    const say = root.querySelector('.tcg-say'), bar = gauge('tcg-bar', 400, 10), gap = 0.72 / (0.75 + 0.25 * k), N = 10, win = 0.17 / (0.8 + 0.2 * k); let t0 = 0, pressAt = -9, ok = 0, flash = 0, used = new Set(), life = 0.1, missed = 0; say.after(bar); fill(bar, 0.1, '#ffc94a');
    const time = (now) => (now - t0) / 1000 - 1.6; // 첫 박은 1.6초 뒤
    const press = (e) => { e?.preventDefault(); if (!t0) return; const now = performance.now(), s = time(now), hits = [0, 0.05].map(d => Math.round((s - d) / gap)).filter((i, j) => i >= 0 && i < N && !used.has(i) && Math.abs(s - [0, 0.05][j] - i * gap) < win); pressAt = now; if (s > (N - 1) * gap + win) return; if (hits.length) { used.add(hits[0]); ok++; life = clamp(life + 0.1); flash = 1.9; say.textContent = '맞았다'; } else { life = clamp(life - 0.05); flash = 0.9; say.textContent = '박자가 어긋났다'; } fill(bar, life, '#ffc94a'); };
    cv.addEventListener('pointerdown', press); root.querySelector('.tcg-big').addEventListener('pointerdown', press);
    return { get wait() { const s = time(performance.now()), i = Math.max(0, Math.ceil(s / gap)); return i < N ? i * gap - s : null; }, keydown(e) { if (e.code === 'Space' && !e.repeat) press(e); }, tick(now) {
      if (!t0) t0 = now; const s = time(now); while (missed < N && s > missed * gap + win) { if (!used.has(missed)) { life = clamp(life - 0.06); say.textContent = '놓쳤다'; fill(bar, life, '#ffc94a'); } missed++; } flash = flash > 1 ? Math.max(1, flash - 0.05) : Math.max(0, flash - 0.05); if (flash === 1) flash = 0; const nx = Math.max(0, Math.ceil(s / gap)), beat = nx < N ? clamp((nx * gap - s) / gap, 0, 1) : 1;
      paint(cv, '응급', { t: (now - t0) / 1000, beat, press: (now - pressAt) / 1000, life, flash, rate: 1 / gap }); if (s > (N - 1) * gap + 0.9) done(ok >= 8 ? 'good' : ok >= 5 ? 'close' : 'bad', ok >= 8 ? '멈춘 심장을 다시 뛰게 했다.' : ok >= 5 ? '가까스로 숨을 돌려놓았다.' : '끝내 숨을 돌려놓지 못했다.');
    } };
  }

  // 안내: 레이더만 보고 크루를 출구로 보낸다. 붉은 점은 훑고 지나갈 때만 보인다
  function guide(root, k, done) {
    const cv = canvas(); root.append(el('<p class="tcg-how">레이더의 <b>핀</b>을 출구로 보내세요. 붉은 점은 <b>훑고 지나갈 때만</b> 보여요.</p>'), cv, el('<div class="tcg-pad4"><button type="button" data-d="1" aria-label="위">▲</button><button type="button" data-d="8" aria-label="왼쪽">◀</button><button type="button" data-d="4" aria-label="아래">▼</button><button type="button" data-d="2" aria-label="오른쪽">▶</button></div>'));
    const C = 11, Rw = 7, M = Array.from({ length: Rw }, () => Array(C).fill(0)), DIR = { 1: [0, -1, 4], 2: [1, 0, 8], 4: [0, 1, 1], 8: [-1, 0, 2] }; const stackd = [[0, 3]], seenC = new Set(['0,3']);
    while (stackd.length) { const [x, y] = stackd.at(-1), o = [1, 2, 4, 8].filter(d => { const a = x + DIR[d][0], b = y + DIR[d][1]; return a >= 0 && b >= 0 && a < C && b < Rw && !seenC.has(a + ',' + b); }); if (!o.length) { stackd.pop(); continue; } const d = o[Math.floor(rnd(0, o.length))], a = x + DIR[d][0], b = y + DIR[d][1]; M[y][x] |= d; M[b][a] |= DIR[d][2]; seenC.add(a + ',' + b); stackd.push([a, b]); }
    for (let i = 0; i < 26; i++) { const x = Math.floor(rnd(0, C - 1)), y = Math.floor(rnd(0, Rw - 1)), d = Math.random() < 0.5 ? 2 : 4; M[y][x] |= d; M[y + DIR[d][1]][x + DIR[d][0]] |= DIR[d][2]; } // 막다른 길을 줄여 돌아갈 길을 만든다
    const me = [0, 3], show = [0, 3], goal = [C - 1, Math.floor(rnd(0, Rw))], foes = Array.from({ length: k > 1.1 ? 3 : k < 0.9 ? 1 : 2 }, (_, i) => { const p = [4 + i * 2 + Math.floor(rnd(0, 2)), i % 2 ? Math.floor(rnd(4, Rw)) : Math.floor(rnd(0, 3))]; return { p, s: [...p], from: 0, next: 1.4 + i * 0.3 }; }), limit = 30 / (0.7 + 0.3 * k); let t0 = 0, last = 0, over = 0, res = '', held = 0, stepAt = 0;
    const field = (from) => { const D = { [from]: 0 }, Q = [from.split(',').map(Number)]; for (const [x, y] of Q) for (const d of [1, 2, 4, 8]) if (M[y][x] & d) { const c = [x + DIR[d][0], y + DIR[d][1]], n = c.join(); if (!(n in D)) { D[n] = D[[x, y].join()] + 1; Q.push(c); } } return D; };
    const move = (d) => { if (over || !(M[me[1]][me[0]] & d)) return; me[0] += DIR[d][0]; me[1] += DIR[d][1]; };
    root.querySelectorAll('[data-d]').forEach(b => { b.addEventListener('pointerdown', (e) => { e.preventDefault(); held = +b.dataset.d; move(held); stepAt = performance.now() + 240; }); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(n, () => { held = 0; }); b.addEventListener('contextmenu', e => e.preventDefault()); });
    const KEY = { ArrowUp: 1, ArrowRight: 2, ArrowDown: 4, ArrowLeft: 8 };
    return { move, me, goal, foes, M, DIR, field, keydown(e) { if (KEY[e.code]) { e.preventDefault(); move(KEY[e.code]); } }, tick(now) {
      if (!t0) t0 = last = now; const s = (now - t0) / 1000, dt = Math.min(0.05, (now - last) / 1000); last = now; if (held && now > stepAt) { move(held); stepAt = now + 150; }
      if (!over) for (const f of foes) if (s > f.next) { f.next = s + 0.85 / k; const D = field(me.join()), o = [1, 2, 4, 8].filter(d => M[f.p[1]][f.p[0]] & d), dist = D[f.p.join()], back = DIR[f.from]?.[2]; let d; if (dist <= 3 && Math.random() < 0.75) d = o.reduce((a, b) => D[[f.p[0] + DIR[a][0], f.p[1] + DIR[a][1]].join()] <= D[[f.p[0] + DIR[b][0], f.p[1] + DIR[b][1]].join()] ? a : b); else { const p = o.filter(v => v !== back); d = (p.length ? p : o)[Math.floor(rnd(0, (p.length || o.length)))]; } f.p[0] += DIR[d][0]; f.p[1] += DIR[d][1]; f.from = d; }
      for (const [a, b] of [[show, me], ...foes.map(f => [f.s, f.p])]) for (const i of [0, 1]) a[i] += (b[i] - a[i]) * Math.min(1, dt * 14);
      if (!over && foes.some(f => Math.hypot(f.s[0] - show[0], f.s[1] - show[1]) < 0.55)) { over = now; res = 'bad'; } if (!over && me.join() === goal.join()) { over = now; res = s < limit * 0.62 ? 'good' : 'close'; } if (!over && s > limit) { over = now; res = 'bad'; }
      paint(cv, '안내', { t: s, map: M, cols: C, rows: Rw, me: show, goal, foes: foes.map(f => f.s), caught: over && res === 'bad' }); if (over && now - over > 750) done(res, res === 'bad' ? '크루의 신호를 놓쳤다.' : res === 'good' ? '크루를 무사히 빼냈다.' : '크루를 가까스로 빼냈다.');
    } };
  }

  const GAMES = {
    숨참기: { play: hold, about: '괴물이 지나갈 때까지 숨을 참아요', act: 'I hold my breath and stay completely still until it passes.' },
    질주: { play: run, about: '상자를 피해 출구까지 달려요', act: 'I run, and I do not look back.' },
    문코드: { play: code, about: '들린 코드를 외워서 문을 열어요', act: 'I punch the code into the panel.' },
    타격: { play: hit, about: '때를 맞춰 삽을 휘둘러요', act: 'I swing with everything I have.' },
    벨: { play: bell, about: '욕심만큼 벨을 울려 값을 올려요', act: 'I reach for the bell on the counter.' },
    무전: { play: radio, about: '잡음 속에서 레이 목소리를 찾아요', act: 'I turn the dial, looking for Ray under the static.' },
    적재: { play: stack, about: '무너지기 전까지 고철을 쌓아요', act: 'I load what I can before the lever goes down.' },
    응급: { play: aid, about: '박자에 맞춰 심장을 다시 뛰게 해요', act: 'I put both hands on his chest and push.' },
    안내: { play: guide, about: '레이더만 보고 핀을 빼내요', act: 'I guide him by the radar, one turn at a time.' },
  };
  const WORD = { good: '성공', close: '아슬아슬', bad: '실패' };
  const LINE = {
    숨참기: { good: '숨소리 하나 내지 않았다.', close: '들킬 뻔했지만 버텼다.', bad: '숨소리를 들켰다.' },
    질주: { good: '뒤돌아보지 않고 빠져나왔다.', close: '몇 번 부딪히며 빠져나왔다.', bad: '상자에 걸려 따라잡혔다.' },
    문코드: { good: '한 번에 문을 열었다.', close: '몇 번 틀린 끝에 문을 열었다.', bad: '끝내 문을 열지 못했다.' },
    타격: { good: '세 번 모두 맞혔다.', close: '몇 번 놓쳤지만 물러나게 했다.', bad: '제대로 맞히지 못했다.' },
    무전: { good: '잡음 속에서 레이를 찾아냈다.', close: '한참 헤매다 레이를 찾아냈다.', bad: '레이의 목소리를 놓쳤다.' },
  };
  const FACTOR = { 인턴: 0.8, 정규: 1, 야근: 1.25 };
  let live = null;

  const LABEL = {숨참기: '호흡통제', 질주: '긴급탈출', 문코드: '패스코드', 타격: '근접전투', 벨: '매입협상', 무전: '교신복구', 적재: '화물적재', 응급: '심폐소생', 안내: '원격유도'}, KEY = Object.fromEntries(Object.entries(LABEL).map(([a, b]) => [b, a])), key = (n) => KEY[n] || n, label = (n) => LABEL[key(n)] || n;
  function open(name, { note = '', mode = '정규', practice = false, onDone } = {}) {
    name = key(name); const shown = label(name), game = GAMES[name]; if (!game || live) return false;
    const wrap = el(`<div id="tc-game-wrap" role="dialog" aria-modal="true" aria-label="미니게임 ${shown}"><div class="tcg-card"><div class="tcg-head"><b>${shown}</b><span>${practice ? '연습 · ' : ''}${mode}</span><button type="button" aria-label="그만두기">✕</button></div><p class="tcg-note"></p><div class="tcg-body"></div></div></div>`);
    wrap.querySelector('.tcg-note').textContent = note; document.body.append(wrap);
    const body = wrap.querySelector('.tcg-body'); let raf = 0, cur = null, over = false;
    const kd = (e) => { if (e.code === 'Escape') { e.stopPropagation(); return close(); } cur?.keydown?.(e); }, ku = (e) => cur?.keyup?.(e);
    const close = () => { over = true; cancelAnimationFrame(raf); removeEventListener('keydown', kd, true); removeEventListener('keyup', ku, true); wrap.remove(); live = null; };
    addEventListener('keydown', kd, true); addEventListener('keyup', ku, true); live = { close, get cur() { return cur; } };
    wrap.querySelector('.tcg-head button').addEventListener('click', close);
    const finish = (res, extra) => { if (over) return; over = true; cancelAnimationFrame(raf); cur = null;
      const end = el(`<div class="tcg-end ${res}"><strong>${WORD[res]}</strong><p>${extra || LINE[name][res]}</p></div>`); end.prepend(ending(res));
      const b = el(`<button type="button" class="tcg-big">${practice ? '닫기' : '이야기로 돌아가기'}</button>`); body.replaceChildren(end, b);
      if (practice) { const again = el('<button type="button" class="tcg-again">한 번 더</button>'); again.addEventListener('click', () => { over = false; start(); }); body.append(again); }
      b.addEventListener('click', () => { close(); if (!practice) onDone?.({ name: shown, res, word: WORD[res], extra, text: `${game.act} (미니게임 ${shown}: ${WORD[res]}${extra ? ', ' + extra.replace(/\.$/, '') : ''})` }); }); setTimeout(() => b.focus(), 350); };
    const start = () => { body.replaceChildren(); cur = game.play(body, FACTOR[mode] || 1, finish); const loop = (now) => { if (over) return; cur?.tick(now); if (!over) raf = requestAnimationFrame(loop); }; raf = requestAnimationFrame(loop); };
    const go = el('<button type="button" class="tcg-big tcg-start">시작</button>'), pic = thumb(name); pic.className = 'tcg-cv'; body.append(pic, el(`<p class="tcg-how">${game.about}.</p>`), go); go.addEventListener('click', start); go.focus();
    return true;
  }
  globalThis.TheCompanyGames = { open, thumb: (n) => thumb(key(n)), names: Object.keys(GAMES).map(label), key, label, about: (n) => GAMES[key(n)]?.about || '', act: (n) => GAMES[key(n)]?.act || '', close: () => live?.close(), get live() { return live; }, paint: (c, n, s, m) => paint(c, key(n), s, m) };
})();
