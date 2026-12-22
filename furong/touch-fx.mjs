const TAU = 2 * Math.PI;
const colors = ['#ffd583', '#ff9ea9', '#a1e7ff'];
const clamp = t => Math.min(1, Math.max(0, t));
const ease = t => 1 - (1 - clamp(t)) ** 3;

// Paint once at 2x or greater. The animation scales and rotates these tiny tiles.
function paintTile(doc, paint) {
  const tile = doc.createElement('canvas');
  tile.width = tile.height = 192;
  const c = tile.getContext('2d');
  c.translate(96, 96);
  c.scale(2, 2);
  paint(c);
  return tile;
}

function makeTiles(doc) {
  const halo = colors.map(color => paintTile(doc, c => {
    const g = c.createRadialGradient(0, 0, 0, 0, 0, 48);
    g.addColorStop(0, '#fffdf8');
    g.addColorStop(.1, color + 'dd');
    g.addColorStop(.45, color + '48');
    g.addColorStop(1, color + '00');
    c.fillStyle = g;
    c.fillRect(-48, -48, 96, 96);
  }));
  const stars = colors.map((color, k) => paintTile(doc, c => {
    c.drawImage(halo[k], -48, -48, 96, 96);
    c.shadowBlur = 8;
    c.shadowColor = color;
    c.fillStyle = '#fffcf0';
    c.beginPath();
    c.moveTo(0, -44);
    c.quadraticCurveTo(2, -3, 31, 0);
    c.quadraticCurveTo(2, 3, 0, 44);
    c.quadraticCurveTo(-2, 3, -31, 0);
    c.quadraticCurveTo(-2, -3, 0, -44);
    c.fill();
  }));
  const petal = paintTile(doc, c => {
    const g = c.createLinearGradient(0, 1, 0, -40);
    g.addColorStop(0, '#fff1c6f0');
    g.addColorStop(.32, '#ff818bd9');
    g.addColorStop(.78, '#ffacca9c');
    g.addColorStop(1, '#ffdfd8ec');
    c.fillStyle = g;
    c.strokeStyle = '#ffe4c5dc';
    c.lineWidth = .85;
    c.beginPath();
    c.moveTo(0, 1);
    c.bezierCurveTo(-18, -10, -27, -43, -5, -39);
    c.quadraticCurveTo(0, -35, 5, -40);
    c.bezierCurveTo(25, -44, 23, -11, 0, 1);
    c.fill();
    c.stroke();
    c.lineWidth = .6;
    c.strokeStyle = '#ffecdcaa';
    for (const dx of [-9, 0, 9]) {
      c.beginPath();
      c.moveTo(0, -2);
      c.quadraticCurveTo(dx * .85, -16, dx + 2, -34);
      c.stroke();
    }
  });
  const snow = paintTile(doc, c => {
    c.strokeStyle = '#f1fcff';
    c.lineWidth = 1.9;
    c.lineJoin = c.lineCap = 'round';
    c.shadowBlur = 5;
    c.shadowColor = colors[2];
    c.beginPath();
    for (let i = 0; i < 6; i++) {
      c.moveTo(0, 0);
      c.lineTo(0, -42);
      c.moveTo(0, -13);
      c.lineTo(13 * Math.sin(TAU / 6), -6.5);
      for (const side of [-1, 1]) {
        c.moveTo(0, -20);
        c.lineTo(side * 10, -30);
        c.moveTo(0, -30);
        c.lineTo(side * 6, -36);
      }
      c.rotate(TAU / 6);
    }
    c.stroke();
  });
  return {halo, stars, petal, snow};
}

export function makeTouchFX(canvas) {
  const ctx = canvas.getContext('2d');
  const tiles = makeTiles(canvas.ownerDocument);
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const active = [];
  let frame = null, width = 0, height = 0, dpr = 0;

  function clear() {
    if (frame !== null) cancelAnimationFrame(frame);
    frame = null;
    active.length = 0;
    ctx.clearRect(0, 0, width, height);
  }

  function resize() {
    const rect = canvas.getBoundingClientRect();
    const scale = Math.min(window.devicePixelRatio || 1, 2);
    if (width === rect.width && height === rect.height && dpr === scale) return;
    clear();
    width = rect.width;
    height = rect.height;
    dpr = scale;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resize();
  window.addEventListener('resize', resize, {passive: true});

  function stamp(tile, x, y, size, angle, alpha) {
    if (alpha < .01 || size <= 0) return;
    ctx.save();
    ctx.globalAlpha = clamp(alpha);
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.drawImage(tile, -size / 2, -size / 2, size, size);
    ctx.restore();
  }

  function paint(b, time) {
    const {x, y, k, angle, sparks} = b;
    const still = reduced.matches;
    const t = still ? .23 : time;
    const opacity = still ? clamp(1 - time / .42) : 1;
    const bloom = ease(t / .36);
    const flash = opacity * (1 - ease(t / 1.12));
    const scale = still ? .58 : 1;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.globalCompositeOperation = 'lighter';
    stamp(tiles.halo[k], 0, 0, 90 + 56 * bloom, 0, .76 * flash);
    if (k === 0) {
      for (const delay of [0, .13]) {
        const p = (t - delay) / .87;
        if (p < 0 || p >= 1) continue;
        ctx.globalAlpha = .73 * (1 - p) ** 2 * opacity;
        ctx.strokeStyle = colors[0];
        ctx.lineWidth = 1.45 - p;
        ctx.beginPath();
        ctx.arc(0, 0, 7 + 83 * ease(p), 0, TAU);
        ctx.stroke();
      }
    } else if (k === 1) {
      const drift = clamp((t - .38) / 1.36);
      ctx.globalCompositeOperation = 'source-over';
      for (let i = 0; i < 5; i++) {
        const a = angle + i * TAU / 5 + .24 * bloom;
        const r = (38 + 8 * Math.sin(i * 3)) * ease(drift);
        const turn = a + drift * (i % 2 ? -1.75 : 1.35);
        stamp(tiles.petal, Math.sin(a) * r + Math.sin(i + 6 * drift) * drift * 11,
          -Math.cos(a) * r + 51 * drift ** 2, (22 + 49 * bloom) * (1 - .6 * drift),
          turn, opacity * .95 * (1 - drift ** 1.25));
      }
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 10; i++) {
        const a = angle + i * TAU / 10;
        const r = (i % 2 ? 8 : 5) * bloom;
        stamp(tiles.halo[0], r * Math.sin(a), r * Math.cos(a), 7, 0, 2 * flash);
      }
    } else {
      stamp(tiles.snow, 0, 0, 18 + 54 * bloom + 12 * t, angle + .65 * t,
        opacity * (1 - clamp((t - .28) / .72)) ** 2);
    }
    stamp(tiles.stars[k], 0, 0, k === 0 ? 44 + 18 * bloom : 28, .52 * t, flash);

    for (const s of sparks) {
      const p = t / s.life;
      if (p >= 1) continue;
      const r = 4 + s.radius * ease(p * 1.27);
      const px = s.dx * r, py = s.dy * r + s.fall * p * p;
      const fade = opacity * (1 - p ** 1.65);
      const size = s.size * (.82 + .18 * Math.cos(p * 16 + s.radius));
      if (!still && p < .52) {
        const prev = Math.max(0, p - .053);
        const old = 4 + s.radius * ease(prev * 1.27);
        ctx.globalAlpha = .55 * fade * (1 - p / .52);
        ctx.strokeStyle = colors[k];
        ctx.lineWidth = .9;
        ctx.beginPath();
        ctx.moveTo(s.dx * old, s.dy * old + s.fall * prev * prev);
        ctx.lineTo(px, py);
        ctx.stroke();
      }
      stamp(s.tile, px, py, size, s.spin * p, fade);
    }
    ctx.restore();
  }

  function render() {
    frame = null;
    const now = performance.now();
    ctx.clearRect(0, 0, width, height);
    for (let i = 0; i < active.length;) {
      const b = active[i], elapsed = (now - b.start) / 1000;
      if (elapsed >= (reduced.matches ? .42 : 1.8)) active.splice(i, 1);
      else {
        paint(b, elapsed);
        i++;
      }
    }
    if (active.length) frame = requestAnimationFrame(render);
  }

  function burst(x, y, variant = 0) {
    resize();
    const k = ((Math.trunc(variant) % 3) + 3) % 3;
    const angle = Math.random() * TAU;
    const count = reduced.matches ? 6 : 24;
    const sparks = Array.from({length: count}, (_, i) => {
      const a = angle + (i + .57 * Math.random()) * TAU / count;
      const flake = k === 2 && i % 6 === 0;
      const glint = i % 3 === 0;
      const hue = k === 1 && i % 2 ? 0 : k;
      return {
        dx: Math.cos(a), dy: Math.sin(a),
        radius: 39 + Math.random() * 51,
        fall: 12 + 20 * Math.random(), life: .92 + .86 * Math.random(),
        size: (flake ? 18 : glint ? 13 : 5) + Math.random() * 6,
        tile: flake ? tiles.snow : glint ? tiles.stars[hue] : tiles.halo[hue],
        spin: Math.random() * 3 - 1.5
      };
    });
    if (active.length >= 4) active.shift();
    active.push({x, y, k, angle, sparks, start: performance.now()});
    if (frame !== null) cancelAnimationFrame(frame);
    render();
  }
  return {burst, clear};
}
