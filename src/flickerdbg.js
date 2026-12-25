// ?flicker: a debug overlay for the on/off flicker of surfaces. It looks at the picture the game just drew, and every pixel that jumps and jumps back within one frame (A, B, A, by more than
// THRESH grey levels) is painted magenta on a layer above the canvas; the magenta fades over about half a second, so a place that keeps flickering stays lit. Walk, stand still, turn the camera and
// watch where it lights up: a decal or a sign fighting the wall behind it, a thin rail or a pole that comes and goes, a surface that is not where its neighbour thinks it is.
// tools/flicker.mjs counts the same thing offline (and names the meshes). Reading the canvas back costs a few ms a frame, so it only exists when the page is opened with ?flicker.
const THRESH = 22, DECAY = .9;
export function flickerOverlay(canvas) {
  const over = document.createElement('canvas'), scratch = document.createElement('canvas'), sx = scratch.getContext('2d', { willReadFrequently: true }), ox = over.getContext('2d');
  over.id = 'flickerdbg'; over.style.cssText = 'position:absolute;left:0;top:0;width:1600px;height:900px;pointer-events:none;image-rendering:pixelated;image-rendering:crisp-edges;z-index:3';
  canvas.insertAdjacentElement('afterend', over);
  let W = 0, H = 0, a, b, c, heat, img, n = 0; const info = window.__flicker = { frames: 0, now: 0, total: 0 };
  const luma = (d, out) => { for (let i = 0, j = 0; i < out.length; i++, j += 4) out[i] = (d[j] * 77 + d[j + 1] * 150 + d[j + 2] * 29) >> 8; };
  return {
    frame() {
      if (canvas.width !== W || canvas.height !== H) { W = canvas.width; H = canvas.height; over.width = scratch.width = W; over.height = scratch.height = H; a = new Uint8Array(W * H); b = new Uint8Array(W * H); c = new Uint8Array(W * H); heat = new Float32Array(W * H); img = ox.createImageData(W, H); n = 0; }
      sx.drawImage(canvas, 0, 0); const t = a; a = b; b = c; c = t; luma(sx.getImageData(0, 0, W, H).data, c); n++;
      const px = img.data; let now = 0;
      for (let i = 0; i < c.length; i++) {
        let h = heat[i] * DECAY;
        if (n >= 3) { const d1 = Math.abs(b[i] - a[i]), d2 = Math.abs(c[i] - b[i]); if (d1 > THRESH && d2 > THRESH && Math.abs(c[i] - a[i]) <= THRESH / 2) { h = 1; now++; } }
        heat[i] = h; const j = i * 4; if (h > .04) { px[j] = 255; px[j + 1] = 0; px[j + 2] = 200; px[j + 3] = Math.min(255, h * 300) | 0; } else px[j + 3] = 0;
      }
      ox.putImageData(img, 0, 0); info.frames++; info.now = now; info.total += now;
    },
  };
}
