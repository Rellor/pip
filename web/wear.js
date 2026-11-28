// Pip's clothes, made to fit Pip.
// His body is an egg with ears, two loose hands and two loose feet. Clothes used to be a few loose shapes scaled into a
// box somewhere near him: a sweater was a plank, a hat a cube. Now every piece of clothing is a garment that is shaped
// on his real body: a sweater follows the egg, a scarf lies around it, glasses sit on his eyes, mittens are on his
// hands and boots on his feet. And they move with him: sleeves reach from his shoulders to his hands wherever they go,
// what is on his hands and feet goes along with them, a cape and the end of a scarf swing when he walks.
//
// He still decides everything that makes it his: which garment, its colours, its pattern, and small things he puts on
// it (a bell, a badge, a feather). clothes.js keeps the list of garments and checks what he asks for; this file draws it.
//
//   dress(THREE, rig, c, mat) -> { parts: [objects added], tick(t, dt), lift }   (rig = { group, body, arms, feet })
//   undress(worn)                                                                 takes it off again

// ---- his body: an egg (an ellipsoid) in the space of rig.body
const B = { cy: 0.65, rx: 0.5, ry: 0.55, rz: 0.475 };
const kAt = (y) => Math.sqrt(Math.max(0, 1 - ((y - B.cy) / B.ry) ** 2));
// A point on his body at height y, turned phi round him (phi = PI/2 is the front), pushed d outwards along the skin.
function onBody(phi, y, d = 0) {
  const k = kAt(y);
  const x = B.rx * k * Math.cos(phi), z = B.rz * k * Math.sin(phi);
  let nx = x / (B.rx * B.rx), ny = (y - B.cy) / (B.ry * B.ry), nz = z / (B.rz * B.rz);
  const n = Math.hypot(nx, ny, nz) || 1;
  nx /= n; ny /= n; nz /= n;
  return [x + nx * d, y + ny * d, z + nz * d, nx, ny, nz];
}
const FRONT = Math.PI / 2, BACK = (3 * Math.PI) / 2;
const TOP = B.cy + B.ry; // 1.2
const hexOf = (v, fallback) => (/^#[0-9a-f]{6}$/i.test(String(v ?? '')) ? v : fallback);

export function dress(THREE, rig, c, mat) {
  const V3 = THREE.Vector3;
  const col = { a: hexOf(c.color, '#c9744a'), b: hexOf(c.color2, hexOf(c.color, '#f4e3c8')), c: hexOf(c.color3, hexOf(c.color2, '#3b2f2a')) };
  if (!c.color2) col.b = shade(col.a, 0.72);
  if (!c.color3) col.c = shade(col.a, 1.25);
  function shade(hex, k) { const n = parseInt(hex.slice(1), 16); const f = (v) => Math.max(0, Math.min(255, Math.round(v * k))); return `#${((f(n >> 16) << 16) | (f((n >> 8) & 255) << 8) | f(n & 255)).toString(16).padStart(6, '0')}`; }
  const M = (hex, opts = {}) => { const m = mat(hex, opts); m.side = THREE.DoubleSide; return m; };
  const parts = []; // { object, parent }
  const ticks = [];
  const anchors = {}; // where small things of his own can be put: top, front, back, left, right -> [x, y, z, nx, ny, nz] in the space of `anchorParent`
  let anchorParent = rig.body;
  const root = new THREE.Group(); // what is on his body
  const add = (o, parent = root) => { parent.add(o); return o; };
  const mesh = (geo, hex, opts) => { const m = new THREE.Mesh(geo, M(hex, opts)); m.castShadow = true; return m; };

  // ---- building blocks
  // Cloth that follows his body between two heights. pattern: stripes run round him, dots are sewn on afterwards.
  // (his pale tummy stands out a little from the egg: cloth that lies over it gets that much more room there)
  const tummyBump = (phi, y) => 0.03 * Math.max(0, Math.sin(phi)) ** 2 * Math.max(0, 1 - ((y - 0.5) / 0.36) ** 2);
  function shell(y0, y1, d, { phi0 = 0, phi1 = Math.PI * 2, rings = 14, segs = 40, flare = null, lift = null, colors = [col.a], bands = 0, narrow = null, tummy = true } = {}) {
    const pos = [], colr = [];
    const C = colors.map((h) => new THREE.Color(h));
    const P = (v, u) => {
      const y = y0 + (y1 - y0) * v;
      const [a, b] = narrow ? narrow(v) : [phi0, phi1];
      const phi = a + (b - a) * u;
      const p = onBody(phi, y, d + (flare ? flare(v, u, phi) : 0) + (tummy ? tummyBump(phi, y) : 0));
      if (lift) p[1] += lift(v);
      return p;
    };
    for (let i = 0; i < rings; i++) {
      const v0 = i / rings, v1 = (i + 1) / rings;
      const cc = C[bands ? Math.floor(((v0 + v1) / 2) * bands) % C.length : 0];
      for (let j = 0; j < segs; j++) {
        const u0 = j / segs, u1 = (j + 1) / segs;
        const a = P(v0, u0), b = P(v0, u1), e = P(v1, u1), f = P(v1, u0);
        for (const q of [a, b, e, a, e, f]) { pos.push(q[0], q[1], q[2]); colr.push(cc.r, cc.g, cc.b); }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(colr, 3));
    g.computeVertexNormals();
    const m = M('#ffffff');
    m.vertexColors = true;
    const o = new THREE.Mesh(g, m);
    o.castShadow = true;
    return o;
  }
  const patternColors = () => (c.pattern === 'stripes' ? [col.a, col.b] : [col.a]);
  const patternBands = (n) => (c.pattern === 'stripes' ? n : 0);
  // A round cord through points (a hem, a strap, the frame of his glasses).
  function cord(points, r, hex, { closed = false, seg = 48, opts } = {}) {
    const curve = new THREE.CatmullRomCurve3(points.map((p) => new V3(p[0], p[1], p[2])), closed, 'catmullrom', 0.5);
    return mesh(new THREE.TubeGeometry(curve, seg, r, 8, closed), hex, opts);
  }
  // A cord round his body at one height.
  const ring = (y, d, r, hex, { phi0 = 0, phi1 = Math.PI * 2, n = 28 } = {}) => {
    const full = phi1 - phi0 >= Math.PI * 2 - 0.001;
    const pts = [];
    for (let i = 0; i < (full ? n : n + 1); i++) { const phi = phi0 + ((phi1 - phi0) * i) / n; pts.push(onBody(phi, y, d + tummyBump(phi, y))); }
    return cord(pts, r, hex, { closed: full });
  };
  const ball = (r, hex, at, scale = [1, 1, 1], opts) => { const m = mesh(new THREE.SphereGeometry(r, 18, 14), hex, opts); m.position.set(at[0], at[1], at[2]); m.scale.set(...scale); return m; };
  // Something small sewn onto his body at a spot: it stands on the skin, pointing outwards.
  const sewn = (o, phi, y, d = 0) => { const p = onBody(phi, y, d + tummyBump(phi, y)); o.position.set(p[0], p[1], p[2]); o.lookAt(p[0] + p[3], p[1] + p[4], p[2] + p[5]); return o; };
  const dots = (y0, y1, d, hex, n = 12, phi0 = 0, phi1 = Math.PI * 2) => {
    if (c.pattern !== 'dots') return;
    for (let i = 0; i < n; i++) { // spread evenly, never the same row twice
      const u = (i * 0.618034) % 1, v = ((i * 0.38197) % 1) * 0.8 + 0.1;
      const o = mesh(new THREE.CircleGeometry(0.032, 12), hex);
      add(sewn(o, phi0 + (phi1 - phi0) * u, y0 + (y1 - y0) * v, d + 0.004));
    }
  };
  const bodyAnchors = (y, d) => { anchors.front = onBody(FRONT, y, d); anchors.back = onBody(BACK, y, d); anchors.left = onBody(Math.PI, y, d); anchors.right = onBody(0, y, d); anchors.top = anchors.front; };

  // ---- sleeves: from his shoulder to his hand, wherever the hand is
  function sleeves(hex, cuffHex, r0 = 0.125, r1 = 0.1) {
    [-1, 1].forEach((s, i) => {
      const tubeM = mesh(new THREE.CylinderGeometry(r1, r0, 1, 14, 1, true), hex);
      rig.group.add(tubeM);
      parts.push({ object: tubeM, parent: rig.group });
      const cuff = mesh(new THREE.TorusGeometry(r1 + 0.005, 0.03, 8, 18), cuffHex);
      rig.group.add(cuff);
      parts.push({ object: cuff, parent: rig.group });
      const shoulder = new V3(), hand = new V3(), dir = new V3(), up = new V3(0, 1, 0), q = new THREE.Quaternion();
      ticks.push(() => {
        rig.body.updateMatrix();
        shoulder.set(s * 0.4, 0.5, 0.04).applyMatrix4(rig.body.matrix);
        hand.copy(rig.arms[i].position);
        dir.copy(hand).sub(shoulder);
        const len = Math.max(0.02, dir.length() - 0.07); // it stops at his wrist
        dir.normalize();
        q.setFromUnitVectors(up, dir);
        tubeM.quaternion.copy(q);
        tubeM.position.copy(shoulder).addScaledVector(dir, len / 2);
        tubeM.scale.set(1, len, 1);
        cuff.quaternion.copy(q).multiply(new THREE.Quaternion().setFromAxisAngle(new V3(1, 0, 0), Math.PI / 2));
        cuff.position.copy(shoulder).addScaledVector(dir, len);
      });
    });
  }
  // Something that hangs and swings when he moves (a cape, the end of a scarf): it turns round a hinge.
  let speed = 0;
  const last = new V3().copy(rig.group.position);
  ticks.push((t, dt) => { const d = rig.group.position.distanceTo(last); last.copy(rig.group.position); speed += (Math.min(3, dt > 0 ? d / dt : 0) - speed) * Math.min(1, dt * 6); });
  // (back: 1 for what hangs behind him: it trails out behind when he walks; 0 for what hangs in front: it only sways from side to side)
  const swing = (o, amount = 1, back = 1) => ticks.push((t) => { o.rotation.x = back * (Math.min(0.75, speed * 0.3) * amount + Math.sin(t * 2.1) * 0.03 * amount); o.rotation.z = Math.sin(t * (1.3 + speed)) * 0.03 * amount * (1 + speed * 1.5); });

  // ---- what goes on a hand or a foot (built once, put on both)
  const onLimbs = (limbs, build) => limbs.forEach((limb, i) => { const g = new THREE.Group(); build(g, i === 0 ? -1 : 1); limb.add(g); parts.push({ object: g, parent: limb }); });
  const limbAnchors = (limb, r) => { anchorParent = limb; anchors.top = [0, r, 0, 0, 1, 0]; anchors.front = [0, r * 0.4, r, 0, 0, 1]; anchors.back = [0, 0, -r, 0, 0, -1]; anchors.left = [-r, 0, 0, -1, 0, 0]; anchors.right = [r, 0, 0, 1, 0, 0]; };
  let lift = 0; // how much higher he stands (on skates, on thick soles)

  const g = c.garment;
  // =================================================================== head
  const crown = (y0, d, rise, bands = 0) => add(shell(y0, TOP, d, { rings: 12, lift: (v) => rise * (1 - (1 - v) ** 2), colors: patternColors(), bands: patternBands(bands || 6), tummy: false }));
  const headAnchors = (topY, r = 0.3) => { anchors.top = [0, topY, 0, 0, 1, 0]; anchors.front = onBody(FRONT, 1.04, 0.06); anchors.back = onBody(BACK, 1.04, 0.06); anchors.left = [-r, 1.08, 0, -1, 0.3, 0]; anchors.right = [r, 1.08, 0, 1, 0.3, 0]; };
  if (g === 'beanie') {
    crown(0.985, 0.03, 0.12);
    add(ring(0.985, 0.035, 0.042, col.b));
    add(ball(0.075, col.c, [0, TOP + 0.12 + 0.06, 0]));
    if (c.pattern === 'dots') for (let i = 0; i < 9; i++) { const y = 1.03 + ((i * 0.38197) % 1) * 0.13, v = (y - 0.985) / (TOP - 0.985); const o = sewn(mesh(new THREE.SphereGeometry(0.024, 8, 6), col.b), (i / 9) * Math.PI * 2 + 0.3, y, 0.034); o.position.y += 0.12 * (1 - (1 - v) ** 2); add(o); }
    headAnchors(TOP + 0.24);
  } else if (g === 'cap') {
    crown(1.0, 0.025, 0.07);
    const brim = ball(0.2, col.b, [0, 1.005, onBody(FRONT, 1.005)[2] + 0.13], [1.25, 0.09, 1]);
    brim.rotation.x = 0.22;
    add(brim);
    add(ball(0.03, col.b, [0, TOP + 0.085, 0]));
    headAnchors(TOP + 0.1);
  } else if (g === 'hat') { // a hat with a brim all round
    crown(1.0, 0.03, 0.14);
    const brim = mesh(new THREE.CylinderGeometry(0.62, 0.64, 0.025, 36), col.a);
    brim.position.set(0, 1.0, 0); brim.scale.z = 0.95;
    add(brim);
    add(ring(1.03, 0.04, 0.03, col.b));
    headAnchors(TOP + 0.15, 0.5);
  } else if (['top_hat', 'party_hat', 'wizard_hat', 'crown'].includes(g)) { // tall, and narrow enough to stand between his ears
    const base = TOP - 0.012;
    if (g === 'top_hat') {
      const brim = mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.02, 28), col.a); brim.position.y = base + 0.01; add(brim);
      const tube = mesh(new THREE.CylinderGeometry(0.135, 0.125, 0.27, 28), col.a); tube.position.y = base + 0.155; add(tube);
      const band = mesh(new THREE.CylinderGeometry(0.13, 0.128, 0.05, 28), col.b); band.position.y = base + 0.05; add(band);
      headAnchors(base + 0.3, 0.14);
    } else if (g === 'crown') {
      const band = mesh(new THREE.CylinderGeometry(0.15, 0.14, 0.09, 24, 1, true), col.a, { metal: true }); band.position.y = base + 0.045; add(band);
      for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; const p = mesh(new THREE.ConeGeometry(0.04, 0.09, 8), col.a, { metal: true }); p.position.set(Math.cos(a) * 0.145, base + 0.13, Math.sin(a) * 0.145); add(p); add(ball(0.018, i % 2 ? col.b : col.c, [Math.cos(a) * 0.15, base + 0.05, Math.sin(a) * 0.15], [1, 1, 1], { glow: Boolean(c.glow) })); }
      headAnchors(base + 0.19, 0.16);
    } else {
      const wiz = g === 'wizard_hat', h = wiz ? 0.52 : 0.36, r = wiz ? 0.15 : 0.125;
      if (wiz) { const brim = mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.018, 28), col.a); brim.position.y = base + 0.009; add(brim); }
      const n = c.pattern === 'stripes' ? 6 : 1; // a pointed hat in rings of colour
      for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n; const seg = mesh(new THREE.CylinderGeometry(r * (1 - b), r * (1 - a), h / n, 22, 1, i < n - 1), i % 2 ? col.b : col.a); seg.position.y = base + h * (a + b) * 0.5; add(seg); }
      if (wiz) { const tip = new THREE.Group(); tip.position.y = base + h * 0.62; add(tip); } // (kept simple: a straight point)
      add(ball(wiz ? 0.03 : 0.045, col.c, [0, base + h + 0.01, 0]));
      if (c.pattern === 'dots') for (let i = 0; i < 7; i++) { const a = i * 2.4, y = 0.12 + (i / 7) * 0.7; const d = mesh(new THREE.SphereGeometry(0.018, 8, 6), col.b, { glow: wiz }); d.position.set(Math.cos(a) * r * (1 - y) * 1.03, base + h * y, Math.sin(a) * r * (1 - y) * 1.03); add(d); }
      headAnchors(base + h + 0.05, 0.13);
    }
  } else if (g === 'bow') {
    const at = [-0.02, TOP + 0.03, 0.1];
    [-1, 1].forEach((s) => { const w = ball(0.1, col.a, [at[0] + s * 0.1, at[1], at[2]], [1, 0.75, 0.42]); w.rotation.z = s * 0.35; add(w); });
    add(ball(0.045, col.b, at, [1, 1, 0.8]));
    headAnchors(TOP + 0.12, 0.2);
  } else if (g === 'headband') {
    add(ring(1.02, 0.02, 0.028, col.a));
    if (c.pattern === 'dots') for (let i = 0; i < 9; i++) add(sewn(mesh(new THREE.SphereGeometry(0.02, 8, 6), col.b), (i / 9) * Math.PI * 2, 1.02, 0.045));
    headAnchors(1.1, 0.4);
    anchors.top = onBody(FRONT - 0.5, 1.03, 0.05);
  } else if (g === 'earmuffs') {
    const pts = [];
    for (let i = 0; i <= 14; i++) { const a = 0.36 + ((Math.PI - 0.72) * i) / 14; pts.push([Math.cos(a) * (B.rx + 0.03), B.cy + Math.sin(a) * (B.ry + 0.03), 0]); }
    add(cord(pts, 0.02, col.b));
    [-1, 1].forEach((s) => add(ball(0.12, col.a, [s * (B.rx * kAt(0.85) + 0.04), 0.85, 0], [0.55, 1, 1])));
    headAnchors(TOP + 0.05, 0.56);
  } else if (g === 'flower') {
    const f = new THREE.Group();
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; f.add(ball(0.045, col.a, [Math.cos(a) * 0.055, Math.sin(a) * 0.055, 0], [1, 1, 0.45])); }
    f.add(ball(0.035, col.b, [0, 0, 0.012], [1, 1, 0.6]));
    add(sewn(f, FRONT - 0.55, 1.08, 0.03));
    headAnchors(TOP + 0.04, 0.3);
  // =================================================================== face
  } else if (g === 'glasses' || g === 'sunglasses' || g === 'monocle') {
    const eyes = g === 'monocle' ? [1] : [-1, 1];
    const lensR = 0.092;
    const at = (s) => { const z = B.rz * Math.sqrt(Math.max(0.0001, 1 - (0.17 / B.rx) ** 2 - ((0.8 - B.cy) / B.ry) ** 2)); return [s * 0.17, 0.8, z + 0.05]; };
    eyes.forEach((s) => {
      const p = at(s);
      const rim = mesh(new THREE.TorusGeometry(lensR, 0.013, 8, 24), col.a); rim.position.set(...p); rim.rotation.y = s * 0.3; add(rim);
      if (g === 'sunglasses') { const lens = mesh(new THREE.CircleGeometry(lensR, 20), col.b === shade(col.a, 0.72) ? '#1d1a22' : col.b); lens.position.set(p[0], p[1], p[2] + 0.004); lens.rotation.y = s * 0.3; add(lens); }
      // the arm of the frame, back along the side of his head
      if (g !== 'monocle') add(cord([[p[0] + s * lensR * 0.95, p[1], p[2] - 0.01], onBody(s > 0 ? 0.55 : Math.PI - 0.55, 0.8, 0.03), onBody(s > 0 ? 0.1 : Math.PI - 0.1, 0.8, 0.03)], 0.011, col.a, { seg: 12 }));
    });
    if (g === 'monocle') add(cord([[at(1)[0] + lensR, 0.8, at(1)[2]], onBody(0.75, 0.66, 0.035), onBody(0.5, 0.56, 0.03)], 0.006, col.b, { seg: 12 }));
    else add(cord([[-0.17 + lensR, 0.805, at(1)[2] + 0.005], [0, 0.815, at(1)[2] + 0.03], [0.17 - lensR, 0.805, at(1)[2] + 0.005]], 0.012, col.a, { seg: 8 }));
    anchors.front = onBody(FRONT, 0.93, 0.03); anchors.top = anchors.front; anchors.left = onBody(Math.PI - 0.6, 0.8, 0.04); anchors.right = onBody(0.6, 0.8, 0.04); anchors.back = anchors.front;
  } else if (g === 'mask') { // over his eyes: they look through it
    add(shell(0.705, 0.895, 0.014, { phi0: FRONT - 1.05, phi1: FRONT + 1.05, rings: 5, segs: 22, colors: patternColors(), bands: patternBands(4) }));
    add(ring(0.8, 0.012, 0.008, col.b, { phi0: FRONT + 1.05, phi1: FRONT - 1.05 + Math.PI * 2, n: 20 }));
    [-1, 1].forEach((s) => { const z = B.rz * Math.sqrt(Math.max(0.0001, 1 - (0.17 / B.rx) ** 2 - ((0.8 - B.cy) / B.ry) ** 2)); const rim = mesh(new THREE.TorusGeometry(0.088, 0.012, 8, 22), col.b); rim.position.set(s * 0.17, 0.8, z + 0.022); rim.rotation.y = s * 0.33; add(rim); }); // a rim round each eye hole
    anchors.front = onBody(FRONT, 0.93, 0.03); anchors.top = anchors.front; anchors.left = onBody(Math.PI - 0.5, 0.8, 0.04); anchors.right = onBody(0.5, 0.8, 0.04); anchors.back = anchors.front;
  } else if (g === 'moustache') {
    [-1, 1].forEach((s) => add(cord([onBody(FRONT - s * 0.02, 0.708, 0.02), onBody(FRONT - s * 0.2, 0.69, 0.028), onBody(FRONT - s * 0.36, 0.715, 0.02)], 0.018, col.a, { seg: 10 })));
    anchors.front = onBody(FRONT, 0.6, 0.03); anchors.top = anchors.front; anchors.left = anchors.front; anchors.right = anchors.front; anchors.back = anchors.front;
  // =================================================================== neck (he has none: round him, just under his face)
  } else if (g === 'scarf') {
    const n = c.pattern === 'stripes' ? 10 : 1;
    for (let i = 0; i < n; i++) add(ring(0.555, 0.045, 0.052, i % 2 ? col.b : col.a, { phi0: (i / n) * Math.PI * 2 - 0.02, phi1: ((i + 1) / n) * Math.PI * 2 + 0.02, n: Math.max(4, Math.round(28 / n)) }));
    // the end that hangs down in front, on a hinge so it swings
    const hinge = new THREE.Group();
    const top = onBody(FRONT + 0.5, 0.54, 0.06);
    hinge.position.set(top[0], top[1], top[2]);
    const tail = mesh(new THREE.BoxGeometry(0.1, 0.3, 0.035), col.a); tail.position.set(0, -0.15, 0.02); tail.rotation.x = -0.12; hinge.add(tail);
    if (c.pattern === 'stripes') [0.08, 0.2].forEach((y) => { const s = mesh(new THREE.BoxGeometry(0.102, 0.05, 0.037), col.b); s.position.set(0, -y, 0.02 + y * 0.012); s.rotation.x = -0.12; hinge.add(s); });
    for (let i = 0; i < 4; i++) { const f = mesh(new THREE.BoxGeometry(0.014, 0.05, 0.014), col.b); f.position.set(-0.036 + i * 0.024, -0.32, 0.04); hinge.add(f); }
    add(hinge);
    swing(hinge, 0.8, 0);
    bodyAnchors(0.555, 0.1);
  } else if (g === 'bow_tie') {
    const p = onBody(FRONT, 0.565, 0.03);
    [-1, 1].forEach((s) => { const w = mesh(new THREE.ConeGeometry(0.06, 0.12, 4), col.a); w.position.set(p[0] + s * 0.07, p[1], p[2] + 0.02); w.rotation.z = s * Math.PI / 2; w.scale.z = 0.5; add(w); });
    add(ball(0.03, col.b, [p[0], p[1], p[2] + 0.03]));
    add(ring(0.565, 0.012, 0.012, col.b));
    bodyAnchors(0.5, 0.03);
  } else if (g === 'tie') {
    add(ring(0.575, 0.012, 0.014, col.b));
    add(shell(0.27, 0.56, 0.02, { rings: 8, segs: 3, narrow: (v) => { const w = v < 0.14 ? 0.02 + v * 0.9 : 0.15 - (v - 0.14) * 0.07; return [FRONT - w, FRONT + w]; }, colors: patternColors(), bands: patternBands(8) }));
    add(sewn(mesh(new THREE.BoxGeometry(0.07, 0.06, 0.03), col.b), FRONT, 0.56, 0.03));
    bodyAnchors(0.42, 0.04);
  } else if (g === 'necklace') {
    add(ring(0.56, 0.015, 0.011, col.a, { n: 32 }));
    add(cord([onBody(FRONT - 0.3, 0.56, 0.02), onBody(FRONT, 0.48, 0.03), onBody(FRONT + 0.3, 0.56, 0.02)], 0.009, col.a, { seg: 14 }));
    const pend = ball(0.04, col.b, onBody(FRONT, 0.465, 0.045), [1, 1.15, 0.6], { glow: Boolean(c.glow) });
    add(pend);
    bodyAnchors(0.47, 0.06);
  } else if (g === 'bandana') {
    add(ring(0.57, 0.03, 0.03, col.a));
    add(shell(0.36, 0.57, 0.024, { rings: 7, segs: 8, narrow: (v) => { const w = 0.02 + v * 0.55; return [FRONT - w, FRONT + w]; }, colors: patternColors(), bands: patternBands(6) }));
    dots(0.42, 0.56, 0.026, col.b, 7, FRONT - 0.35, FRONT + 0.35);
    bodyAnchors(0.48, 0.04);
  // =================================================================== body
  } else if (['sweater', 't_shirt', 'vest', 'coat', 'apron'].includes(g)) {
    if (g === 'sweater') {
      add(shell(0.2, 0.585, 0.028, { colors: patternColors(), bands: patternBands(7) }));
      add(ring(0.2, 0.03, 0.03, col.b)); add(ring(0.59, 0.03, 0.036, col.b));
      dots(0.24, 0.55, 0.03, col.b, 14);
      sleeves(col.a, col.b);
    } else if (g === 't_shirt') {
      add(shell(0.25, 0.585, 0.02, { colors: patternColors(), bands: patternBands(6) }));
      add(ring(0.59, 0.02, 0.016, col.b));
      dots(0.28, 0.55, 0.022, col.b, 12);
      [-1, 1].forEach((s) => add(ball(0.13, col.a, [s * 0.44, 0.49, 0.04], [0.8, 1, 1]))); // short sleeves: a cap on each shoulder
    } else if (g === 'vest') {
      const gap = 0.26;
      add(shell(0.22, 0.585, 0.03, { phi0: FRONT + gap, phi1: FRONT - gap + Math.PI * 2, colors: patternColors(), bands: patternBands(6) }));
      [-1, 1].forEach((s) => { const pts = []; for (let i = 0; i <= 6; i++) pts.push(onBody(FRONT + s * gap, 0.22 + (0.365 * i) / 6, 0.032)); add(cord(pts, 0.02, col.b, { seg: 10 })); });
      [0.3, 0.42].forEach((y) => add(sewn(mesh(new THREE.SphereGeometry(0.022, 10, 8), col.c), FRONT + gap + 0.07, y, 0.036)));
      dots(0.26, 0.55, 0.032, col.b, 10, FRONT + gap + 0.2, FRONT - gap - 0.2 + Math.PI * 2);
    } else if (g === 'coat') {
      const gap = 0.07;
      add(shell(0.14, 0.59, 0.04, { phi0: FRONT + gap, phi1: FRONT - gap + Math.PI * 2, flare: (v) => (1 - v) * 0.03, colors: patternColors(), bands: patternBands(8) }));
      add(ring(0.6, 0.04, 0.045, col.b)); // collar
      [-1, 1].forEach((s) => { const pts = []; for (let i = 0; i <= 6; i++) pts.push(onBody(FRONT + s * gap, 0.14 + (0.45 * i) / 6, 0.045)); add(cord(pts, 0.016, col.b, { seg: 10 })); });
      [0.24, 0.36, 0.48].forEach((y) => add(sewn(mesh(new THREE.SphereGeometry(0.026, 10, 8), col.c), FRONT - gap - 0.09, y, 0.05)));
      sleeves(col.a, col.b, 0.14, 0.11);
    } else { // apron: the front only, with a strap round him and a pocket
      add(shell(0.17, 0.57, 0.03, { phi0: FRONT - 0.8, phi1: FRONT + 0.8, rings: 10, segs: 18, colors: patternColors(), bands: patternBands(7) }));
      add(ring(0.42, 0.02, 0.014, col.b));
      add(shell(0.24, 0.35, 0.045, { phi0: FRONT - 0.3, phi1: FRONT + 0.3, rings: 3, segs: 8, colors: [col.b] }));
      dots(0.38, 0.55, 0.032, col.b, 6, FRONT - 0.6, FRONT + 0.6);
    }
    bodyAnchors(0.4, 0.06);
    anchors.top = onBody(FRONT - 0.45, 0.5, 0.05); // where a badge goes: on his chest, to one side
  // =================================================================== legs
  } else if (['trousers', 'shorts', 'skirt'].includes(g)) {
    if (g === 'skirt') {
      add(shell(0.13, 0.4, 0.02, { flare: (v) => (1 - v) ** 1.3 * 0.17, colors: patternColors(), bands: patternBands(6) }));
      add(ring(0.4, 0.02, 0.022, col.b));
    } else {
      const top = g === 'shorts' ? 0.33 : 0.37;
      add(shell(B.cy - B.ry + 0.001, top, 0.018, { rings: 10, colors: patternColors(), bands: patternBands(6) }));
      add(ring(top, 0.018, 0.02, col.b));
      dots(0.18, top - 0.03, 0.02, col.b, 10);
      if (g === 'trousers') onLimbs(rig.feet, (grp) => { const leg = mesh(new THREE.CylinderGeometry(0.15, 0.158, 0.13, 16, 1, true), col.a); leg.position.y = 0.095; grp.add(leg); const hem = mesh(new THREE.TorusGeometry(0.158, 0.014, 6, 18), col.b); hem.rotation.x = Math.PI / 2; hem.position.y = 0.035; grp.add(hem); });
    }
    bodyAnchors(0.27, 0.05);
    anchors.top = anchors.front;
  // =================================================================== back
  } else if (g === 'cape') {
    add(ring(0.585, 0.03, 0.024, col.b)); // the cord that holds it, round him
    add(ball(0.035, col.b, onBody(FRONT, 0.585, 0.045)));
    const hinge = new THREE.Group();
    const hingeAt = onBody(BACK, 0.585, 0.03);
    hinge.position.set(0, hingeAt[1], hingeAt[2]);
    const sheet = shell(0.13, 0.585, 0.035, { phi0: BACK - 1.25, phi1: BACK + 1.25, rings: 12, segs: 22, flare: (v) => (1 - v) ** 1.4 * 0.2, colors: patternColors(), bands: patternBands(8) });
    sheet.position.set(0, -hingeAt[1], -hingeAt[2]);
    hinge.add(sheet);
    add(hinge);
    swing(hinge, 0.6);
    anchors.back = [0, 0.4, hingeAt[2] - 0.14, 0, 0, -1]; anchors.top = onBody(FRONT, 0.585, 0.06); anchors.front = anchors.top; anchors.left = onBody(Math.PI + 0.5, 0.45, 0.12); anchors.right = onBody(-0.5, 0.45, 0.12);
  } else if (g === 'backpack') {
    const p = onBody(BACK, 0.47, 0.11);
    add(ball(0.2, col.a, [0, p[1], p[2]], [1, 1.1, 0.62]));
    add(ball(0.17, col.b, [0, p[1] + 0.1, p[2] - 0.03], [1, 0.62, 0.6]));
    add(ball(0.1, col.b, [0, p[1] - 0.09, p[2] - 0.1], [1, 0.8, 0.45]));
    add(ring(0.52, 0.016, 0.02, col.c));
    anchors.back = [0, p[1], p[2] - 0.14, 0, 0, -1]; anchors.top = [0, p[1] + 0.24, p[2], 0, 1, 0]; anchors.front = onBody(FRONT, 0.52, 0.04); anchors.left = [-0.21, p[1], p[2], -1, 0, 0]; anchors.right = [0.21, p[1], p[2], 1, 0, 0];
  } else if (g === 'wings') {
    [-1, 1].forEach((s) => {
      const hinge = new THREE.Group();
      const p = onBody(BACK + s * 0.35, 0.66, 0.02);
      hinge.position.set(p[0], p[1], p[2]);
      const w = ball(0.26, col.a, [s * 0.24, 0.05, -0.02], [1, 0.72, 0.07]); w.rotation.z = s * 0.35; hinge.add(w);
      const tip = ball(0.17, col.b, [s * 0.3, -0.1, -0.035], [1, 0.7, 0.07]); tip.rotation.z = s * 0.1; hinge.add(tip);
      add(hinge);
      ticks.push((t) => { hinge.rotation.y = s * (0.5 + Math.sin(t * (2.2 + speed * 3)) * (0.12 + speed * 0.12)); });
    });
    anchors.back = onBody(BACK, 0.66, 0.05); anchors.top = anchors.back; anchors.front = anchors.back; anchors.left = anchors.back; anchors.right = anchors.back;
  // =================================================================== hands
  } else if (['mittens', 'gloves', 'bracelets'].includes(g)) {
    onLimbs(rig.arms, (grp, s) => {
      if (g === 'bracelets') {
        const b = mesh(new THREE.TorusGeometry(0.108, 0.022, 8, 20), col.a, { metal: true, glow: Boolean(c.glow) }); b.rotation.y = Math.PI / 2; b.position.x = -s * 0.03; grp.add(b);
        if (c.pattern === 'dots') for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; grp.add(ball(0.02, col.b, [-s * 0.03, Math.cos(a) * 0.125, Math.sin(a) * 0.125])); }
        return;
      }
      grp.add(ball(0.124, col.a, [0, 0, 0]));
      if (c.pattern === 'stripes') { const st = mesh(new THREE.TorusGeometry(0.118, 0.014, 6, 18), col.b); st.rotation.y = Math.PI / 2; st.position.x = s * 0.035; grp.add(st); }
      const cuff = mesh(new THREE.TorusGeometry(0.095, 0.036, 8, 18), col.b); cuff.rotation.y = Math.PI / 2; cuff.position.x = -s * 0.075; grp.add(cuff); // towards his body
      grp.add(ball(0.05, col.a, [-s * 0.02, 0.085, 0.075])); // the thumb
      if (g === 'gloves') [-0.055, 0, 0.055].forEach((z, i) => grp.add(ball(0.04, col.a, [s * 0.1, 0.03 - Math.abs(i - 1) * 0.02, z], [1.3, 1, 1])));
    });
    limbAnchors(rig.arms[1], 0.13);
  // =================================================================== feet
  } else if (['boots', 'shoes', 'socks', 'slippers', 'skates'].includes(g)) {
    const FLOOR = -0.1; // the floor, seen from the middle of his foot
    if (g === 'skates') lift = 0.085;
    else if (g === 'boots' || g === 'shoes') lift = 0.02;
    onLimbs(rig.feet, (grp) => {
      const sole = (hex, y = FLOOR - lift + 0.018, w = 0.165) => { const s = mesh(new THREE.CylinderGeometry(w, w, 0.036, 22), hex); s.position.set(0, y, 0.03); s.scale.z = 1.22; grp.add(s); };
      if (g === 'socks') {
        grp.add(ball(0.148, col.a, [0, 0, 0]));
        [0.07, 0.105].forEach((y, i) => { const r = mesh(new THREE.TorusGeometry(Math.sqrt(0.148 ** 2 - y ** 2) + 0.004, 0.016, 6, 18), i || c.pattern !== 'stripes' ? col.b : col.c); r.rotation.x = Math.PI / 2; r.position.y = y; grp.add(r); });
        if (c.pattern === 'dots') for (let i = 0; i < 6; i++) { const a = i * 1.05; grp.add(ball(0.018, col.b, [Math.cos(a) * 0.146, -0.02, Math.sin(a) * 0.146])); }
      } else if (g === 'slippers') {
        grp.add(ball(0.155, col.a, [0, -0.045, 0.03], [1.06, 0.55, 1.3]));
        grp.add(ball(0.045, col.b, [0, 0.05, 0.15]));
      } else {
        const shoe = g === 'shoes';
        grp.add(ball(0.157, col.a, [0, shoe ? -0.03 : 0, 0.025], [1.03, shoe ? 0.78 : 1, 1.2]));
        sole(g === 'skates' ? col.b : col.c);
        if (shoe) [0.1, 0.15].forEach((z) => { const l = mesh(new THREE.BoxGeometry(0.1, 0.012, 0.016), col.b); l.position.set(0, 0.085 - (z - 0.1) * 0.6, z); grp.add(l); });
        else { // a shaft up from the foot, and a rim round its top
          const shaft = mesh(new THREE.CylinderGeometry(0.128, 0.14, 0.16, 18, 1, true), col.a); shaft.position.y = 0.13; grp.add(shaft);
          const rim = mesh(new THREE.TorusGeometry(0.128, 0.022, 8, 18), col.b); rim.rotation.x = Math.PI / 2; rim.position.y = 0.21; grp.add(rim);
        }
        if (g === 'skates') { // a steel blade under it, on two posts
          const steel = '#cfd6dc';
          const blade = mesh(new THREE.BoxGeometry(0.018, 0.035, 0.44), steel, { metal: true }); blade.position.set(0, FLOOR - lift + 0.0175 - 0.0, 0.04); grp.add(blade);
          const nose = mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.018, 12, 1, false, 0, Math.PI), steel, { metal: true }); nose.rotation.z = Math.PI / 2; nose.rotation.y = Math.PI; nose.position.set(0, FLOOR - lift + 0.035, 0.26); grp.add(nose);
          [-0.08, 0.14].forEach((z) => { const post = mesh(new THREE.BoxGeometry(0.02, 0.05, 0.04), steel, { metal: true }); post.position.set(0, FLOOR - lift + 0.055, z); grp.add(post); });
          grp.children.forEach((o) => { if (o.geometry?.type === 'CylinderGeometry' && o.scale.z > 1.1) o.position.y = FLOOR - lift + 0.085; }); // the sole sits on the posts
        }
      }
    });
    limbAnchors(rig.feet[1], 0.16);
    anchors.top = [0, g === 'boots' || g === 'skates' ? 0.24 : 0.12, 0.06, 0, 1, 0]; anchors.front = [0, 0.02, 0.2, 0, 0.3, 1];
  // =================================================================== his own shapes (clothes from before, or something no garment fits)
  } else if (Array.isArray(c.parts) && c.parts.length) {
    const own = new THREE.Group();
    for (const p of c.parts) {
      const geo = OWN_GEO[p.shape]?.(THREE, p.size);
      if (!geo) continue;
      const m = mesh(geo, p.color, { glow: Boolean(p.glow) });
      m.position.set(...p.pos);
      m.rotation.set(...p.rot.map((r) => (r * Math.PI) / 180));
      own.add(m);
    }
    own.position.set(...(c.at ?? [0, 1, 0]));
    own.scale.setScalar(c.scale || 1);
    add(own);
  }

  // ---- the small things he put on it himself (a bell, a badge, a feather): each stands on the garment, at the side he chose
  const used = {};
  for (const e of (c.extras ?? []).slice(0, 6)) {
    const a = anchors[e.on] ?? anchors.top ?? anchors.front;
    const geo = OWN_GEO[e.shape]?.(THREE, e.size);
    if (!a || !geo) continue;
    const n = (used[e.on] = (used[e.on] ?? 0) + 1) - 1;
    const m = mesh(geo, hexOf(e.color, col.c), { glow: Boolean(e.glow) });
    const side = (n % 2 ? 1 : -1) * Math.ceil(n / 2) * 0.09; // a second and third one go beside the first
    const tx = Math.abs(a[4]) > 0.9 ? [1, 0, 0] : [a[5], 0, -a[3]]; // sideways along the surface
    const tl = Math.hypot(...tx) || 1;
    const half = extentOf(e) / 2;
    m.position.set(a[0] + a[3] * half + (tx[0] / tl) * side, a[1] + a[4] * half, a[2] + a[5] * half + (tx[2] / tl) * side);
    if (anchorParent === rig.body) add(m);
    else [rig.arms, rig.feet].find((l) => l.includes(anchorParent))?.forEach((limb, i) => { const k = i === 1 ? m : m.clone(); if (i === 0) k.position.x *= -1; limb.add(k); parts.push({ object: k, parent: limb }); });
  }

  rig.body.add(root);
  parts.push({ object: root, parent: rig.body });
  const tick = (t = 0, dt = 0) => { for (const f of ticks) f(t, dt); };
  tick(0, 0);
  return { parts, tick, lift };
}

// Takes clothes off again (and frees what they were made of).
export function undress(worn) {
  for (const { object, parent } of worn?.parts ?? []) {
    parent.remove(object);
    object.traverse?.((o) => { o.geometry?.dispose?.(); o.material?.dispose?.(); });
  }
}

// The simple shapes of his own (the same ones his things are made of).
const OWN_GEO = {
  box: (T, s) => new T.BoxGeometry(s[0], s[1], s[2]),
  roundbox: (T, s) => new T.BoxGeometry(s[0], s[1], s[2]),
  sphere: (T, s) => new T.SphereGeometry(s[0], 16, 12),
  cylinder: (T, s) => new T.CylinderGeometry(s[0], s[1] ?? s[0], s[2] ?? s[1] ?? 0.1, 16),
  cone: (T, s) => new T.ConeGeometry(s[0], s[1], 14),
  torus: (T, s) => new T.TorusGeometry(s[0], s[1], 8, 18),
};
const extentOf = (e) => (e.shape === 'sphere' ? e.size[0] * 2 : e.shape === 'cone' ? e.size[1] : e.shape === 'cylinder' ? (e.size[2] ?? e.size[1] ?? 0.1) : e.shape === 'torus' ? e.size[1] * 2 : Math.min(...e.size));
