/* ---------------------------------------------------------------------------
   scene.js : the 3D world. Draws whatever state it is given and reports what
   the player clicks, drags and connects. Holds no rig data of its own.
--------------------------------------------------------------------------- */
(function (g) {
  const R = g.RIG, T = g.THREE, M3 = R.models;
  const S = (R.scene = {});
  for (const k in R.GEAR) R.GEAR[k].key = k;
  const KIND = { audio: 0xff8a3c, midi: 0x6d9bff, power: 0xffd83a, usb: 0xe9e6da, multi: 0xe9e6da, bt: 0x7fd0ff, ctrl: 0x9aa39a };
  const DOMCOL = { audio: "#ff8a3c", midi: "#6d9bff", power: "#ffd83a", usb: "#e9e6da", bt: "#7fd0ff" };
  S.DOMCOL = DOMCOL; S.on = {}; S.opts = { tidy: false, tags: true, mode: "solid" };
  let ren, cam, ctl, scene, world, rigG, cabG, uiG, wireT, el, over, tags, sun, st, ev, sel = null, dirty = true, sky;
  const nodes = {}, cabs = {}, V = (x, y, z) => new T.Vector3(x, y, z);
  const need = (S.need = () => { dirty = true; });

  /* ================================================================ sky, water, mountains */
  const SKIES = {
    dusk: { t: "Mojave dusk", top: "#26356e", mid: "#8a7fb4", hor: "#f2b98c", cloud: "#ffe0c4", shade: "#8b6f94", sun: "#ffd9a8", dir: [-0.62, 0.42, -0.5], si: 3.1, amb: "#8f8fc4", ai: 1.5, sea: "#3a4f7c" },
    day: { t: "Default sky", top: "#2458a8", mid: "#6fa0d8", hor: "#dbe6ea", cloud: "#ffffff", shade: "#9fb2c8", sun: "#fff6e0", dir: [-0.45, 0.75, -0.2], si: 3.0, amb: "#a9c0dc", ai: 1.6, sea: "#2b5f86" },
    fog: { t: "Tidal fog", top: "#7d8c90", mid: "#a9b3ae", hor: "#d9d8c8", cloud: "#eceade", shade: "#93a09c", sun: "#fff8e4", dir: [0.4, 0.7, -0.35], si: 2.2, amb: "#c0c8c4", ai: 1.9, sea: "#5d7374" },
    night: { t: "Second moon", top: "#04060f", mid: "#141a3c", hor: "#3d3a6b", cloud: "#5a5f94", shade: "#1a1d3c", sun: "#c4d4ff", dir: [0.5, 0.6, -0.45], si: 2.3, amb: "#5f6bb0", ai: 1.5, sea: "#0e1838", stars: 1 }
  };
  S.SKIES = SKIES;
  const N = (() => { /* value noise */
    const p = new Float32Array(65536); let s = 1337; for (let i = 0; i < 65536; i++) { s = (s * 1103515245 + 12345) & 0x7fffffff; p[i] = s / 0x7fffffff; }
    const at = (x, y) => p[((x & 255) << 8) | (y & 255)], f = t => t * t * (3 - 2 * t);
    const n = (x, y) => { const X = Math.floor(x), Y = Math.floor(y), u = f(x - X), v = f(y - Y); return (at(X, Y) * (1 - u) + at(X + 1, Y) * u) * (1 - v) + (at(X, Y + 1) * (1 - u) + at(X + 1, Y + 1) * u) * v; };
    return { fbm: (x, y, o) => { let a = 0.5, r = 0; for (let i = 0; i < o; i++) { r += a * n(x, y); x = x * 2.03 + 17; y = y * 2.03 + 9; a *= 0.5; } return r; }, ridge: (x, y, o) => { let a = 0.5, r = 0; for (let i = 0; i < o; i++) { const k = 1 - Math.abs(2 * n(x, y) - 1); r += a * k * k; x = x * 2.1 + 31; y = y * 2.1 + 5; a *= 0.48; } return r; } };
  })();
  function makeWorld() {
    world = new T.Group(); scene.add(world);
    sky = new T.Mesh(new T.SphereGeometry(5200, 48, 32), new T.ShaderMaterial({
      side: T.BackSide, depthWrite: false, fog: false,
      uniforms: { top: { value: new T.Color() }, mid: { value: new T.Color() }, hor: { value: new T.Color() }, cloud: { value: new T.Color() }, shade: { value: new T.Color() }, sunc: { value: new T.Color() }, sd: { value: V(0, 1, 0) }, stars: { value: 0 } },
      vertexShader: "varying vec3 d; void main(){ d=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }",
      fragmentShader: `varying vec3 d; uniform vec3 top,mid,hor,cloud,shade,sunc,sd; uniform float stars;
        float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
        float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
        float fb(vec2 p){ float a=.5,r=0.; for(int i=0;i<6;i++){ r+=a*n(p); p=p*2.03+vec2(17.,9.); a*=.5; } return r; }
        void main(){ vec3 v=normalize(d); float y=max(v.y,0.); vec3 c=mix(hor,mid,smoothstep(0.,.22,y)); c=mix(c,top,smoothstep(.15,.75,y));
          float s=max(dot(v,normalize(sd)),0.);
          if(stars>.5){ vec2 g=vec2(atan(v.z,v.x)*90.,v.y*140.); float k=step(.985,h(floor(g))); vec2 q=fract(g)-.5; c+=k*smoothstep(.32,.0,length(q))*smoothstep(.05,.3,y); }
          c+=sunc*(pow(s,900.)*2.+pow(s,60.)*.28+pow(s,6.)*.13);
          if(v.y>.015){ vec2 p=v.xz/(v.y+.09)*.85; float f=fb(p+vec2(3.1,8.7)); float f2=fb(p*1.02+normalize(sd).xz*.1+vec2(3.1,8.7)); float m=smoothstep(.47,.72,f)*smoothstep(.015,.17,v.y); float lit=clamp((f-f2)*5.+.62,0.,1.); c=mix(c,mix(shade,cloud,lit),m*.92); }
          gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
        }`
    })); world.add(sky);
    /* water */
    const nm = M3.tex(256, 256, (c, w, h) => { const im = c.createImageData(w, h), H = (x, y) => { x = (x + w) % w; y = (y + h) % h; const a = x / w, b = y / h; const s = (u, v) => N.fbm(u * 9, v * 26, 4); return s(a, b) * (1 - a) + s(a + 1, b) * a; }; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4; im.data[i] = 128 + (H(x - 1, y) - H(x + 1, y)) * 900; im.data[i + 1] = 128 + (H(x, y - 1) - H(x, y + 1)) * 900; im.data[i + 2] = 255; im.data[i + 3] = 255; } c.putImageData(im, 0, 0); });
    nm.colorSpace = T.NoColorSpace; nm.wrapS = nm.wrapT = T.RepeatWrapping; nm.repeat.set(46, 46);
    const water = new T.Mesh(new T.PlaneGeometry(10400, 10400), new T.MeshStandardMaterial({ color: 0x2b4f76, roughness: 0.12, metalness: 0.55, normalMap: nm, normalScale: new T.Vector2(0.5, 0.5), envMapIntensity: 1.1 }));
    water.rotation.x = -Math.PI / 2; water.position.y = -95; world.add(water); world.water = water;
    /* fractal mountains in a ring, low enough to leave some sky */
    const land = (na, nr, m) => {
      const pos = [], idx = [], H = (x, z) => { const r = Math.hypot(x, z), k = T.MathUtils.smoothstep(r, 1100, 2300) * (1 - 0.6 * T.MathUtils.smoothstep(r, 3300, 3900)), big = 0.35 + 1.5 * T.MathUtils.smoothstep(N.fbm(x / 1100 + 40, z / 1100 + 11, 3), 0.3, 0.62); return -150 + k * (75 + big * (330 * Math.pow(N.ridge(x / 620 + 7, z / 620 + 3, 8), 1.6) + 60 * N.fbm(x / 120, z / 120, 5))); };
      for (let j = 0; j <= nr; j++) for (let i = 0; i <= na; i++) { const a = (i % na) / na * Math.PI * 2, r = 1050 + 2900 * Math.pow(j / nr, 1.15), x = Math.cos(a) * r, z = Math.sin(a) * r; pos.push(x, H(x, z), z); }
      for (let j = 0; j < nr; j++) for (let i = 0; i < na; i++) { const p = j * (na + 1) + i, q = p + na + 1; idx.push(p, p + 1, q, p + 1, q + 1, q); }
      const q = new T.BufferGeometry(); q.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); q.setIndex(idx); q.computeVertexNormals();
      const nn = q.attributes.normal, n = pos.length / 3, col = new Float32Array(n * 3), c = new T.Color(), C = ["#b39c68", "#66723f", "#735f4b", "#8f8176", "#f4f1ec"].map(x => new T.Color(x)), t = [[-92, 0], [-66, 1], [20, 2], [130, 3], [215, 4]];
      for (let i = 0; i < n; i++) { const y = pos[i * 3 + 1] + 60 * (N.fbm(pos[i * 3] / 60, pos[i * 3 + 2] / 60, 4) - 0.5); let k = 0; while (k < 3 && y > t[k + 1][0]) k++; c.copy(C[t[k][1]]).lerp(C[t[k + 1][1]], T.MathUtils.clamp((y - t[k][0]) / (t[k + 1][0] - t[k][0]), 0, 1)); if (nn.getY(i) < 0.8) c.lerp(C[2], 0.5); c.multiplyScalar(0.82 + 0.4 * N.fbm(pos[i * 3] / 22, pos[i * 3 + 2] / 22, 3)); c.toArray(col, i * 3); }
      q.setAttribute("color", new T.BufferAttribute(col, 3)); return new T.Mesh(q, m);
    };
    world.land = land(1300, 64, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, envMapIntensity: 0.25, side: T.DoubleSide })); world.add(world.land);
    world.lwire = land(130, 12, new T.MeshBasicMaterial()); world.lwire.visible = false; world.add(world.lwire);
    /* the obligatory chrome spheres, which really do reflect the scene */
    const rt = new T.WebGLCubeRenderTarget(512, { type: T.HalfFloatType, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter }); S.cube = new T.CubeCamera(5, 9000, rt); S.cube.position.set(-160, 18, -420); scene.add(S.cube);
    const chrome = new T.MeshBasicMaterial({ color: 0xf2f2f6, envMap: rt.texture }); world.balls = [[-160, 18, -420, 58], [-84, -42, -330, 22], [250, 6, 470, 64]].map(([x, y, z, r]) => { const b = new T.Mesh(new T.SphereGeometry(r, 72, 48), chrome); b.position.set(x, y, z); world.add(b); return b; });
  }
  let mt = 0; const mirror = () => { clearTimeout(mt); mt = setTimeout(() => { if (S.opts.mode === "wire") return; world.balls.forEach(b => { b.visible = false; }); S.cube.update(ren, scene); world.balls.forEach(b => { b.visible = true; }); need(); }, 120); };
  S.setSky = id => {
    const k = SKIES[id], u = sky.material.uniforms; S.opts.sky = id;
    u.top.value.set(k.top); u.mid.value.set(k.mid); u.hor.value.set(k.hor); u.cloud.value.set(k.cloud); u.shade.value.set(k.shade); u.sunc.value.set(k.sun); u.sd.value.set(...k.dir); u.stars.value = k.stars || 0;
    sun.color.set(k.sun); sun.intensity = k.si; sun.position.set(...k.dir).normalize().multiplyScalar(260).add(sun.target.position); S.hemi.color.set(k.amb); S.hemi.intensity = k.ai;
    scene.fog = new T.Fog(k.hor, 900, 4700); world.water.material.color.set(k.sea);
    const pm = new T.PMREMGenerator(ren), es = new T.Scene(), keep = world.parent; const parts = [sky, world.land, world.water]; const wm = world.water.material; world.water.material = new T.MeshBasicMaterial({ color: k.sea });
    parts.forEach(p => es.add(p)); es.add(new T.HemisphereLight(k.amb, "#5a4a3a", 2)); const l2 = new T.DirectionalLight(k.sun, 2.5); l2.position.set(...k.dir); es.add(l2);
    const cm = pm.fromScene(es, 0, 1, 9000); world.water.material = wm; parts.forEach(p => world.add(p)); if (scene.environment) scene.environment.dispose(); scene.environment = cm.texture; pm.dispose(); mirror(); need();
  };

  /* ================================================================ the table */
  function makeTable() {
    const t = R.TABLE, w = t.x1 - t.x0 + 12, d = t.z1 - t.z0 + 12, cx = (t.x0 + t.x1) / 2, cz = (t.z0 + t.z1) / 2;
    const G = new T.Group(); G.position.set(cx, 0, cz); scene.add(G); S.table = G;
    const px = 11, map = M3.tex(w * px, d * px, (c, W, H) => {
      c.fillStyle = "#d9d2c1"; c.fillRect(0, 0, W, H); const im = c.getImageData(0, 0, W, H), D = im.data;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 4, a = N.fbm(x / 240, y / 240, 5), v = Math.abs(Math.sin((x / 260 + y / 420 + a * 5.2) * 3.1)); const k = Math.pow(1 - v, 14) * 0.2, b = 0.92 + a * 0.16; D[i] = 214 * b - 64 * k; D[i + 1] = 206 * b - 58 * k; D[i + 2] = 190 * b - 40 * k; }
      c.putImageData(im, 0, 0);
      const X = v => (v - t.x0 + 6) * px, Y = v => (v - t.z0 + 6) * px;
      for (let v = t.x0; v <= t.x1; v += 2) { const M = v % 10 === 0; c.strokeStyle = M ? "rgba(58,74,108,.42)" : "rgba(58,74,108,.12)"; c.lineWidth = M ? 1.6 : 1; c.beginPath(); c.moveTo(X(v), Y(t.z0)); c.lineTo(X(v), Y(t.z1)); c.stroke(); }
      for (let v = t.z0; v <= t.z1; v += 2) { const M = v % 10 === 0; c.strokeStyle = M ? "rgba(58,74,108,.42)" : "rgba(58,74,108,.12)"; c.lineWidth = M ? 1.6 : 1; c.beginPath(); c.moveTo(X(t.x0), Y(v)); c.lineTo(X(t.x1), Y(v)); c.stroke(); }
    });
    const side = M3.mat(0xb5aa94, { r: 0.55 }), slab = new T.Mesh(M3.rbox(w, 5, d, 2, 0.8), side); slab.position.y = -5.12; slab.receiveShadow = true; G.add(slab);
    const top = new T.Mesh(new T.PlaneGeometry(w - 1.7, d - 1.7), new T.MeshStandardMaterial({ map, roughness: 0.34, envMapIntensity: 0.35 })); top.rotation.x = -Math.PI / 2; top.position.y = -0.1; top.receiveShadow = true; G.add(top); S.top = top;
    const col = new T.Mesh(new T.CylinderGeometry(16, 24, 100, 40), side); col.position.y = -55; G.add(col);
    const gl = []; for (let v = t.x0; v <= t.x1; v += 10) gl.push(v - cx, 0, t.z0 - cz, v - cx, 0, t.z1 - cz); for (let v = t.z0 + 8; v <= t.z1; v += 10) gl.push(t.x0 - cx, 0, v - cz, t.x1 - cx, 0, v - cz);
    const lg = new T.BufferGeometry(); lg.setAttribute("position", new T.Float32BufferAttribute(gl, 3)); S.wgrid = new T.LineSegments(lg, new T.LineBasicMaterial({ color: 0x5d5a52 })); S.wgrid.visible = false; G.add(S.wgrid);
  }

  /* ================================================================ ports */
  const localPort = (d, p) => {
    const [w, h, dp] = d.size, y = p.y !== undefined ? p.y : d.key === "microkorg" ? 3.5 : Math.min(h * 0.5, 2.1);
    if (p.side === "back") return { p: V((p.u - 0.5) * w, y, -dp / 2), n: V(0, 0, -1) };
    if (p.side === "front") return { p: V((p.u - 0.5) * w, y, dp / 2), n: V(0, 0, 1) };
    if (p.side === "left") return { p: V(-w / 2, y, (p.u - 0.5) * dp), n: V(-1, 0, 0) };
    if (p.side === "right") return { p: V(w / 2, y, (p.u - 0.5) * dp), n: V(1, 0, 0) };
    return { p: V((p.u - 0.5) * w * 0.8, h, 0), n: V(0, 1, 0) };
  };
  S.portWorld = ref => {
    const n = R.node(st, ref.n), d = R.def(n.type, st), l = localPort(d, d.ports.find(p => p.id === ref.p)), q = new T.Quaternion().setFromAxisAngle(V(0, 1, 0), -(n.rot || 0) * Math.PI / 2);
    return { p: l.p.applyQuaternion(q).add(V(n.x, 0, n.z)), n: l.n.applyQuaternion(q) };
  };
  S.dist = (a, b) => S.portWorld(a).p.distanceTo(S.portWorld(b).p);
  const hitG = new T.SphereGeometry(1, 8, 6), ringG = new T.TorusGeometry(0.62, 0.17, 8, 20), holeG = new T.CylinderGeometry(0.5, 0.5, 0.1, 18);

  function buildNode(n) {
    const d = R.def(n.type, st), G = new T.Group(), body = M3.make(d); G.add(body); G.userData.node = n.id; body.traverse(o => { if (o.isMesh) o.userData.node = n.id; });
    const ports = {};
    d.ports.forEach(p => {
      const L = localPort(d, p), pg = new T.Group(); pg.position.copy(L.p); pg.quaternion.setFromUnitVectors(V(0, 0, 1), L.n);
      const small = p.jack === "jmini" || p.jack === "dc" || p.kind === "bt" || d.size[1] < 1 ? 0.62 : p.jack === "din" || p.jack === "combo" || p.jack === "xlr3m" ? 1.3 : 0.95;
      const rm = new T.MeshStandardMaterial({ color: KIND[p.kind], emissive: KIND[p.kind], emissiveIntensity: 0.25, roughness: 0.3, metalness: 0.4 });
      const ring = new T.Mesh(ringG, rm); ring.scale.setScalar(small); pg.add(ring);
      const hole = new T.Mesh(holeG, M3.mat(0x060607, { r: 0.8 })); hole.rotation.x = Math.PI / 2; hole.scale.setScalar(small); pg.add(hole);
      if (p.kind === "bt") { const a = new T.Mesh(new T.SphereGeometry(0.42, 16, 12), rm); a.position.z = 0.6; pg.add(a); }
      const hit = new T.Mesh(hitG); hit.visible = false; hit.scale.setScalar(p.jack === "jts" || p.jack === "jtrs" ? 1.0 : 1.15); hit.position.z = 0.6; hit.userData.port = { n: n.id, p: p.id }; pg.add(hit);
      if (p.lead) { /* loose plug on a short tail */
        const tail = new T.Group(), pl = M3.plug(p.lead, R.CABLES.lead.color), y = L.p.y, c = new T.CatmullRomCurve3([V(0, 0, 0), V(0, 0, 1), V(0, -y + 0.5, 2.6), V(0.4, -y + 0.35, 4.6)]);
        tail.add(new T.Mesh(new T.TubeGeometry(c, 16, 0.16, 6), M3.mat(0x1c1c1f))); pl.obj.position.set(0.4, -y + 0.6, 4.6 + pl.len); pl.obj.rotation.y = Math.PI; tail.add(pl.obj); tail.traverse(o => { o.castShadow = true; }); pg.add(tail);
        const h2 = hit.clone(); h2.userData = { port: { n: n.id, p: p.id } }; h2.scale.setScalar(1.7); h2.position.set(0.4, -y + 0.6, 5.6); tail.add(h2); pg.userData.tail = tail;
      }
      G.add(pg); ports[p.id] = { ring, rm, pg, hit, def: p, scale: small };
    });
    const flag = new T.Mesh(new T.ConeGeometry(1.1, 2.4, 4), new T.MeshStandardMaterial({ color: 0xff4030, emissive: 0xff3020, emissiveIntensity: 0.6, roughness: 0.25 })); flag.rotation.x = Math.PI; flag.position.y = d.size[1] + 4.2; flag.castShadow = true; flag.visible = false; G.add(flag);
    rigG.add(G); return (nodes[n.id] = { G, ports, type: n.type, flag, d, h: d.size[1] });
  }

  /* ================================================================ cable routing: A* over the table grid, around the gear */
  const CS = 1.5, GX = Math.ceil((R.TABLE.x1 - R.TABLE.x0) / CS), GZ = Math.ceil((R.TABLE.z1 - R.TABLE.z0) / CS), NC = GX * GZ;
  const block = new Float32Array(NC), used = new Uint8Array(NC), gs = new Float32Array(NC), from = new Int32Array(NC), dirs = new Int8Array(NC), DOMI = { audio: 1, midi: 2, power: 3, usb: 4, bt: 5 };
  const cell = (x, z) => T.MathUtils.clamp(Math.floor((z - R.TABLE.z0) / CS), 0, GZ - 1) * GX + T.MathUtils.clamp(Math.floor((x - R.TABLE.x0) / CS), 0, GX - 1);
  const center = i => [R.TABLE.x0 + (i % GX + 0.5) * CS, R.TABLE.z0 + (Math.floor(i / GX) + 0.5) * CS];
  function fillBlocks() {
    block.fill(0);
    st.nodes.forEach(n => { const [a, b] = R.foot(R.def(n.type, st), n.rot || 0); for (let z = n.z - b - 1.6; z <= n.z + b + 1.6; z += CS / 2) for (let x = n.x - a - 1.6; x <= n.x + a + 1.6; x += CS / 2) { if (x < R.TABLE.x0 || x > R.TABLE.x1 || z < R.TABLE.z0 || z > R.TABLE.z1) continue; const i = cell(x, z), inn = Math.abs(x - n.x) < a + 0.4 && Math.abs(z - n.z) < b + 0.4; block[i] = Math.max(block[i], inn ? 40 : 1.2); } });
  }
  function astar(s, e, dom, tidy) {
    if (s === e) return [s];
    gs.fill(1e9); from.fill(-1); const heap = [], hv = [], ex = e % GX, ez = Math.floor(e / GX);
    const push = (i, f) => { let k = heap.length; heap.push(i); hv.push(f); while (k) { const p = (k - 1) >> 1; if (hv[p] <= f) break; heap[k] = heap[p]; hv[k] = hv[p]; k = p; } heap[k] = i; hv[k] = f; };
    const pop = () => { const r = heap[0], i = heap.pop(), f = hv.pop(); if (heap.length) { let k = 0; for (;;) { let c = 2 * k + 1; if (c >= heap.length) break; if (c + 1 < heap.length && hv[c + 1] < hv[c]) c++; if (hv[c] >= f) break; heap[k] = heap[c]; hv[k] = hv[c]; k = c; } heap[k] = i; hv[k] = f; } return r; };
    const H = i => { const a = Math.abs(i % GX - ex), b = Math.abs(Math.floor(i / GX) - ez); return (tidy ? 0.55 * (a + b) : Math.max(a, b) + 0.41 * Math.min(a, b)) * 0.98; };
    const D = tidy ? [[1, 0], [0, 1], [-1, 0], [0, -1]] : [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
    gs[s] = 0; dirs[s] = -1; push(s, H(s)); let guard = 0;
    while (heap.length && guard++ < 40000) {
      const i = pop(); if (i === e) break; const x = i % GX, z = Math.floor(i / GX);
      for (let k = 0; k < D.length; k++) {
        const nx = x + D[k][0], nz = z + D[k][1]; if (nx < 0 || nz < 0 || nx >= GX || nz >= GZ) continue; const j = nz * GX + nx;
        const len = D[k][0] && D[k][1] ? 1.41 : 1, u = used[j]; let c = 1 + block[j];
        if (u) c += tidy ? (u === dom ? -0.4 : 3) : u === dom ? 0.35 : 0.8;
        let q = gs[i] + len * c; if (dirs[i] >= 0 && dirs[i] !== k) q += tidy ? 2.5 : 0.25;
        if (q < gs[j] - 1e-4) { gs[j] = q; from[j] = i; dirs[j] = k; push(j, q + H(j)); }
      }
    }
    const out = []; let i = e; while (i >= 0 && out.length < 4000) { out.push(i); i = from[i]; } return out.reverse();
  }
  const relax = (p, it) => { for (let k = 0; k < it; k++) p = p.map((v, i) => (i && i < p.length - 1 ? v.clone().multiplyScalar(2).add(p[i - 1]).add(p[i + 1]).multiplyScalar(0.25) : v)); return p; };

  /* ================================================================ cables */
  function buildCable(c, idx) {
    const cd = R.CABLES[c.cable], pa = R.port(st, c.a), pb = R.port(st, c.b), G = new T.Group(), dom = R.domainOf(pa, pb), col = cd === R.CABLES.lead ? DOMCOL[dom] : cd.color;
    const e = c.cable === "lead" ? [pa.lead ? null : pb.lead, pb.lead ? null : pa.lead] : c.flip ? [cd.ends[1], cd.ends[0]] : cd.ends;
    const end = (ref, plug, ads, captive) => {
      const w = S.portWorld(ref); let off = 0; if (captive) return { s: w.p.clone().addScaledVector(w.n, 0.1), n: w.n, off: 0 };
      if (cd.wireless) return { s: w.p.clone().addScaledVector(w.n, 0.9), n: w.n, off: 0 };
      const E = new T.Group(); E.position.copy(w.p); E.quaternion.setFromUnitVectors(V(0, 0, 1), w.n);
      [...ads].reverse().forEach(a => { const m = M3.adapter(a); m.obj.position.z = off; E.add(m.obj); off += m.len; });
      const m = M3.plug(plug, col, c.cable === "tspatch"); m.obj.position.z = off; E.add(m.obj); off += m.len; E.traverse(o => { o.castShadow = true; }); G.add(E);
      return { s: w.p.clone().addScaledVector(w.n, off), n: w.n, off };
    };
    const A = end(c.a, e[0], c.adA || [], !!pa.lead), B = end(c.b, e[1], c.adB || [], !!pb.lead);
    let curve, r = dom === "power" ? 0.17 : dom === "midi" ? 0.3 : cd.ends[0] === "mini" || cd.ends[0] === "usbc" || cd.ends[0] === "usba" ? 0.2 : 0.28; let len = 0;
    if (cd.wireless) {
      const m = A.s.clone().add(B.s).multiplyScalar(0.5); m.y += 14 + A.s.distanceTo(B.s) * 0.2; curve = new T.CatmullRomCurve3([A.s, m, B.s]);
      const sm = new T.MeshStandardMaterial({ color: 0x9fdcff, emissive: 0x5fb8ff, emissiveIntensity: 1 }); for (let i = 1; i < 26; i++) { const b = new T.Mesh(new T.SphereGeometry(0.26, 8, 6), sm); b.position.copy(curve.getPoint(i / 26)); G.add(b); }
    } else {
      const oa = A.s.clone().addScaledVector(A.n, 2.2), ob = B.s.clone().addScaledVector(B.n, 2.2), di = DOMI[dom] || 1;
      const path = astar(cell(oa.x, oa.z), cell(ob.x, ob.z), di, S.opts.tidy); path.forEach(i => { if (!used[i]) used[i] = di; });
      const y = r + 0.03 + (idx % 5) * 0.045; let mid = path.map(i => { const [x, z] = center(i); return V(x, y, z); });
      const jit = ((idx * 37) % 7 - 3) * 0.12; mid.forEach(v => { v.x += jit; v.z += jit; });
      mid = relax(mid, S.opts.tidy ? 3 : 14).filter((_, i, a) => i % 2 === 0 || i === a.length - 1); if (mid.length > 3) mid = mid.slice(1, -1);
      const la = A.s.clone().addScaledVector(A.n, 1.1), lb = B.s.clone().addScaledVector(B.n, 1.1); la.y = A.s.y * 0.86; lb.y = B.s.y * 0.86;
      curve = new T.CatmullRomCurve3([A.s, la, ...mid, lb, B.s], false, "centripetal"); len = curve.getLength();
      let pc = curve; const segs = Math.min(420, Math.max(40, Math.round(len * 2.2)));
      if (cd.coiled && len > 26) { const n = Math.round(len * 14), pts = [], up = V(0, 1, 0), i0 = 0.3, i1 = 0.72; for (let i = 0; i <= n; i++) { const t = i / n, p = curve.getPointAt(t), tg = curve.getTangentAt(t), sd = tg.clone().cross(up).normalize(), w = T.MathUtils.smoothstep(t, i0, i0 + 0.04) * (1 - T.MathUtils.smoothstep(t, i1 - 0.04, i1)), a = t * len * 4.6; p.addScaledVector(sd, Math.cos(a) * 0.95 * w).addScaledVector(up, (Math.sin(a) * 0.95 + 0.95) * w); pts.push(p); } pc = new T.CatmullRomCurve3(pts); G.userData.coil = 1; }
      const tube = new T.Mesh(new T.TubeGeometry(pc, G.userData.coil ? Math.round(len * 14) : segs, r, 7), new T.MeshStandardMaterial({ color: col, roughness: 0.48, envMapIntensity: 0.6 })); tube.castShadow = tube.receiveShadow = true; tube.userData.conn = c.id; G.add(tube); G.userData.tube = tube;
      const fat = new T.Mesh(new T.TubeGeometry(curve, Math.round(segs / 3), 0.95, 5)); fat.visible = false; fat.userData.conn = c.id; G.add(fat);
      if (cd.conv) { const b = M3.booster(), t = Math.min(0.5, 9 / len + 0.12), p = curve.getPointAt(t), tg = curve.getTangentAt(t); b.position.set(p.x, 0.02, p.z); b.rotation.y = Math.atan2(tg.x, tg.z); b.traverse(o => { o.userData.conn = c.id; }); G.add(b); }
    }
    G.traverse(o => { if (o.isMesh) o.userData.conn = c.id; });
    const m = curve.getPointAt ? curve.getPointAt(0.5) : curve.getPoint(0.5); const total = len + A.off + B.off;
    cabG.add(G); cabs[c.id] = { G, mid: m, len: total, key: c, col }; return cabs[c.id];
  }
  S.lengths = () => { const o = {}; for (const k in cabs) o[k] = cabs[k].len; return o; };

  /* ================================================================ state -> scene */
  const dispose = o => { o.traverse(x => { if (x.geometry && x.geometry !== hitG && x.geometry !== ringG && x.geometry !== holeG) x.geometry.dispose(); }); o.removeFromParent(); };
  function place(n) { const N = nodes[n.id]; N.G.position.set(n.x, 0, n.z); N.G.rotation.y = -(n.rot || 0) * Math.PI / 2; }
  function recable(only) {
    fillBlocks(); used.fill(0);
    st.conns.forEach((c, i) => { if (only && !only.has(c.id)) return; if (cabs[c.id]) { dispose(cabs[c.id].G); delete cabs[c.id]; } buildCable(c, i); });
  }
  S.sync = (state, evalr) => {
    st = state; ev = evalr; const ids = new Set(st.nodes.map(n => n.id));
    for (const k in nodes) if (!ids.has(k) || nodes[k].type !== R.node(st, k).type || nodes[k].d !== R.def(R.node(st, k).type, st)) { dispose(nodes[k].G); delete nodes[k]; }
    st.nodes.forEach(n => { if (!nodes[n.id]) buildNode(n); place(n); });
    const cs = new Set(st.conns.map(c => c.id)); for (const k in cabs) if (!cs.has(k)) { dispose(cabs[k].G); delete cabs[k]; }
    recable(); paint(); mirror();
  };
  function paint() {
    const taken = {}; st.conns.forEach(c => { taken[c.a.n + "/" + c.a.p] = taken[c.b.n + "/" + c.b.p] = 1; });
    st.nodes.forEach(n => {
      const N = nodes[n.id], s = ev.nodes[n.id].status; N.flag.visible = S.opts.mode !== "wire" && (s === "fail" || s === "warn"); N.flag.material.color.set(s === "fail" ? 0xff3a28 : 0xffb52e); N.flag.material.emissive.set(s === "fail" ? 0xd81808 : 0xc27800);
      for (const p in N.ports) { const P = N.ports[p]; if (P.pg.userData.tail) P.pg.userData.tail.visible = !taken[n.id + "/" + p]; let on = 0.25, sc = 1; if (hot && hot.map) { const q = hot.map[n.id + "/" + p]; P.rm.color.set(q === undefined ? 0x3a3a3a : { ok: 0x4dff7a, tip: 0x4dff7a, warn: 0xffc23a, fail: 0xff4030 }[q]); P.rm.emissive.copy(P.rm.color); on = q === undefined ? 0 : 1; sc = q === undefined ? 0.8 : 1.35; } else { P.rm.color.set(KIND[P.def.kind]); P.rm.emissive.set(KIND[P.def.kind]); if (sel && sel.node === n.id) { on = 0.8; sc = 1.15; } } if (hover && hover.n === n.id && hover.p === p) { on = 1.4; sc *= 1.3; } P.rm.emissiveIntensity = on; P.ring.scale.setScalar(P.scale * sc); }
    });
    st.conns.forEach(c => { const C = cabs[c.id], e = ev.conns[c.id]; if (!C || !e || !C.G.userData.tube) return; const s = e.status; const m = C.G.userData.tube.material, on = sel && sel.conn === c.id, lit = S.lit && S.lit.has(c.id); m.color.set(s === "fail" ? "#ff2a1a" : C.col); m.emissive.set(on ? 0xd8301a : lit ? C.col : s === "fail" ? 0x8a1008 : 0); m.emissiveIntensity = on ? 0.9 : lit ? 0.75 : 0.5; });
    uiG.children.slice().forEach(dispose);
    if (sel && sel.node && nodes[sel.node]) { const n = R.node(st, sel.node), [a, b] = R.foot(nodes[sel.node].d, n.rot || 0), h = nodes[sel.node].h; const bx = new T.LineSegments(new T.EdgesGeometry(new T.BoxGeometry(a * 2 + 1.6, h + 1.4, b * 2 + 1.6)), new T.LineBasicMaterial({ color: 0xff2d1a })); bx.position.set(n.x, h / 2 + 0.6, n.z); uiG.add(bx); }
    need();
  }
  S.select = s => { sel = s; paint(); };
  S.highlight = set => { S.lit = set; paint(); };

  /* ================================================================ HTML tags that follow 3D points */
  const tmp = V(0, 0, 0);
  const project = v => { tmp.copy(v).project(cam); const w = el.clientWidth, h = el.clientHeight; return [(tmp.x + 1) / 2 * w, (1 - tmp.y) / 2 * h, tmp.z < 1]; };
  S.at = ref => { const w = ref.p ? S.portWorld(ref) : { p: V(R.node(st, ref.n).x, nodes[ref.n].h, R.node(st, ref.n).z), n: V(0, 0, 0) }, q = project(w.p.clone().addScaledVector(w.n, 0.6)), r = el.getBoundingClientRect(); return [q[0] + r.left, q[1] + r.top]; }; /* where something is on screen */
  function drawTags() {
    let html = ""; const esc = R.esc;
    if (S.opts.tags && st) st.conns.forEach((c, i) => { const C = cabs[c.id]; if (!C) return; const [x, y, v] = project(C.mid); if (v) html += `<i class="ctag${sel && sel.conn === c.id ? " on" : ""}" style="left:${x.toFixed(0)}px;top:${y.toFixed(0)}px;--c:${DOMCOL[ev.conns[c.id].dom] || "#ccc"}">${i + 1}</i>`; });
    const id = hot ? null : sel && sel.node;
    if (id && nodes[id]) {
      const d = nodes[id].d, list = d.ports.map(p => { const w = S.portWorld({ n: id, p: p.id }), q = project(w.p); return { p, x: q[0], y: q[1] }; }).sort((a, b) => a.x - b.x);
      const rows = []; list.forEach(L => { const wd = L.p.label.length * 6.1 + 16; let r = 0; while (rows[r] !== undefined && L.x - wd / 2 < rows[r] + 4) r++; rows[r] = L.x + wd / 2; const up = 24 + r * 19; html += `<b class="ptag" style="left:${L.x.toFixed(0)}px;top:${(L.y - up).toFixed(0)}px;--h:${up - 8}px;--c:#${KIND[L.p.kind].toString(16).padStart(6, "0")}">${esc(L.p.label)}</b>`; });
    }
    if (hover && st) { const n = R.node(st, hover.n); if (n && !(sel && sel.node === hover.n && !hot)) { const w = project(S.portWorld(hover).p), p = R.port(st, hover); html += `<b class="ptag big" style="left:${w[0].toFixed(0)}px;top:${(w[1] - 34).toFixed(0)}px;--h:22px;--c:#${KIND[p.kind].toString(16).padStart(6, "0")}">${esc(p.label)}</b>`; } }
    if (tags._h !== html) { tags.innerHTML = html; tags._h = html; }
  }

  /* ================================================================ pointer: orbit, drag, connect */
  const ray = new T.Raycaster(), mp = new T.Vector2(), plane = new T.Plane(V(0, 1, 0), 0); let hover = null, hot = null, drag = null, downAt = null, wire = null;
  const aim = e => { const r = el.getBoundingClientRect(); mp.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2); ray.setFromCamera(mp, cam); };
  const ground = () => { const v = V(0, 0, 0); return ray.ray.intersectPlane(plane, v) ? v : null; };
  function pick(portsOnly) {
    const hits = ray.intersectObjects([rigG, cabG], true).filter(h => h.object.userData.port || (!portsOnly && (h.object.userData.node || h.object.userData.conn)));
    if (!hits.length) return null; let best = null, bd = 1e9;
    hits.forEach(h => { if (h.object.userData.port && h.object.parent.parent && h.object.parent.type === "Group" && h.object.parent.visible === false) return; const d = h.distance - (h.object.userData.port ? 3.5 : 0) + (h.object.userData.conn && h.object.visible === false ? 0.8 : 0); if (d < bd) { bd = d; best = h.object.userData; } });
    return best;
  }
  const fire = (k, ...a) => S.on[k] && S.on[k](...a);
  S.startWire = (ref, cable) => {
    const map = {}; st.nodes.forEach(n => { if (n.id === ref.n) return; R.def(n.type, st).ports.forEach(p => { const o = R.options(st, ref, { n: n.id, p: p.id }); const list = cable ? o.list.filter(x => x.c.cable === cable) : o.list; if (list.length) map[n.id + "/" + p.id] = list[0].ev.status; }); });
    hot = { ref, cable, map }; paint();
  };
  S.stopWire = () => { hot = null; if (wire) { dispose(wire); wire = null; } if (st) paint(); };
  S.wiring = () => hot;
  function drawWire() {
    if (wire) { dispose(wire); wire = null; } if (!hot) return; const a = S.portWorld(hot.ref), b = hover ? S.portWorld(hover).p : ground(); if (!b) return;
    const m = a.p.clone().add(b).multiplyScalar(0.5); m.y = Math.max(a.p.y, b.y) + 3 + a.p.distanceTo(b) * 0.12; const ok = hover && hot.map[hover.n + "/" + hover.p];
    wire = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3([a.p, a.p.clone().addScaledVector(a.n, 3), m, b]), 40, 0.25, 7), new T.MeshStandardMaterial({ color: ok ? { ok: 0x4dff7a, tip: 0x4dff7a, warn: 0xffc23a, fail: 0xff4030 }[ok] : 0xffffff, emissive: 0x555555 })); scene.add(wire); need();
  }
  const snap = v => Math.round(v / R.GRID) * R.GRID;
  function bind() {
    const c = ren.domElement;
    c.addEventListener("pointerdown", e => {
      if (e.button) return; downAt = [e.clientX, e.clientY]; aim(e); const h = pick();
      if (h && h.port) {
        ctl.enabled = false; c.setPointerCapture(e.pointerId);
        if (hot && hot.click && (hot.ref.n !== h.port.n)) { const f = hot; S.stopWire(); fire("connect", f.ref, h.port, f.cable); drag = { kind: "none" }; return; }
        S.startWire(h.port, fire("armed")); drag = { kind: "wire" }; hover = h.port; return;
      }
      if (h && h.node) { ctl.enabled = false; c.setPointerCapture(e.pointerId); const n = R.node(st, h.node), p = ground(); drag = { kind: "node", id: h.node, dx: p ? n.x - p.x : 0, dz: p ? n.z - p.z : 0, ox: n.x, oz: n.z, on: false }; fire("select", { node: h.node }); return; }
      if (h && h.conn) { drag = { kind: "none" }; fire("select", { conn: h.conn }); return; }
      drag = { kind: "empty" };
    });
    c.addEventListener("pointermove", e => {
      aim(e); const far = downAt && Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) > 5;
      if (drag && drag.kind === "node") {
        if (!drag.on && !far) return; drag.on = true; const p = ground(); if (!p) return; const n = R.node(st, drag.id), d = R.def(n.type, st), x = snap(p.x + drag.dx), z = snap(p.z + drag.dz); if (x === n.x && z === n.z) return;
        const [a, b] = R.foot(d, n.rot || 0), t = R.TABLE; n.x = T.MathUtils.clamp(x, Math.ceil(t.x0 + a), Math.floor(t.x1 - a)); n.z = T.MathUtils.clamp(z, Math.ceil(t.z0 + b), Math.floor(t.z1 - b));
        drag.bad = R.overlaps(st, n.id, d, n.x, n.z, n.rot || 0, 0.2); place(n); const mine = new Set(st.conns.filter(k => k.a.n === n.id || k.b.n === n.id).map(k => k.id)); recable(mine); paint(); c.style.cursor = drag.bad ? "not-allowed" : "grabbing"; return;
      }
      const h = drag && drag.kind === "empty" ? null : pick(!!hot), nh = h && h.port ? h.port : null; const ch = (nh && nh.n + nh.p) !== (hover && hover.n + hover.p); hover = nh;
      if (hot) { drawWire(); if (ch) { paint(); fire("wirehover", hot.ref, hover, hot.cable); } return; }
      if (ch) paint(); c.style.cursor = nh ? "crosshair" : h && h.node ? "grab" : h && h.conn ? "pointer" : ""; fire("hover", h || null);
    });
    const up = e => {
      ctl.enabled = true; const far = downAt && Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) > 5; const D = drag; drag = null; downAt = null; if (!D) return;
      if (D.kind === "wire") { if (hover && hot && hover.n !== hot.ref.n) { const f = hot, t = hover; S.stopWire(); fire("connect", f.ref, t, f.cable); } else if (!far && hot) { hot.click = true; fire("select", { node: hot.ref.n, port: hot.ref.p }); fire("wirehover", hot.ref, null, hot.cable); } else S.stopWire(); }
      else if (D.kind === "node" && D.on) { const n = R.node(st, D.id); if (D.bad) { n.x = D.ox; n.z = D.oz; fire("say", "That spot is taken, so it went back."); fire("moved", null); } else fire("moved", D.id); c.style.cursor = ""; }
      else if (D.kind === "empty" && !far) { if (hot) S.stopWire(); fire("select", null); }
    };
    c.addEventListener("pointerup", up); c.addEventListener("pointercancel", up); c.addEventListener("pointerleave", () => { if (!drag && hover) { hover = null; paint(); } });
  }

  /* dragging something in from the library */
  let ghost = null;
  S.ghost = (type, cells) => { S.ghostEnd(); if (cells) { ghost = { cells }; return; } const d = R.def(type, st); const G = M3.make(d); scene.add(G); G.visible = false; const [a, b] = R.foot(d, 0), f = new T.Mesh(new T.PlaneGeometry(a * 2 + 1, b * 2 + 1), new T.MeshBasicMaterial({ color: 0x4dff7a, transparent: true, opacity: 0.45, depthWrite: false })); f.rotation.x = -Math.PI / 2; f.position.y = 0.05; G.add(f); ghost = { G, d, f }; };
  S.ghostMove = e => {
    if (!ghost) return null; const r = el.getBoundingClientRect(), inside = e.clientX > r.left && e.clientX < r.right && e.clientY > r.top && e.clientY < r.bottom && document.elementFromPoint(e.clientX, e.clientY) === ren.domElement; aim(e);
    if (ghost.cells) { const h = inside && pick(); ghost.hit = h && (h.node || (h.port && h.port.n)); return ghost.hit || null; }
    const p = inside && ground(); ghost.G.visible = !!p; ghost.at = null; if (p) { const [a, b] = R.foot(ghost.d, 0), t = R.TABLE, x = T.MathUtils.clamp(snap(p.x), Math.ceil(t.x0 + a), Math.floor(t.x1 - a)), z = T.MathUtils.clamp(snap(p.z), Math.ceil(t.z0 + b), Math.floor(t.z1 - b)), bad = R.overlaps(st, null, ghost.d, x, z, 0, 0.2); ghost.G.position.set(x, 0, z); ghost.f.material.color.set(bad ? 0xff4030 : 0x4dff7a); if (!bad) ghost.at = [x, z]; } need(); return ghost.at;
  };
  S.ghostEnd = () => { const gh = ghost; ghost = null; if (gh && gh.G) { dispose(gh.G); need(); } return gh ? gh.at || gh.hit || null : null; };

  /* ================================================================ camera and display modes */
  const VIEWS = { three: [[-14, 42, 72], [-1, 14, -14]], top: [[0, 112, -13.9], [0, 0, -14]], front: [[-2, 30, 82], [-2, 13, -12]], back: [[-2, 42, -100], [-3, 12, -14]], left: [[-112, 38, -8], [0, 7, -14]], right: [[112, 38, -8], [0, 7, -14]] };
  S.view = (k, now) => { const [p, t] = VIEWS[k], asp = el.clientWidth / el.clientHeight, f = asp < 1.5 ? Math.min(2.3, 1.5 / asp) : 1, P = V(...p).sub(V(...t)).multiplyScalar(f).add(V(...t)), p0 = cam.position.clone(), t0 = ctl.target.clone(), T1 = V(...t); if (now || S.calm) { cam.position.copy(P); ctl.target.copy(T1); ctl.update(); return need(); } const s = performance.now(); const go = n => { const k = Math.min(1, (n - s) / 650), q = k * k * (3 - 2 * k); cam.position.lerpVectors(p0, P, q); ctl.target.lerpVectors(t0, T1, q); ctl.update(); need(); if (k < 1) requestAnimationFrame(go); }; requestAnimationFrame(go); };
  S.focus = id => { const n = R.node(st, id); if (!n) return; const t0 = ctl.target.clone(), t1 = V(n.x, 0, n.z), off = cam.position.clone().sub(t0), s = performance.now(), L = off.length(), k1 = Math.min(1, 80 / L); const go = q => { const k = S.calm ? 1 : Math.min(1, (q - s) / 450), z = k * k * (3 - 2 * k); ctl.target.lerpVectors(t0, t1, z); cam.position.copy(ctl.target).addScaledVector(off, 1 + (k1 - 1) * z); ctl.update(); need(); if (k < 1) requestAnimationFrame(go); }; requestAnimationFrame(go); };
  const wireM = new T.MeshBasicMaterial({ color: 0x2b2824, wireframe: true });
  S.mode = m => { S.opts.mode = m; const w = m === "wire"; scene.overrideMaterial = w ? wireM : null; sky.visible = world.land.visible = world.water.visible = S.top.visible = !w; world.lwire.visible = S.wgrid.visible = w; world.balls.forEach(b => { b.visible = !w; }); if (!w) mirror(); scene.background = w ? new T.Color(0x96907f) : null; ren.shadowMap.enabled = !w; if (st) paint(); need(); };

  /* the slow top-to-bottom render, coarse blocks first */
  let running = 0;
  S.bryce = () => {
    if (S.opts.mode === "wire") { S.mode("solid"); fire("mode", "solid"); } ren.render(scene, cam); const src = ren.domElement, w = src.width, h = src.height, full = document.createElement("canvas"); full.width = w; full.height = h; full.getContext("2d").drawImage(src, 0, 0);
    if (S.calm) return; over.width = w; over.height = h; const x = over.getContext("2d"); x.imageSmoothingEnabled = false; over.style.display = "block"; const me = ++running, passes = [48, 24, 12, 6, 3, 1], small = passes.map(b => { const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w / b)); c.height = Math.max(1, Math.round(h / b)); c.getContext("2d").drawImage(full, 0, 0, c.width, c.height); return c; });
    x.fillStyle = "#96907f"; x.fillRect(0, 0, w, h); let p = 0, y = 0, last = performance.now(); fire("render", 0);
    const go = n => { if (me !== running) return; const dt = Math.min(60, n - last); last = n; y += h * dt / (190 + p * 75); const yy = Math.min(h, y); x.save(); x.beginPath(); x.rect(0, 0, w, yy); x.clip(); x.drawImage(small[p], 0, 0, w, h); x.restore(); if (yy < h) { x.fillStyle = "rgba(255,255,255,.75)"; x.fillRect(0, yy, w, 2); } if (y >= h) { p++; y = 0; } fire("render", (p + y / h) / passes.length); if (p < passes.length) requestAnimationFrame(go); else { over.style.display = "none"; fire("render", 1); } }; requestAnimationFrame(go);
  };
  S.stopBryce = () => { if (over && over.style.display !== "none") { running++; over.style.display = "none"; fire("render", 1); } };
  S.picture = () => { ren.render(scene, cam); return ren.domElement.toDataURL("image/png"); };

  /* ================================================================ library thumbnails */
  S.thumbs = (jobs, w, h) => {
    const r = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); r.setSize(w * 2, h * 2, false); const s = new T.Scene(), c = new T.PerspectiveCamera(26, w / h, 0.1, 500), k = new T.DirectionalLight(0xfff0d8, 3.4), f = new T.HemisphereLight(0xc4d0ff, 0x6b5a46, 2.2); k.position.set(-4, 8, 5); s.add(k, f);
    jobs.forEach(({ make, canvas }) => { const o = make(); s.add(o); const b = new T.Box3().setFromObject(o), z = b.getBoundingSphere(new T.Sphere()); const dir = V(-0.35, 0.75, 1).normalize(); c.position.copy(z.center).addScaledVector(dir, z.radius / Math.sin(13 * Math.PI / 180) * 0.8); c.lookAt(z.center); r.render(s, c); canvas.width = w * 2; canvas.height = h * 2; canvas.getContext("2d").drawImage(r.domElement, 0, 0); s.remove(o); });
    r.dispose(); r.forceContextLoss();
  };

  S.init = box => {
    el = box; S.calm = g.matchMedia && g.matchMedia("(prefers-reduced-motion: reduce)").matches;
    ren = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); ren.setPixelRatio(Math.min(g.devicePixelRatio || 1, 2)); ren.shadowMap.enabled = true; ren.shadowMap.type = T.PCFShadowMap; el.appendChild(ren.domElement); ren.domElement.tabIndex = 0; ren.domElement.setAttribute("aria-label", "3D table with your gear. Every action is also available in the side panel.");
    over = document.createElement("canvas"); over.className = "over"; el.appendChild(over); tags = document.createElement("div"); tags.className = "tags"; el.appendChild(tags);
    scene = new T.Scene(); cam = new T.PerspectiveCamera(45, 1, 2, 9000); S.hemi = new T.HemisphereLight(0xffffff, 0x8a7458, 1.4); scene.add(S.hemi);
    sun = new T.DirectionalLight(0xffffff, 3); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -115, right: 115, top: 95, bottom: -95, near: 60, far: 460 }); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.05; sun.target.position.set(0, 0, -14); scene.add(sun, sun.target);
    rigG = new T.Group(); cabG = new T.Group(); uiG = new T.Group(); scene.add(rigG, cabG, uiG); makeWorld(); makeTable();
    ctl = new T.OrbitControls(cam, ren.domElement); ctl.enableDamping = false; ctl.maxPolarAngle = Math.PI * 0.497; ctl.minDistance = 22; ctl.maxDistance = 420; ctl.addEventListener("change", () => { S.stopBryce(); need(); });
    const fit = () => { const w = el.clientWidth, h = el.clientHeight; if (!w || !h) return; ren.setSize(w, h); cam.aspect = w / h; cam.updateProjectionMatrix(); need(); }; new ResizeObserver(fit).observe(el); fit(); S.setSky("dusk"); S.view("three", true); bind();
    const loop = () => { if (dirty) { dirty = false; ren.render(scene, cam); drawTags(); } requestAnimationFrame(loop); }; loop();
  };
})(window);
