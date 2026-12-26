// Keys: where every key is, and how the camera picture maps onto them.
// Flat keyboard space: x in white-key widths from C-1 (MIDI 0), y from 0 (back edge) to 6.4 (front edge).
const WI = [0, .5, 1, 1.5, 2, 3, 3.5, 4, 4.5, 5, 5.5, 6], OFF = { 1: -.1, 3: .1, 6: -.13, 8: 0, 10: .13 }, KD = 6.4, KB = 4.1, BW = .56;
const kx = p => 7 * Math.floor(p / 12) + (isBlack(p) ? WI[p % 12] + .5 + OFF[p % 12] : WI[p % 12] + .5);   // key centre
const keyRect = p => isBlack(p) ? [kx(p) - BW / 2, 0, BW, KB] : [kx(p) - .5, 0, 1, KD];
const REF = 7 * 4, REFW = 14;            // the camera is matched on the two octaves C3..B4 around middle C

function homography(src, dst) {          // 4 points -> row-major 3x3
  const A = [];
  src.forEach(([x, y], i) => { const [u, v] = dst[i]; A.push([x, y, 1, 0, 0, 0, -u * x, -u * y, u], [0, 0, 0, x, y, 1, -v * x, -v * y, v]); });
  for (let c = 0; c < 8; c++) { let p = c; for (let r = c; r < 8; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r; [A[c], A[p]] = [A[p], A[c]]; const d = A[c][c] || 1e-9; for (let k = c; k < 9; k++) A[c][k] /= d; for (let r = 0; r < 8; r++) if (r !== c) { const f = A[r][c]; for (let k = c; k < 9; k++) A[r][k] -= f * A[c][k]; } }
  return [...A.map(r => r[8]), 1];
}
const apply = (H, x, y) => { const w = H[6] * x + H[7] * y + H[8]; return [(H[0] * x + H[1] * y + H[2]) / w, (H[3] * x + H[4] * y + H[5]) / w, w]; };
const FLAT = [[REF, 0], [REF + REFW, 0], [REF + REFW, KD], [REF, KD]];

// Finder: slides a black/white key pattern over the picture until it fits. q = 4 corners in raw picture coordinates (0..1).
const Finder = (() => {
  const pts = [];                        // [x, y, +1 white / -1 black]
  for (let p = 48; p < 72; p++) if (isBlack(p)) { for (const y of [.7, 1.8, 2.8, 3.8]) pts.push([kx(p), y, -1], [kx(p) - .2, y, -1], [kx(p) + .2, y, -1]); pts.push([kx(p), 4.45, 1], [kx(p), .2, -1]); for (const y of [1.2, 3.7]) for (const d of [-.36, .36]) pts.push([kx(p) + d, y, 1]); }
    else { pts.push([kx(p), 6.15, 1], [kx(p), 5.3, 1], [kx(p) - .25, 4.6, 1], [kx(p) + .25, 4.6, 1]); }
  for (const p of [50, 55, 57, 62, 67, 69]) pts.push([kx(p), 1.5, 1], [kx(p), 3, 1]);
  for (const x of [REF + 3, REF + 7, REF + 10]) for (const y of [1.5, 3]) pts.push([x - .3, y, 1], [x + .3, y, 1]);
  for (let i = pts.length - 1, r = 7; i > 0; i--) { r = r * 16807 % 2147483647; const j = r % (i + 1);[pts[i], pts[j]] = [pts[j], pts[i]]; }   // any slice of the list is a fair sample
  const flats = pts.map(p => [p[0] - REF, p[1]]);
  let W = 0, H = 0, g = null, sharp = null, soft = null; const c = document.createElement('canvas'), x2 = c.getContext('2d', { willReadFrequently: true });
  function grab(v) { W = 480; H = Math.round(480 * v.videoHeight / v.videoWidth) || 180; c.width = W; c.height = H; x2.drawImage(v, 0, 0, W, H); const d = x2.getImageData(0, 0, W, H).data; g = new Uint8Array(W * H); for (let i = 0; i < g.length; i++) g[i] = d[i * 4] * .3 + d[i * 4 + 1] * .59 + d[i * 4 + 2] * .11; sharp = g; soft = blur(blur(g, 1, W, H, 4), W, H, W, 4); }
  function blur(a, st, n, m, r) { const o = new Uint8Array(a.length), hop = st === 1 ? W : 1; for (let j = 0; j < m; j++) { const b = j * hop; let s = 0; for (let i = -r; i <= r; i++) s += a[b + clampI(i, n) * st]; for (let i = 0; i < n; i++) { o[b + i * st] = s / (2 * r + 1); s += a[b + clampI(i + r + 1, n) * st] - a[b + clampI(i - r, n) * st]; } } return o; }
  const clampI = (i, n) => i < 0 ? 0 : i >= n ? n - 1 : i;
  function score(q, step = 1) {
    const M = homography([[0, 0], [REFW, 0], [REFW, KD], [0, KD]], q); let n = 0, m = 0, s = 0, ss = 0, si = 0, sI = 0, out = 0;
    for (let i = 0; i < pts.length; i += step) { const [u, v, w] = apply(M, flats[i][0], flats[i][1]); if (w <= 0 || u < 0 || v < 0 || u >= 1 || v >= 1) { out++; continue; } const I = g[(v * H | 0) * W + (u * W | 0)], k = pts[i][2]; n++; m += k; s += I; ss += I * I; sI += k * I; si += k * k; }
    if (out > n * .3) return -1; const vs = ss - s * s / n, vk = si - m * m / n; return vs < n * 60 ? 0 : (sI - m * s / n) / Math.sqrt(vs * vk) - out * .004;
  }
  function refine(q, s0 = .02) {
    q = q.map(p => [...p]); let best = score(q);
    const moves = [[1, 1, 1, 1, 0], [1, 1, 1, 1, 1], [1, 1, 0, 0, 1], [0, 0, 1, 1, 1], [-1, 1, 1, -1, 0], [-1, 1, 0, 0, 0], [0, 0, 1, -1, 0], [-1, 1, 1, -1, 1], [1, 0, 0, 1, 0], [0, 1, 1, 0, 0], [1, 1, 0, 0, 0], [0, 0, 1, 1, 0], [-1, 1, -.5, .5, 0], [-.5, .5, -1, 1, 0], [-1, 1, -1, 1, 1], [1, 0, 0, 0, 0], [0, 1, 0, 0, 0], [0, 0, 1, 0, 0], [0, 0, 0, 1, 0], [1, 0, 0, 0, 1], [0, 1, 0, 0, 1], [0, 0, 1, 0, 1], [0, 0, 0, 1, 1]];
    for (const s1 of [s0, s0 / 2, s0 / 3]) for (let s = s1; s > .0007; s *= .6) for (let r = 0; r < 4; r++) { let moved = false; for (const mv of moves) for (const d of [s, -s]) { const t = q.map((p, i) => mv[4] ? [p[0], p[1] + mv[i] * d] : [p[0] + mv[i] * d, p[1]]), v = score(t); if (v > best + 1e-5) { best = v; q = t; moved = true; } } if (!moved) break; }
    return { q, s: best };
  }
  function find() {                      // no idea yet: try everything coarse, then polish the best few
    g = soft; let best = null;
    for (const r of [0, 1]) {
      const top = [], used = [];
      for (let w = .4; w < 1.2; w *= 1.09) for (let cx = .32; cx <= .68; cx += .024) for (let y = -.02; y < .7; y += .08) for (const h of [.2, .3, .42, .56]) for (const tp of [.8, 1, 1.22]) for (const sl of [-.035, 0, .035]) {
        if (y + h > 1.12) continue; const a = w / 2, b = a * tp; let q = [[cx - a, y - sl], [cx + a, y + sl], [cx + b, y + h + sl], [cx - b, y + h - sl]]; if (r) q = q.map(p => [1 - p[0], 1 - p[1]]);
        const s = score(q, 6); if (s > .3) top.push([s, q]);
      }
      top.sort((a, b) => b[0] - a[0]);
      for (const [, q] of top) {
        const k = [q[0][0], q[1][0], q[0][1], q[2][1]]; if (used.some(u => u.every((v, i) => Math.abs(v - k[i]) < .05))) continue; used.push(k);
        g = soft; const f0 = refine(q, .03); if (f0.s < .6 && used.length < 10) continue; g = sharp; const f = refine(f0.q); f.r = r; f.v = f.s - Math.abs((f.q[0][0] + f.q[1][0]) / 2 - .5) * .12; if (!best || f.v > best.v) best = f; if (used.length >= 10 || best.s > .95) break;
      }
      if (best && best.s > .95) break;
    }
    g = sharp; return best;
  }
  return { grab, score, refine, find };
})();

// Paints the live keyboard, flattened, on a WebGL canvas.
class Warp {
  constructor(cv) {
    this.cv = cv; const g = this.g = cv.getContext('webgl', { alpha: true, premultipliedAlpha: true }); if (!g) return;
    const sh = (t, s) => { const o = g.createShader(t); g.shaderSource(o, s); g.compileShader(o); return o; }, P = this.P = g.createProgram();
    g.attachShader(P, sh(g.VERTEX_SHADER, 'attribute vec2 a;uniform vec4 r;uniform vec4 f;varying vec2 k;void main(){k=f.xy+a*f.zw;gl_Position=vec4((r.x+a.x*r.z)*2.-1.,1.-(r.y+a.y*r.w)*2.,0,1);}'));
    g.attachShader(P, sh(g.FRAGMENT_SHADER, 'precision highp float;varying vec2 k;uniform mat3 H;uniform sampler2D t;void main(){vec3 p=H*vec3(k,1.);vec2 u=p.xy/p.z;if(p.z<=0.||u.x<0.||u.y<0.||u.x>1.||u.y>1.)discard;vec2 e=min(u,1.-u);float a=smoothstep(0.,.02,min(e.x,e.y));gl_FragColor=vec4(texture2D(t,u).rgb*a,a);}'));
    g.linkProgram(P); g.useProgram(P); g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), g.STATIC_DRAW);
    const a = g.getAttribLocation(P, 'a'); g.enableVertexAttribArray(a); g.vertexAttribPointer(a, 2, g.FLOAT, false, 0, 0);
    g.bindTexture(g.TEXTURE_2D, g.createTexture()); for (const [k, v] of [[g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE], [g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR]]) g.texParameteri(g.TEXTURE_2D, k, v);
    this.u = n => g.getUniformLocation(P, n);
  }
  draw(video, H, rect, flat) {           // rect: x,y,w,h as 0..1 of the canvas; flat: x,y,w,h in key space
    const g = this.g; if (!g) return; g.viewport(0, 0, this.cv.width, this.cv.height); g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT); if (!H || !video || video.readyState < 2) return;
    // keep w positive inside the keyboard
    const s = apply(H, REF + 7, 3)[2] < 0 ? -1 : 1, h = H.map(v => v * s);
    g.texImage2D(g.TEXTURE_2D, 0, g.RGB, g.RGB, g.UNSIGNED_BYTE, video);
    g.uniform4f(this.u('r'), ...rect); g.uniform4f(this.u('f'), ...flat); g.uniformMatrix3fv(this.u('H'), false, [h[0], h[3], h[6], h[1], h[4], h[7], h[2], h[5], h[8]]); g.drawArrays(g.TRIANGLE_STRIP, 0, 4);
  }
}
