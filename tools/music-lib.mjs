// Shared measuring helpers for tools/music-check.mjs and tools/music-stems.mjs (nobody listens here: these are numbers).
export const SR = 48000;
export function fft(re, im) { const n = re.length; for (let i = 1, j = 0; i < n; i++) { let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } } for (let len = 2; len <= n; len <<= 1) { const ang = -2 * Math.PI / len, wr = Math.cos(ang), wi = Math.sin(ang); for (let i = 0; i < n; i += len) { let cr = 1, ci = 0; for (let k = 0; k < len / 2; k++) { const a = i + k, c = i + k + len / 2, tr = re[c] * cr - im[c] * ci, ti = re[c] * ci + im[c] * cr; re[c] = re[a] - tr; im[c] = im[a] - ti; re[a] += tr; im[a] += ti; const nr = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = nr; } } } }
/** ITU-R BS.1770 K-weighting (the two filters for 48 kHz) then the mean square of both ears: a loudness number that, unlike the plain rms, counts the low end less. LUFS, not gated. */
export function lufs(m, N) {
  const biq = (x, b, a) => { const y = new Float64Array(x.length); let x1 = 0, x2 = 0, y1 = 0, y2 = 0; for (let i = 0; i < x.length; i++) { const v = b[0] * x[i] + b[1] * x1 + b[2] * x2 - a[1] * y1 - a[2] * y2; x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v; } return y; };
  let q = 0; for (let c = 0; c < 2; c++) { const x = new Float64Array(N); for (let i = 0; i < N; i++) x[i] = m[i * 2 + c]; const y = biq(biq(x, [1.53512485958697, -2.69169618940638, 1.19839281085285], [1, -1.69065929318241, 0.73248077421585]), [1, -2, 1], [1, -1.99004745483398, 0.99007225036621]); for (let i = 0; i < N; i++) q += y[i] * y[i]; }
  return -0.691 + 10 * Math.log10(q / N);
}
