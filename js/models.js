/* ---------------------------------------------------------------------------
   models.js : 3D models made from primitives, the way you would in Bryce.
   1 unit = 1 cm. Origin is the middle of the footprint, at table height.
   +x right, +y up, +z toward the player. Rear jacks face -z.
--------------------------------------------------------------------------- */
(function (g) {
  const R = g.RIG, T = g.THREE;
  const M3 = (R.models = {});
  const mats = {};
  const mat = (color, o) => {
    o = o || {}; const k = color + JSON.stringify(o);
    return mats[k] || (mats[k] = new T.MeshStandardMaterial({ color, roughness: o.r === undefined ? 0.45 : o.r, metalness: o.m || 0, emissive: o.e || 0x000000, emissiveIntensity: o.ei || 1, envMapIntensity: o.env === undefined ? 0.8 : o.env }));
  };
  M3.mat = mat;
  const tex = (w, h, draw) => {
    const c = document.createElement("canvas"); c.width = Math.round(w); c.height = Math.round(h);
    draw(c.getContext("2d"), c.width, c.height);
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t;
  };
  M3.tex = tex;
  const mesh = (geo, m, x, y, z) => { const o = new T.Mesh(geo, m); o.position.set(x || 0, y || 0, z || 0); o.castShadow = o.receiveShadow = true; return o; };
  /* rounded slab standing on y=0 */
  const rbox = (w, h, d, r, b) => {
    r = Math.min(r === undefined ? 0.4 : r, w / 2 - 0.01, d / 2 - 0.01); b = Math.min(b === undefined ? 0.15 : b, h / 2 - 0.01, r * 0.9 + 0.001);
    const s = new T.Shape(), x = w / 2 - b, y = d / 2 - b, q = Math.max(0.01, r - b);
    s.moveTo(-x + q, -y); s.lineTo(x - q, -y); s.quadraticCurveTo(x, -y, x, -y + q); s.lineTo(x, y - q); s.quadraticCurveTo(x, y, x - q, y);
    s.lineTo(-x + q, y); s.quadraticCurveTo(-x, y, -x, y - q); s.lineTo(-x, -y + q); s.quadraticCurveTo(-x, -y, -x + q, -y);
    const e = new T.ExtrudeGeometry(s, { depth: h - 2 * b, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelSegments: 2, curveSegments: 5 });
    e.rotateX(-Math.PI / 2); e.translate(0, b, 0); return e;
  };
  M3.rbox = rbox;
  const cyl = (r1, r2, h, n) => new T.CylinderGeometry(r1, r2, h, n || 24);
  const plate = (w, d, y, px, draw, o) => {
    o = o || {};
    const m = new T.MeshStandardMaterial({ map: tex(w * px, d * px, draw), roughness: o.r === undefined ? 0.5 : o.r, metalness: o.m || 0, envMapIntensity: 0.5, transparent: !!o.alpha });
    if (o.glow) { m.emissive = new T.Color(0xffffff); m.emissiveMap = m.map; m.emissiveIntensity = o.glow; }
    const p = mesh(new T.PlaneGeometry(w, d), m, 0, y, 0); p.rotation.x = -Math.PI / 2; p.castShadow = false; return p;
  };
  const knob = (x, y, z, r, h, body, cap, ang) => {
    const k = new T.Group(); k.position.set(x, y, z);
    k.add(mesh(cyl(r * 0.9, r, h, 22), mat(body, { r: 0.4 }), 0, h / 2, 0));
    k.add(mesh(cyl(r * 0.62, r * 0.7, h * 0.25, 22), mat(cap, { r: 0.3 }), 0, h * 1.08, 0));
    const p = mesh(new T.BoxGeometry(r * 0.14, h * 0.12, r * 0.75), mat(0xf4f1e6, { r: 0.6 }), 0, h * 1.0, -r * 0.5); const piv = new T.Group(); piv.add(p); piv.rotation.y = ang || 0; k.add(piv);
    return k;
  };
  const text = (c, s, x, y, size, col, al, wt, fam) => { c.fillStyle = col || "#fff"; c.font = (wt || "bold") + " " + size + "px " + (fam || "Arial, Helvetica, sans-serif"); c.textAlign = al || "center"; c.textBaseline = "middle"; c.fillText(s, x, y); };

  /* ================================================================ microKORG */
  M3.microkorg = () => {
    const G = new T.Group(), W = 52.4;
    const pr = new T.Shape([[11.4, 0.4], [11.0, 0], [-11.4, 0], [-11.6, 0.3], [-11.6, 6.2], [-10.4, 6.55], [2.2, 4.6], [2.2, 3.0], [11.0, 3.0], [11.4, 2.6]].map(p => new T.Vector2(-p[0], p[1])));
    const eg = new T.ExtrudeGeometry(pr, { depth: W - 2.2, bevelEnabled: false }); eg.rotateY(Math.PI / 2); eg.translate(-(W - 2.2) / 2, 0, 0);
    G.add(mesh(eg, mat(0x8b877c, { r: 0.42, m: 0.35 })));
    [-1, 1].forEach(s => { const w = mesh(rbox(1.1, 7, 23.2, 0.4, 0.2), mat(0x5a2a17, { r: 0.38 }), s * (W / 2 - 0.55), 0, 0); G.add(w); });
    /* keybed */
    const x0 = -18.4, kw = 1.945, white = mat(0xf3eddc, { r: 0.28 }), black = mat(0x131314, { r: 0.3 });
    const wg = rbox(kw - 0.09, 1.15, 8.7, 0.16, 0.08), bg = rbox(1.0, 1.0, 5.3, 0.14, 0.1);
    for (let i = 0; i < 22; i++) {
      G.add(mesh(wg, white, x0 + kw * (i + 0.5), 3.0, 6.75));
      if (i < 21 && [0, 1, 3, 4, 5].includes(i % 7)) G.add(mesh(bg, black, x0 + kw * (i + 1), 4.1, 5.05));
    }
    [-23.3, -20.6].forEach(x => { G.add(mesh(new T.BoxGeometry(1.5, 0.1, 5), mat(0x1b1b1c), x, 3.04, 6.6)); const w = mesh(cyl(2.1, 2.1, 1.1, 28), mat(0x1d1d1f, { r: 0.7 }), x, 2.5, 6.6); w.rotation.z = Math.PI / 2; G.add(w); });
    /* control panel, drawn flat then tilted */
    const P = new T.Group(), pw = 50.0, pd = 12.5; P.position.set(0, 5.6, -4.1); P.rotation.x = 0.1535; G.add(P);
    const U = u => (u - 0.5) * W, V = v => (v - 0.5) * pd;
    P.add(plate(pw, pd, 0.03, 30, (c, w, h) => {
      const X = u => ((u - 0.5) * W + pw / 2) / pw * w, Y = v => v * h;
      c.fillStyle = "#1b2027"; c.fillRect(0, 0, w, h);
      c.fillStyle = "#8b877c"; c.fillRect(0, 0, w, Y(0.045));
      const bar = (a, b, v, s) => { c.fillStyle = "#b8b4a6"; c.fillRect(X(a), Y(v), X(b) - X(a), Y(0.055)); text(c, s, (X(a) + X(b)) / 2, Y(v + 0.03), 15, "#14171b"); };
      text(c, "KORG", X(0.075), Y(0.022), 0.1, "#111");
      bar(0.02, 0.143, 0.05, "VOLUME"); bar(0.15, 0.352, 0.05, "PROGRAM SELECT"); bar(0.445, 0.56, 0.05, "EDIT SELECT"); bar(0.565, 0.98, 0.05, "1/CUTOFF        2/RESONANCE        3/EG ATTACK        4/EG RELEASE        5/TEMPO");
      bar(0.02, 0.143, 0.33, "ARPEGGIATOR"); bar(0.355, 0.44, 0.33, "WRITE     SHIFT"); bar(0.02, 0.143, 0.62, "OCTAVE SHIFT"); bar(0.15, 0.44, 0.62, "PROGRAM NUMBER");
      c.strokeStyle = "#b8b4a6"; c.lineWidth = 2; [0.146, 0.4425, 0.5625].forEach(u => { c.beginPath(); c.moveTo(X(u), Y(0.05)); c.lineTo(X(u), Y(0.98)); c.stroke(); });
      const cx = X(0.23), cy = Y(0.385);
      ["TRANCE", "TECHNO/HOUSE", "ELECTRONICA", "D'n'B/BREAKS", "HIPHOP/VINTAGE", "RETRO", "S.E./HIT", "VOCODER"].forEach((s, i) => {
        const a = Math.PI * (1.17 - i * 0.191 * 1.0) , L = i < 4, ex = cx + (L ? -1 : 1) * 82, ey = Y([0.53, 0.42, 0.29, 0.17, 0.17, 0.29, 0.42, 0.53][i]);
        c.strokeStyle = "#cfcabb"; c.beginPath(); c.moveTo(cx + (L ? -1 : 1) * 40, cy + (ey - cy) * 0.6); c.lineTo(ex, ey + 8); c.lineTo(ex + (L ? -1 : 1) * 66, ey + 8); c.stroke();
        text(c, s, ex + (L ? -66 : 66), ey, 10.5, i === 7 ? "#69c7a2" : "#e9e5d6", L ? "left" : "right");
      });
      text(c, "A  SIDE  B", X(0.326), Y(0.37), 10, "#e9e5d6");
      for (let i = 0; i < 8; i++) text(c, String(i + 1), X(0.182 + i * 0.034), Y(0.7), 12, "#e9e5d6");
      text(c, "DOWN", X(0.064), Y(0.7), 10, "#e9e5d6"); text(c, "UP", X(0.1), Y(0.7), 10, "#e9e5d6"); text(c, "TEMPO", X(0.055), Y(0.42), 10, "#e9e5d6"); text(c, "ON/OFF", X(0.1), Y(0.42), 10, "#e9e5d6");
      /* the edit matrix */
      const rows = ["VOICE", "PITCH", "OSC 1", "OSC 2", "MIXER", "FILTER", "FILTER EG", "AMP", "AMP EG", "LFO 1", "LFO 2"], r2 = ["PATCH 1", "PATCH 2", "PATCH 3", "PATCH 4", "MOD FX", "DELAY", "EQ", "ARPEG. A", "ARPEG. B", "GLOBAL", "MIDI"];
      const words = ["WAVE", "CONTROL 1", "SEMITONE", "TUNE", "OSC 1 LEVEL", "NOISE LEVEL", "CUTOFF", "RESONANCE", "ATTACK", "DECAY", "SUSTAIN", "RELEASE", "SOURCE", "DEST", "MOD INT", "FREQUENCY", "KEY SYNC", "TEMPO SYNC", "SWING"];
      [[rows, 0.33, 0], [r2, 0.665, 7]].forEach(([list, v0, seed]) => list.forEach((s, i) => {
        const y = Y(v0 + 0.018 + i * 0.0285); text(c, s, X(0.572), y, 9, "#e9e5d6", "left");
        for (let k = 0; k < 5; k++) { text(c, words[(i * 3 + k * 5 + seed) % words.length], X(0.632 + k * 0.069), y, 8.5, "#d9d5c6", "left", "normal"); if (i % 2) text(c, words[(i + k * 7 + seed) % words.length], X(0.667 + k * 0.069), y, 8, "#57b796", "left", "normal"); }
      }));
      c.fillStyle = "#b8b4a6"; c.fillRect(X(0.565), Y(0.3), X(0.98) - X(0.565), 3); c.fillRect(X(0.565), Y(0.642), X(0.98) - X(0.565), 3);
    }));
    const lg = plate(5, 1.0, 0.05, 40, (c, w, h) => { c.fillStyle = "#8b877c"; c.fillRect(0, 0, w, h); text(c, "KORG", w / 2, h * 0.54, 38, "#141414", "center", "900"); }); lg.position.set(-21.2, 6.6, -10.9); lg.rotation.x = -Math.PI / 2 + 0.28; G.add(lg);
    const mk2 = plate(6, 0.9, 0.05, 40, (c, w, h) => { c.fillStyle = "#8b877c"; c.fillRect(0, 0, w, h); text(c, "micro KORG", w / 2, h * 0.52, 30, "#141414", "center", "normal"); }); mk2.position.set(20.5, 6.6, -10.9); mk2.rotation.x = -Math.PI / 2 + 0.28; G.add(mk2);
    const btn = (u, v, on) => P.add(mesh(rbox(1.35, 0.42, 1.35, 0.14, 0.08), on ? mat(on, { e: on, ei: 0.9, r: 0.4 }) : mat(0x66737b, { r: 0.45 }), U(u), 0.03, V(v)));
    btn(0.064, 0.83, 0x35c84a); btn(0.1, 0.83); btn(0.1, 0.52); for (let i = 0; i < 8; i++) btn(0.182 + i * 0.034, 0.83, i ? 0 : 0xe0204a); btn(0.326, 0.5); btn(0.378, 0.5); btn(0.4235, 0.5); btn(0.472, 0.215);
    P.add(knob(U(0.08), 0.03, V(0.215), 0.95, 1.1, 0x18191b, 0xd9d6cc, 0.4));
    P.add(knob(U(0.23), 0.03, V(0.385), 1.75, 1.2, 0x6d6e6b, 0xa9a9a2, 2.6));
    [[0.512, 0.46], [0.514, 0.83]].forEach(([u, v]) => P.add(knob(U(u), 0.03, V(v), 0.85, 1.1, 0x18191b, 0xd9d6cc, -0.7)));
    [0.612, 0.695, 0.778, 0.861, 0.944].forEach((u, i) => P.add(knob(U(u), 0.03, V(0.2), 0.85, 1.1, 0x18191b, 0xd9d6cc, i * 0.5 - 1)));
    const led = plate(3.6, 1.7, 0.06, 50, (c, w, h) => { c.fillStyle = "#1c0508"; c.fillRect(0, 0, w, h); c.save(); c.translate(w * 0.06, 0); c.transform(1, 0, -0.1, 1, 8, 0); text(c, "A.81", w / 2 - 6, h * 0.54, 74, "#ff2a3d", "center", "bold", "Consolas, 'Courier New', monospace"); c.restore(); }, { glow: 0.9 });
    led.position.set(U(0.398), 0.06, V(0.19)); P.add(led);
    return G;
  };

  /* ================================================================ Microcosm */
  M3.microcosm = () => {
    const G = new T.Group(), w0 = 18, d0 = 12, H = 4.1;
    G.add(mesh(rbox(w0, H, d0, 0.35, 0.18), mat(0xc9c9c6, { r: 0.35, m: 0.55 })));
    const X = u => (u - 0.5) * w0, Z = v => (v - 0.5) * d0;
    G.add(plate(w0 - 0.5, d0 - 0.5, H + 0.01, 56, (c, w, h) => {
      c.fillStyle = "#cfcfcc"; c.fillRect(0, 0, w, h); const x = u => u * w, y = v => v * h;
      const t = (s, u, v, z, col) => text(c, s, x(u), y(v), z || 15, col || "#33363a");
      ["ACTIVITY", "SHAPE", "FILTER", "MIX"].forEach((s, i) => t(s, [0.09, 0.235, 0.36, 0.485][i], 0.262)); ["TIME", "REPEATS", "SPACE", "LOOP LEVEL"].forEach((s, i) => t(s, [0.09, 0.235, 0.36, 0.485][i], 0.465));
      const box = (a, b, e, f) => { c.strokeStyle = "#4a4d52"; c.lineWidth = 2; c.strokeRect(x(a), y(b), x(e) - x(a), y(f) - y(b)); };
      box(0.6, 0.09, 0.72, 0.24); box(0.8, 0.09, 0.93, 0.24); box(0.6, 0.31, 0.7, 0.47); box(0.76, 0.31, 0.93, 0.47); box(0.61, 0.52, 0.86, 0.66);
      t("MICRO LOOP", 0.66, 0.06, 14); t("GRANULES", 0.865, 0.06, 14); t("GLITCH", 0.63, 0.285, 14); t("MULTIDELAY", 0.845, 0.285, 14); t("PHRASE LOOPER", 0.735, 0.695, 14);
      const dot = (u, v, col) => { c.fillStyle = col; c.beginPath(); c.arc(x(u), y(v), 7, 0, 7); c.fill(); c.strokeStyle = "#777"; c.stroke(); };
      [["MOSAIC", 0], ["SEQ", 1], ["GLIDE", 2]].forEach(([s, i]) => { dot(0.625, 0.122 + i * 0.043, i === 1 ? "#ffa62b" : "#999"); text(c, s, x(0.645), y(0.122 + i * 0.043), 11, "#333", "left"); });
      ["HAZE", "TUNNEL", "STRUM"].forEach((s, i) => { dot(0.91, 0.122 + i * 0.043, "#999"); text(c, s, x(0.892), y(0.122 + i * 0.043), 11, "#333", "right"); });
      ["BLOCKS", "INTERRUPT", "ARP"].forEach((s, i) => { dot(0.615, 0.345 + i * 0.043, "#999"); text(c, s, x(0.628), y(0.345 + i * 0.043), 9, "#333", "left"); });
      ["PATTERN", "WARP"].forEach((s, i) => { dot(0.91, 0.345 + i * 0.043, "#999"); text(c, s, x(0.892), y(0.345 + i * 0.043), 11, "#333", "right"); });
      c.fillStyle = "#1f86c4"; c.fillRect(x(0.77), y(0.505), x(0.07), y(0.045)); c.fillRect(x(0.79), y(0.6), x(0.075), y(0.045));
      dot(0.64, 0.56, "#ffa62b"); dot(0.7, 0.62, "#ffb84d"); dot(0.05, 0.6, "#ffa62b"); dot(0.05, 0.655, "#5fa8e0"); dot(0.1, 0.62, "#ffa62b");
      /* the striped suns */
      const sun = (u, v, r, cols) => { const n = 6; c.save(); c.beginPath(); c.arc(x(u), y(v), r, 0, 7); c.clip(); for (let i = 0; i < n; i++) { c.fillStyle = cols[i % cols.length]; c.fillRect(x(u) - r, y(v) - r + i * 2 * r / n, 2 * r, 2 * r / n - 4); } c.restore(); };
      sun(0.225, 0.8, 34, ["#e0492e", "#ef7a34", "#f3a640"]); sun(0.31, 0.8, 34, ["#2fa5c9", "#2583b8", "#1c5f97"]);
      c.fillStyle = "#cfcfcc"; c.fillRect(x(0.165), y(0.775), x(0.21), y(0.05)); text(c, "MICROCOSM", x(0.27), y(0.801), 29, "#1d2024", "center", "900");
      text(c, "HOLOGRAM", x(0.467), y(0.745), 15, "#c4512f");
      c.strokeStyle = "#5b5e62"; c.lineWidth = 5; c.beginPath(); c.moveTo(x(0.09), y(0.9)); c.lineTo(x(0.83), y(0.9)); c.stroke();
      t("TAP", 0.15, 0.835, 14); t("HOLD", 0.77, 0.835, 14);
    }, { m: 0.35, r: 0.42 }));
    [0.09, 0.235, 0.36, 0.485].forEach((u, i) => { G.add(knob(X(u), H, Z(0.165), 0.82, 1.35, 0x1a1a1c, 0xe4e3df, [1.3, 0.3, 0.7, 1.9][i])); G.add(knob(X(u), H, Z(0.375), 0.82, 1.35, 0x1a1a1c, 0xe4e3df, [2.2, -0.4, 0.2, 1.1][i])); });
    G.add(knob(X(0.735), H, Z(0.275), 0.85, 1.45, 0x1a1a1c, 0x232325, -0.8));
    [0.09, 0.458, 0.826].forEach(u => { G.add(mesh(cyl(0.75, 0.75, 0.35, 6), mat(0xb9b9b6, { m: 0.9, r: 0.25 }), X(u), H + 0.17, Z(0.89))); G.add(mesh(cyl(0.42, 0.45, 1.1, 20), mat(0xdadad6, { m: 0.95, r: 0.15 }), X(u), H + 0.8, Z(0.89))); });
    for (let i = 0; i < 4; i++) G.add(mesh(new T.BoxGeometry(0.42, 0.08, 1.0), mat([0xffd9b0, 0xffe07a, 0xffd050, 0xffe2c0][i], { e: [0xff9a50, 0xffc030, 0xffb020, 0xffa860][i], ei: 1.1 }), X(0.42 + i * 0.031), H + 0.05, Z(0.665)));
    return G;
  };

  /* ================================================================ BOSS compact pedals */
  const boss = (body, name, sub, hasScreen) => () => {
    const G = new T.Group(), b = mat(body, { r: 0.32, m: 0.15 });
    G.add(mesh(rbox(7.3, 3.4, 12.9, 0.35, 0.15), b));
    const top = mesh(rbox(6.7, 1.1, 4.3, 0.3, 0.12), b, 0, 3.4, -4.2); G.add(top);
    const wedge = mesh(rbox(7.3, 1.15, 8.2, 0.3, 0.15), b, 0, 3.55, 2.1); wedge.rotation.x = 0.09; G.add(wedge);
    G.add(plate(6.2, 3.7, 4.52, 70, (c, w, h) => {
      c.fillStyle = "#101113"; c.fillRect(0, 0, w, h); text(c, "CHECK", w * 0.5, h * 0.09, 18); c.fillStyle = "#ff2b2b"; c.beginPath(); c.arc(w * 0.5, h * 0.18, 6, 0, 7); c.fill();
      text(c, "LEVEL", w * 0.2, h * 0.86, 22);
      if (hasScreen) { c.fillStyle = "#cfe7ff"; c.fillRect(w * 0.42, h * 0.32, w * 0.5, h * 0.45); text(c, "\u2669=120", w * 0.67, h * 0.46, 34, "#123"); text(c, "MEMORY 01", w * 0.67, h * 0.66, 20, "#123"); }
      else { c.strokeStyle = "#4a4b4e"; c.lineWidth = 26; c.beginPath(); c.arc(w * 0.68, h * 0.53, 84, 0, 7); c.stroke(); c.strokeStyle = "#35ff9b"; c.lineWidth = 20; [-1.57, 0.52, 2.62].forEach(a => { c.beginPath(); c.arc(w * 0.68, h * 0.53, 84, a - 0.13, a + 0.13); c.stroke(); }); text(c, "LOOP", w * 0.68, h * 0.53, 30); }
    }, { glow: 0.25 })).position;
    G.children[G.children.length - 1].position.z = -4.2;
    G.add(knob(-1.85, 4.52, -4.35, 0.85, 1.1, 0x161617, 0xe9e7e0, 0.2));
    const lab = plate(6.9, 2.6, 0, 70, (c, w, h) => {
      c.fillStyle = "#" + body.toString(16).padStart(6, "0"); c.fillRect(0, 0, w, h);
      text(c, "\u2190 OUTPUT", w * 0.05, h * 0.2, 24, "#fff", "left"); text(c, "INPUT \u2190", w * 0.95, h * 0.2, 24, "#fff", "right"); text(c, "A / B", w * 0.14, h * 0.37, 17, "#fff"); text(c, "A / B", w * 0.86, h * 0.37, 17, "#fff");
      text(c, "Loop Station", w * 0.04, h * 0.64, 58, "#fff", "left"); text(c, name, w * 0.96, h * 0.9, 34, "#fff", "right"); text(c, sub, w * 0.04, h * 0.9, 17, "#fff", "left");
    }, { r: 0.35 }); lab.position.set(0, 4.98, -0.55); lab.rotation.x = -Math.PI / 2 + 0.09; G.add(lab);
    const pad = plate(6.1, 4.6, 0, 60, (c, w, h) => { c.fillStyle = "#1a1c20"; c.fillRect(0, 0, w, h); for (let i = 0; i < 1800; i++) { c.fillStyle = "rgba(255,255,255," + Math.random() * 0.05 + ")"; c.fillRect(Math.random() * w, Math.random() * h, 2, 2); } text(c, "BOSS", w / 2, h * 0.2, 54, "#2d3036", "center", "900"); }, { r: 0.85 }); pad.position.set(0, 4.72, 3.35); pad.rotation.x = -Math.PI / 2 + 0.09; G.add(pad);
    const sc = mesh(cyl(0.55, 0.55, 0.9, 16), mat(0x1c1c1e), 0, 2.6, 6.9); sc.rotation.x = Math.PI / 2; G.add(sc);
    return G;
  };
  M3.rc1 = boss(0xcf2a1e, "RC-1", "STOP: PRESS TWICE", false);
  M3.rc5 = boss(0xa01c30, "RC-5", "MIDI SYNC", true);

  /* ================================================================ DR-40 */
  M3.dr40 = () => {
    const G = new T.Group(); G.add(mesh(rbox(7, 3.1, 13.4, 0.8, 0.35), mat(0x232428, { r: 0.4 }), 0, 0, 1));
    const p = plate(6, 12.4, 3.12, 60, (c, w, h) => {
      c.fillStyle = "#26272b"; c.fillRect(0, 0, w, h); c.fillStyle = "#1a1b1e"; c.fillRect(w * 0.06, h * 0.09, w * 0.88, h * 0.4);
      text(c, "TASCAM", w * 0.5, h * 0.045, 32, "#d9d9d6"); text(c, "DR-40  LINEAR PCM RECORDER", w * 0.5, h * 0.115, 15, "#c4c4c0");
      c.fillStyle = "#b9b9a6"; c.fillRect(w * 0.12, h * 0.145, w * 0.76, h * 0.2); text(c, "00:00:00", w * 0.44, h * 0.22, 44, "#34362e", "center", "bold", "Consolas, monospace"); for (let i = 0; i < 4; i++) { c.fillStyle = "#4a4c42"; c.fillRect(w * 0.16, h * (0.275 + i * 0.015), w * (0.2 + 0.12 * ((i * 7) % 4)), 6); }
      ["1/2", "3/4", "REC MODE"].forEach((s, i) => { c.fillStyle = "#34353a"; c.fillRect(w * (0.08 + i * 0.29), h * 0.38, w * 0.26, h * 0.032); text(c, s, w * (0.21 + i * 0.29), h * 0.396, 14, "#ddd"); });
      text(c, "HOME", w * 0.2, h * 0.44, 14, "#ddd"); text(c, "PLAY", w * 0.5, h * 0.44, 14, "#ddd"); text(c, "RECORD", w * 0.8, h * 0.44, 14, "#ddd");
      c.fillStyle = "#ff8b3d"; c.fillRect(w * 0.015, h * 0.25, 10, 8);
    }); p.position.z = 1; G.add(p);
    [-1.7, 0, 1.7].forEach((x, i) => G.add(mesh(cyl(0.55, 0.6, 0.3, 20), mat(0x3b3c41, { r: 0.35 }), x, 3.2, 0.85))); G.add(mesh(cyl(0.22, 0.22, 0.34, 14), mat(0xe03030, { e: 0xc01818 }), 1.7, 3.25, 0.85));
    G.add(mesh(new T.TorusGeometry(1.75, 0.42, 10, 36), mat(0x2f3035, { r: 0.35 }), 0, 3.14, 4.4)); G.children[G.children.length - 1].rotation.x = Math.PI / 2; G.add(mesh(cyl(0.75, 0.8, 0.35, 24), mat(0x3b3c41), 0, 3.2, 4.4));
    [-1, 1].forEach(s => {
      const c = mesh(cyl(0.72, 0.72, 1.7, 22), mat(0xb9bbbd, { m: 0.85, r: 0.3 }), s * 1.75, 1.9, -6.5); c.rotation.x = Math.PI / 2; c.rotation.z = s * 0.5; G.add(c);
      const w = mesh(new T.TorusGeometry(1.15, 0.13, 8, 26, Math.PI), mat(0xc9cbcd, { m: 0.9, r: 0.25 }), s * 1.75, 1.6, -6.6); w.rotation.x = -Math.PI / 2 + 0.2; G.add(w);
    });
    return G;
  };

  /* ================================================================ iPhone running GarageBand */
  M3.iphone = () => {
    const G = new T.Group(); G.add(mesh(rbox(14.8, 0.8, 7.2, 1.0, 0.16), mat(0x34363c, { m: 0.8, r: 0.25 })));
    G.add(plate(14.1, 6.5, 0.815, 60, (c, w, h) => {
      c.fillStyle = "#0b0b0d"; c.fillRect(0, 0, w, h); const r = 40; c.save(); c.beginPath(); c.roundRect(8, 8, w - 16, h - 16, r); c.clip(); c.fillStyle = "#1a1b20"; c.fillRect(0, 0, w, h); c.fillStyle = "#2c2e35"; c.fillRect(0, 0, w, 48);
      text(c, "\u25B6", w * 0.46, 28, 22, "#e8e8e8"); text(c, "\u25CF", w * 0.51, 28, 24, "#ff4038"); text(c, "BEAT SEQUENCER", w * 0.2, 28, 18, "#cfcfd4");
      const cols = ["#ff6a3d", "#ffb52e", "#7ed957", "#38c6d9", "#7b7bff", "#e65fc0"], pat = ["1000100010001000", "0000100000001000", "1010101010101011", "0010010000100100", "1000000100100000", "0000000100000010"];
      pat.forEach((row, i) => { c.fillStyle = "#3a3c44"; c.fillRect(24, 62 + i * 52, 84, 42); [...row].forEach((b, k) => { c.fillStyle = b === "1" ? cols[i] : k % 8 < 4 ? "#2f313a" : "#272930"; c.fillRect(120 + k * 43.5, 62 + i * 52, 37, 42); }); });
      c.restore();
    }, { glow: 0.65, r: 0.15 }));
    return G;
  };

  /* ================================================================ SM58, lying down, head to the left */
  M3.sm58 = () => {
    const G = new T.Group(), ax = new T.Group(); ax.rotation.z = Math.PI / 2; ax.position.y = 2.5; G.add(ax);
    const grille = new T.MeshStandardMaterial({ color: 0xa9abad, metalness: 0.85, roughness: 0.38, bumpScale: 3, bumpMap: tex(256, 256, (c, w, h) => { c.fillStyle = "#000"; c.fillRect(0, 0, w, h); c.strokeStyle = "#fff"; c.lineWidth = 3; for (let i = -w; i < w * 2; i += 10) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i + h, h); c.stroke(); c.beginPath(); c.moveTo(i, 0); c.lineTo(i - h, h); c.stroke(); } }) });
    grille.map = grille.bumpMap.clone(); grille.map.colorSpace = T.SRGBColorSpace; grille.map.needsUpdate = true; grille.color.set(0xc4c6c8);
    const ball = mesh(new T.SphereGeometry(2.5, 32, 24), grille, 0, 5.6, 0); ax.add(ball);
    ax.add(mesh(cyl(2.56, 2.56, 0.5, 32), mat(0xb4b6b8, { m: 0.9, r: 0.25 }), 0, 5.2, 0));
    ax.add(mesh(cyl(2.3, 1.75, 1.6, 32), mat(0x3a3b3f, { r: 0.4, m: 0.4 }), 0, 2.9, 0));
    ax.add(mesh(cyl(1.75, 1.2, 10, 32), mat(0x3c3d42, { r: 0.42, m: 0.4 }), 0, -2.9, 0));
    ax.add(mesh(cyl(1.15, 1.15, 0.5, 24), mat(0x8c8d8f, { m: 0.9, r: 0.3 }), 0, -7.95, 0));
    return G;
  };

  /* ================================================================ other gear */
  M3.volca = () => {
    const G = new T.Group(); G.add(mesh(rbox(19.3, 3.4, 11.5, 0.5, 0.2), mat(0x8a7a58, { m: 0.6, r: 0.35 })));
    G.add(plate(18.4, 10.6, 3.42, 40, (c, w, h) => { c.fillStyle = "#1f1c1a"; c.fillRect(0, 0, w, h); text(c, "volca keys", w * 0.16, h * 0.1, 34, "#e8c46a"); c.fillStyle = "#8a6b2a"; for (let i = 0; i < 16; i++) c.fillRect(w * 0.03 + i * w * 0.059, h * 0.62, w * 0.052, h * 0.32); c.fillStyle = "#111"; [0, 1, 3, 4, 5, 7, 8, 10, 11, 12].forEach(i => c.fillRect(w * 0.066 + i * w * 0.059, h * 0.62, w * 0.03, h * 0.18)); }));
    for (let i = 0; i < 9; i++) G.add(knob(-6.8 + i * 1.85, 3.4, i % 2 ? -1.1 : -2.9, 0.55, 0.9, 0x222222, 0xe8c46a, i));
    return G;
  };
  M3.bigsky = () => {
    const G = new T.Group(); G.add(mesh(rbox(17.1, 4.4, 13, 0.4, 0.2), mat(0x5b93cf, { m: 0.55, r: 0.28 })));
    G.add(plate(16.4, 12.3, 4.42, 40, (c, w, h) => { c.fillStyle = "#4f86c2"; c.fillRect(0, 0, w, h); text(c, "strymon", w * 0.16, h * 0.62, 26, "#fff", "center", "normal"); text(c, "BigSky", w * 0.8, h * 0.62, 34, "#fff"); c.fillStyle = "#150808"; c.fillRect(w * 0.4, h * 0.08, w * 0.2, h * 0.13); text(c, "24.0", w * 0.5, h * 0.15, 44, "#ff4040", "center", "bold", "Consolas, monospace"); }));
    for (let i = 0; i < 8; i++) G.add(knob(-6 + (i % 4) * 4, 4.4, i < 4 ? -2.6 : 0.1, 0.75, 1.2, 0x202225, 0xdfe6ee, i)); [-5.8, 0, 5.8].forEach(x => G.add(mesh(cyl(0.5, 0.6, 1.2, 20), mat(0xdadad6, { m: 0.95, r: 0.15 }), x, 5, 4.9)));
    return G;
  };
  M3.speaker = () => {
    const G = new T.Group(); G.add(mesh(rbox(18, 27, 20, 0.6, 0.25), mat(0x2d2e32, { r: 0.55 })));
    const f = (r, y, col) => { const c = mesh(cyl(r, r * 0.5, 1, 32), mat(col, { r: 0.5 }), 0, y, 9.9); c.rotation.x = Math.PI / 2; G.add(c); const t = mesh(new T.TorusGeometry(r, 0.35, 10, 36), mat(0x55575c, { m: 0.6, r: 0.3 }), 0, y, 10.2); G.add(t); };
    f(6.6, 9.5, 0xd8c34a); f(2.4, 21, 0x15161a); return G;
  };
  M3.headphones = () => {
    const G = new T.Group(), b = mesh(new T.TorusGeometry(7, 0.7, 12, 40, Math.PI), mat(0x2b2c30, { r: 0.45 }), 0, 1.6, 0); b.rotation.x = -Math.PI / 2; G.add(b);
    [-1, 1].forEach(s => { const c = mesh(cyl(3.3, 3.3, 2.6, 30), mat(0x37393f, { r: 0.5 }), s * 6.4, 3, 2.6); c.rotation.z = Math.PI / 2; G.add(c); const p = mesh(cyl(3.1, 3.1, 1.2, 30), mat(0x17181a, { r: 0.9 }), s * 4.7, 3, 2.6); p.rotation.z = Math.PI / 2; G.add(p); });
    return G;
  };

  /* ================================================================ power */
  const slab = (w, h, d, col, draw, o) => () => {
    const G = new T.Group(); o = o || {}; G.add(mesh(rbox(w, h, d, o.r || 0.7, 0.2), mat(col, { r: o.rough || 0.4, m: o.m || 0.15 })));
    if (draw) G.add(plate(w - 0.7, d - 0.7, h + 0.01, 60, (c, W, H) => { c.fillStyle = "#" + col.toString(16).padStart(6, "0"); c.fillRect(0, 0, W, H); draw(c, W, H); }));
    return G;
  };
  const leds = (c, x, y) => { for (let i = 0; i < 4; i++) { c.fillStyle = i < 3 ? "#7df3ff" : "#48525c"; c.beginPath(); c.arc(x + i * 26, y, 7, 0, 7); c.fill(); } };
  M3.wall9 = () => { const G = slab(5.2, 4.2, 7, 0x26272a, (c, w, h) => { text(c, "9V DC", w / 2, h * 0.3, 52, "#f1dc6a"); text(c, "center negative", w / 2, h * 0.48, 26, "#d8d8d0"); text(c, "+ \u2014(\u25CF\u2014 \u2212", w / 2, h * 0.66, 34, "#d8d8d0"); })(); [-0.7, 0.7].forEach(x => G.add(mesh(new T.BoxGeometry(0.16, 0.7, 1.6), mat(0xd8d3b8, { m: 1, r: 0.2 }), x, 2.1, 4.2))); return G; };
  M3.daisy = slab(5, 1.6, 2.6, 0x1f2023, (c, w, h) => text(c, "DAISY CHAIN", w / 2, h / 2, 30, "#f1dc6a"));
  M3.bank10 = slab(7, 2, 14.5, 0x343a46, (c, w, h) => { text(c, "POWER BANK", w / 2, h * 0.5, 34, "#e8ecf2"); text(c, "2 x USB-A", w / 2, h * 0.57, 26, "#aab4c4"); leds(c, w / 2 - 39, h * 0.7); });
  M3.bank5 = slab(6.4, 1.6, 9.6, 0x59616f, (c, w, h) => { text(c, "SMALL BANK", w / 2, h * 0.46, 32, "#f0f3f7"); text(c, "1 x USB-A", w / 2, h * 0.56, 24, "#c8d0dc"); leds(c, w / 2 - 39, h * 0.74); });
  M3.bankpd = slab(7, 2.4, 13, 0x23272f, (c, w, h) => { text(c, "USB-C PD", w / 2, h * 0.45, 44, "#8fe3b0"); text(c, "9 V output", w / 2, h * 0.54, 26, "#aab4c4"); leds(c, w / 2 - 39, h * 0.72); });
  M3.hbiso = slab(15, 4, 8, 0x1b1d21, (c, w, h) => { text(c, "ISO-Li05", w * 0.5, h * 0.42, 74, "#ececec"); text(c, "isolated pedal power bank, 36 Wh", w * 0.5, h * 0.68, 30, "#9fb0c4"); for (let i = 0; i < 6; i++) { c.fillStyle = "#6fe08a"; c.beginPath(); c.arc(w * (0.1 + 0.16 * i), h * 0.12, 8, 0, 7); c.fill(); } }, { r: 0.3, m: 0.4 });
  M3.mission = slab(16, 3.6, 8.6, 0x666a72, (c, w, h) => { text(c, "529i", w * 0.5, h * 0.42, 88, "#fff"); text(c, "MISSION ENGINEERING", w * 0.5, h * 0.7, 30, "#e2e6ea"); }, { r: 0.3, m: 0.6 });
  M3.usbwall = slab(5, 5, 3.2, 0xece9e1, (c, w, h) => text(c, "USB 5V", w / 2, h / 2, 40, "#666"), { r: 0.6 });
  M3.y2ts = slab(4, 1.6, 2.4, 0x202126, (c, w, h) => text(c, "L+R > TRS", w / 2, h / 2, 34, "#e8a33d"));
  M3.ymini = slab(4, 1.6, 2.4, 0x202126, (c, w, h) => text(c, "3.5 > L+R", w / 2, h / 2, 34, "#e2a59c"));
  M3.hub = slab(9, 1.4, 4, 0x9a9da4, (c, w, h) => text(c, "USB-C HUB", w / 2, h / 2, 44, "#22252a"), { m: 0.8, r: 0.4 });
  M3.c2midi = slab(6, 1.4, 2.4, 0x1d335c, (c, w, h) => text(c, "USB > MIDI", w / 2, h / 2, 38, "#cfe0ff"));
  M3.widi = slab(4, 1.8, 2, 0x14161a, (c, w, h) => text(c, "WIDI", w / 2, h / 2, 46, "#7fc4ff"));
  M3.custom = d => {
    const col = new T.Color(d.color || "#7a8a6a").getHex(), G = slab(d.size[0], d.size[1], d.size[2], col, (c, w, h) => { const dark = new T.Color(col).getHSL({}).l > 0.55; const s = Math.min(h * 0.3, w / Math.max(4, d.name.length) * 1.5); text(c, d.name, w / 2, h / 2, s, dark ? "#1c1c1c" : "#fff"); }, { r: 0.4 })();
    if (d.cat === "pedal") [-0.25, 0.25].forEach(f => G.add(knob(d.size[0] * f, d.size[1], -d.size[2] * 0.3, 0.8, 1.2, 0x1a1a1c, 0xe0e0dc, f * 4)));
    return G;
  };
  M3.make = d => (M3[d.id0 || d.key] ? M3[d.id0 || d.key]() : M3.custom(d));

  /* ================================================================ plugs and adapters
     Built pointing out of the jack along +z. Returns { obj, len }. */
  const steel = () => mat(0xc9cacc, { m: 0.95, r: 0.22 }), gold = () => mat(0xd9b24a, { m: 0.95, r: 0.25 });
  const zc = (r1, r2, h, m, z) => { const c = mesh(cyl(r2, r1, h, 20), m, 0, 0, z + h / 2); c.rotation.x = Math.PI / 2; return c; };
  M3.plug = (type, color, flat) => {
    const G = new T.Group(), dark = mat(0x1d1d20, { r: 0.5 }), tint = mat(new T.Color(color).getHex(), { r: 0.45 }); let len = 3;
    if (flat && type === "ts") { G.add(zc(0.42, 0.42, 0.4, steel(), 0)); const p = mesh(cyl(0.95, 0.95, 0.9, 24), dark, 0, 0, 1.1); G.add(p); G.add(mesh(cyl(0.6, 0.6, 0.94, 20), tint, 0, 0, 1.1)); return { obj: G, len: 1.9 }; }
    if (type === "ts" || type === "trs") { G.add(zc(0.45, 0.45, 0.5, steel(), 0)); G.add(zc(0.68, 0.62, 2.4, dark, 0.5)); G.add(zc(0.7, 0.7, 0.35, tint, 1.0)); if (type === "trs") G.add(zc(0.7, 0.7, 0.35, tint, 1.7)); G.add(zc(0.45, 0.26, 1.0, tint, 2.9)); len = 3.7; }
    else if (type === "mini") { G.add(zc(0.24, 0.24, 0.3, gold(), 0)); G.add(zc(0.42, 0.4, 1.6, steel(), 0.3)); G.add(zc(0.3, 0.18, 0.7, tint, 1.9)); len = 2.5; }
    else if (type === "xlrf" || type === "xlrm") { G.add(zc(0.98, 0.98, 2.8, steel(), 0)); G.add(zc(0.99, 0.99, 0.35, tint, 1.0)); G.add(zc(0.9, 0.42, 1.8, dark, 2.8)); len = 4.5; }
    else if (type === "din") { G.add(zc(0.78, 0.78, 0.5, steel(), 0)); G.add(zc(0.92, 0.8, 2.3, dark, 0.5)); G.add(zc(0.94, 0.94, 0.3, tint, 1.2)); G.add(zc(0.5, 0.3, 1.1, tint, 2.8)); len = 3.8; }
    else if (type === "dc") { G.add(zc(0.3, 0.3, 0.5, steel(), 0)); G.add(zc(0.52, 0.48, 1.6, dark, 0.5)); G.add(zc(0.54, 0.54, 0.3, tint, 0.9)); G.add(zc(0.3, 0.17, 0.6, tint, 2.1)); len = 2.6; }
    else { const w = type === "usba" ? 1.3 : type === "usbc" ? 0.95 : 0.85; G.add(mesh(new T.BoxGeometry(w * 0.85, 0.34, 0.7), steel(), 0, 0, 0.3)); G.add(mesh(new T.BoxGeometry(w * 1.15, 0.7, 1.7), tint, 0, 0, 1.4)); len = 2.3; }
    return { obj: G, len };
  };
  M3.adapter = id => {
    const G = new T.Group(), a = R.ADAPTERS[id], y = mat(0xf0c020, { r: 0.3, m: 0.4 }); let len = 2.6;
    if (a.takes === "usba") { G.add(mesh(new T.BoxGeometry(1.5, 0.8, 1.9), y, 0, 0, 1.0)); len = 2; }
    else if (id === "usbc_aux") { G.add(mesh(new T.BoxGeometry(0.9, 0.5, 1.0), y, 0, 0, 0.5)); G.add(zc(0.2, 0.2, 1.6, mat(0xf4f4f0), 1)); G.add(zc(0.42, 0.42, 1.2, y, 2.4)); len = 3.6; }
    else { const r = a.gives === "mini" || a.gives === "dc" ? 0.5 : 0.66; G.add(zc(r * 0.7, r * 0.7, 0.35, gold(), 0)); G.add(zc(r, r, 2.0, y, 0.35)); G.add(zc(r * 1.12, r * 1.12, 0.35, gold(), 2.2)); }
    return { obj: G, len };
  };
  M3.booster = () => { const G = new T.Group(); G.add(mesh(rbox(2.2, 1.3, 4.2, 0.4, 0.18), mat(0x2a2c31, { r: 0.4 }))); G.add(plate(1.7, 3.6, 1.32, 60, (c, w, h) => { c.fillStyle = "#2a2c31"; c.fillRect(0, 0, w, h); text(c, "9V", w / 2, h / 2, 56, "#f1dc6a"); })); return G; };

  /* little models for the library strip */
  M3.cableIcon = id => {
    const d = R.CABLES[id], G = new T.Group(), pts = []; for (let i = 0; i <= 70; i++) { const a = i / 70 * Math.PI * 4.2; const r = 3.4 + 0.35 * Math.sin(a * 3); pts.push(new T.Vector3(Math.cos(a) * r, 0.4 + i * 0.012, Math.sin(a) * r)); }
    pts.unshift(new T.Vector3(3.4, 0.4, 5.5)); pts.push(new T.Vector3(-1.4, 1, 6.2));
    G.add(mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 160, d.dom[0] === "power" ? 0.2 : 0.32, 8), mat(new T.Color(d.color).getHex(), { r: 0.5 })));
    if (d.ends[0] && d.ends[0] !== "bt") { const a = M3.plug(d.ends[0], d.color).obj; a.position.set(3.4, 0.6, 9); a.rotation.y = Math.PI; a.scale.setScalar(1.15); G.add(a); const b = M3.plug(d.ends[1], d.color).obj; b.position.set(-1.4, 1, 9.8); b.rotation.y = Math.PI; b.scale.setScalar(1.15); G.add(b); }
    if (d.conv) { const b = M3.booster(); b.position.set(3.3, 0.6, 1); b.scale.setScalar(1.1); G.add(b); }
    return G;
  };
  M3.adapterIcon = id => { const G = new T.Group(), a = M3.adapter(id); a.obj.rotation.y = 0.9; a.obj.position.set(-1, 0.8, 0); G.add(a.obj); const p = M3.plug(R.ADAPTERS[id].gives, "#f0c020").obj; p.scale.setScalar(0.6); p.rotation.y = 0.9 + Math.PI; p.position.set(-1, 0.8, 0); return G; };
  M3.cellIcon = id => { const G = new T.Group(), n9 = R.CELLS[id].form === "9V", col = { eneloop: 0xf2f4f6, eneloop_pro: 0x24262a, alkaline: 0xb07a2a, alk9v: 0x24262a }[id]; if (n9) { G.add(mesh(rbox(2.6, 4.8, 1.7, 0.2, 0.1), mat(col, { r: 0.35 }))); [-0.6, 0.6].forEach(x => G.add(mesh(cyl(0.35, 0.35, 0.4, 16), steel(), x, 5, 0))); G.add(mesh(new T.BoxGeometry(2.64, 1.2, 1.74), mat(0xd9a52a, { m: 0.6, r: 0.3 }), 0, 3.9, 0)); } else [-1.7, 0, 1.7].forEach(x => { G.add(mesh(cyl(0.72, 0.72, 4.7, 24), mat(col, { r: 0.3 }), x, 2.35, 0)); G.add(mesh(cyl(0.735, 0.735, 0.9, 24), mat(id === "eneloop" ? 0x2f7fd0 : id === "eneloop_pro" ? 0xc9c9c9 : 0x151515, { r: 0.3 }), x, 3.7, 0)); G.add(mesh(cyl(0.27, 0.27, 0.3, 16), steel(), x, 4.85, 0)); }); return G; };
})(window);
