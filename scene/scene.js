// "Follow the order": one parcel, five stops, one per case study.
// The page owns the scroll. This file only reads scroll position and draws.
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, InstancedMesh, Object3D, Color, Vector3,
  MeshStandardMaterial, ShadowMaterial, PlaneGeometry, BoxGeometry, CylinderGeometry, SphereGeometry, ConeGeometry, TorusGeometry,
  CanvasTexture, SRGBColorSpace, HemisphereLight, DirectionalLight, PCFShadowMap, MathUtils
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

const FR = document.documentElement.lang === 'fr';
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)');
const { clamp, lerp, smoothstep } = MathUtils;
const C = {
  navy: 0x1a2340, white: 0xffffff, paper: 0xf7f8fb, grey: 0xc3cad6, kraft: 0xd59b5f, kraftDark: 0xb97f45,
  emerald: 0x0f7a55, pink: 0xf07ab0, yellow: 0xf8c23f, violet: 0x7b5ef6, green: 0x36b891, orange: 0xf6874b,
  red: 0xe5484d, lime: 0x2fbf71, blue: 0x3d7bf2
};

/* ---------- small building kit ---------- */
const mats = new Map();
function mat(color, extra) {
  const key = color + JSON.stringify(extra || '');
  if (!mats.has(key)) mats.set(key, new MeshStandardMaterial({ color, roughness: .82, metalness: 0, ...extra }));
  return mats.get(key);
}
function add(parent, geo, material, x = 0, y = 0, z = 0, cast = true) {
  const m = new Mesh(geo, material);
  m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = true;
  parent.add(m); return m;
}
const box = (p, w, h, d, r, color, x, y, z) => add(p, new RoundedBoxGeometry(w, h, d, 3, r), mat(color), x, y, z);
const cyl = (p, r1, r2, h, color, x, y, z, seg = 28) => add(p, new CylinderGeometry(r1, r2, h, seg), mat(color), x, y, z);
function group(p, x = 0, y = 0, z = 0) { const g = new Group(); g.position.set(x, y, z); p.add(g); return g; }

// a printed face, drawn with the page's own typeface
function print(w, h, draw) {
  const k = 160, c = document.createElement('canvas'); c.width = w * k; c.height = h * k;
  const g = c.getContext('2d'); g.scale(k, k); g.textBaseline = 'alphabetic'; draw(g, w, h);
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 8;
  return new MeshStandardMaterial({ map: t, roughness: .85, transparent: true });
}
const css = (n) => '#' + n.toString(16).padStart(6, '0');
const font = (g, size, weight = 700) => { g.font = `${weight} ${size}px "Funnel Display", system-ui, sans-serif`; };
function face(p, w, h, material, x, y, z, ry = 0, rx = 0) {
  const m = add(p, new PlaneGeometry(w, h), material, x, y, z, false); m.rotation.set(rx, ry, 0); return m;
}
const pop = (t, at, span = .16) => { const k = clamp((t - at) / span, 0, 1); return k === 0 ? 0 : 1 + 2.2 * Math.pow(k - 1, 3) + 1.2 * Math.pow(k - 1, 2); };

/* ---------- the route ---------- */
const STOPS = [[0, 0], [16, 0], [16, -16], [32, -16], [32, -32]];
const PATH = [[-10, 0], [16, 0], [16, -16], [32, -16], [32, -33.2]];
const TOP = .5, BELT = .78; // slab height, belt surface height
function along(d) {
  for (let i = 0; i < PATH.length - 1; i++) {
    const [ax, az] = PATH[i], [bx, bz] = PATH[i + 1], len = Math.abs(bx - ax) + Math.abs(bz - az);
    if (d <= len || i === PATH.length - 2) { const k = clamp(d / len, 0, 1); return [lerp(ax, bx, k), lerp(az, bz, k), ax === bx ? Math.PI / 2 : 0]; }
    d -= len;
  }
}

function buildBelt(root) {
  const rollers = [];
  for (let i = 0; i < PATH.length - 1; i++) {
    const [ax, az] = PATH[i], [bx, bz] = PATH[i + 1], alongX = az === bz, len = Math.abs(bx - ax) + Math.abs(bz - az);
    const g = group(root, (ax + bx) / 2, 0, (az + bz) / 2); if (!alongX) g.rotation.y = Math.PI / 2;
    add(g, new BoxGeometry(len + 1.9, .5, 1.9), mat(C.navy), 0, TOP - .02, 0);
    for (const s of [-1, 1]) add(g, new BoxGeometry(len - 1.9, .3, .16), mat(C.white), 0, BELT + .03, s * .95);
    for (let k = 1.3; k < len - 1; k += .62) rollers.push([alongX ? Math.min(ax, bx) + k : ax, alongX ? az : Math.min(az, bz) + k, alongX]);
  }
  const mesh = new InstancedMesh(new BoxGeometry(.36, .08, 1.6), mat(0x46527a), rollers.length), o = new Object3D();
  rollers.forEach(([x, z, ax], i) => { o.position.set(x, BELT - .03, z); o.rotation.y = ax ? 0 : Math.PI / 2; o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); });
  mesh.receiveShadow = true; root.add(mesh);
}

function buildParcel(root) {
  const p = group(root), s = 1.35;
  box(p, s, s * .86, s, .05, C.kraft, 0, s * .43, 0);
  add(p, new BoxGeometry(s + .012, .012, .3), mat(C.emerald), 0, s * .86, 0, false);
  for (const q of [-1, 1]) add(p, new BoxGeometry(.012, .36, .3), mat(C.emerald), q * s / 2, s * .86 - .18, 0, false);
  const label = print(.74, .5, (g, w, h) => {
    g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.fillStyle = css(C.navy); font(g, .2, 800); g.fillText('FT', .07, .22);
    for (let i = 0, x = .07; x < w - .08; i++) { const b = [.02, .035, .015, .045][i % 4]; g.fillRect(x, .29, b, .14); x += b + .022; }
  });
  face(p, .74, .5, label, -.12, s * .42, s / 2 + .012);
  return p;
}

/* ---------- stops. Each returns update(t), t from 0 to 1 ---------- */
const pads = [];
const slab = (root, i, color) => { const g = group(root, STOPS[i][0], 0, STOPS[i][1]); pads.push(g); box(g, 12.4, TOP, 12.4, .24, color, 0, TOP / 2, 0); return group(g, 0, TOP, 0); };

// 1. Catalogue: files go in, products come out. 25 products, 19 in colour = 76% ready to sell.
function catalogue(root) {
  const g = slab(root, 0, C.pink);
  const files = [['PDF', C.red], ['XLS', C.emerald], ['WEB', C.blue]].map(([name, col], i) => {
    const f = group(g, -4.7 + i * 1.75, 0, 3.6); f.rotation.y = .5;
    box(f, 1.5, 1.95, .16, .06, C.white, 0, .98, 0);
    face(f, 1.4, 1.85, print(1.4, 1.85, (c, w, h) => {
      c.fillStyle = css(col); c.fillRect(.14, .16, w - .28, .56); c.fillStyle = '#fff'; font(c, .4, 800); c.textAlign = 'center'; c.fillText(name, w / 2, .58);
      c.fillStyle = '#d5dae4'; for (let k = 0; k < 4; k++) c.fillRect(.14, .92 + k * .2, (w - .28) * [1, .8, .92, .5][k], .09);
    }), 0, .98, .09);
    return f;
  });
  // the machine the belt runs through
  const m = group(g, -1.2, 0, 0);
  box(m, 3.1, 1.3, 3.5, .3, C.navy, 0, 2.55, 0);
  for (const s of [-1, 1]) box(m, 3.1, 2.3, .62, .2, C.navy, 0, 1.15, s * 1.44);
  const lampMat = new MeshStandardMaterial({ color: C.pink, emissive: C.pink, emissiveIntensity: .25, roughness: .5 });
  const lamps = [-.7, 0, .7].map((x) => add(m, new SphereGeometry(.2, 20, 14), lampMat, x, 2.62, 1.72));
  cyl(m, .95, .5, .75, C.white, 0, 3.55, 0); cyl(m, .8, .8, .02, C.navy, 0, 3.925, 0); // hopper
  // shelf
  const s = group(g, 3.35, 0, -4.1), items = [];
  box(s, 5.3, .16, 1.7, .05, C.white, 0, .1, 0);
  for (const x of [-2.6, 2.6]) box(s, .14, 5, 1.7, .05, C.white, x, 2.5, 0);
  for (let r = 0; r < 5; r++) {
    if (r) box(s, 5.2, .12, 1.7, .04, C.white, 0, r * 1, 0);
    for (let c = 0; c < 5; c++) {
      const n = r * 5 + c, ready = ![3, 9, 11, 17, 20, 24].includes(n), x = -2 + c, y = r + .08;
      const col = ready ? [C.yellow, C.violet, C.emerald, C.orange, C.blue][(n * 2 + r) % 5] : C.grey, h = group(s, x, y, .1);
      if (n % 3 === 0) cyl(h, .25, .25, .62, col, 0, .33, 0, 20); else if (n % 3 === 1) box(h, .56, .56, .56, .07, col, 0, .3, 0); else { cyl(h, .22, .27, .46, col, 0, .25, 0, 20); cyl(h, .1, .1, .2, col, 0, .56, 0, 14); }
      items.push(h);
    }
  }
  return (t) => {
    files.forEach((f, i) => { const k = smoothstep(t, .02 + i * .09, .24 + i * .09); f.position.y = Math.sin(k * Math.PI) * 1.1; f.rotation.y = .5 + k * Math.PI * 2; });
    lampMat.emissiveIntensity = .15 + .6 * Math.sin(clamp((t - .1) / .6, 0, 1) * Math.PI); lamps.length;
    items.forEach((it, i) => it.scale.setScalar(Math.max(.001, pop(t, .16 + i * .024, .14))));
  };
}

// 2. Payments: 100 blocks, each is 1% of order value. 14 turn into 86.
function payments(root) {
  const g = slab(root, 1, C.yellow), n = 100, pitch = .44;
  const mesh = new InstancedMesh(new RoundedBoxGeometry(.38, 1, .38, 2, .05), new MeshStandardMaterial({ roughness: .8 }), n);
  mesh.castShadow = mesh.receiveShadow = true; g.add(mesh);
  const o = new Object3D(), col = new Color(), cash = new Color(C.white), paid = new Color(C.emerald);
  // blocks switch in a wave from the back corner
  const cells = [...Array(n).keys()].map((i) => ({ x: i % 10, z: Math.floor(i / 10) }));
  cells.map((c, i) => [c.x + c.z * 1.02 + ((i * 37) % 10) * .1, i]).sort((a, b) => a[0] - b[0]).forEach(([, i], rank) => { cells[i].rank = rank; });
  // card reader and a bank card
  const r = group(g, -3.7, 0, 3.3); r.rotation.y = .55;
  const body = group(r, 0, .62, 0); body.rotation.x = .55;
  box(body, 2, .55, 3, .2, C.navy, 0, .5, 0);
  const ok = print(1.6, 1, (c, w, h) => { c.fillStyle = '#d9f5e7'; c.roundRect(0, 0, w, h, .1); c.fill(); c.strokeStyle = css(C.emerald); c.lineWidth = .13; c.lineCap = c.lineJoin = 'round'; c.beginPath(); c.moveTo(.52, .52); c.lineTo(.73, .72); c.lineTo(1.1, .3); c.stroke(); });
  face(body, 1.6, 1, ok, 0, .785, -.75, 0, -Math.PI / 2);
  for (let i = 0; i < 9; i++) box(body, .4, .12, .32, .05, i === 8 ? C.lime : C.white, -.55 + (i % 3) * .55, .8, .15 + Math.floor(i / 3) * .44);
  const card = group(body, 0, .42, 2);
  box(card, 1.9, .07, 1.25, .03, C.violet, 0, 0, 0); box(card, .4, .03, .3, .01, C.yellow, -.5, .045, -.1); add(card, new BoxGeometry(1.9, .012, .2), mat(C.navy), 0, .042, .35, false);
  return (t) => {
    const on = 14 + 72 * smoothstep(t, .12, .86);
    cells.forEach((c, i) => {
      const k = clamp(on - c.rank, 0, 1), h = lerp(.32, 1.15 + ((i * 7) % 5) * .13, k);
      o.position.set(.95 + c.x * pitch, h / 2, 1.55 + c.z * pitch); o.scale.set(1, h, 1); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix);
      mesh.setColorAt(i, col.copy(cash).lerp(paid, k));
    });
    mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true;
    card.position.z = lerp(3.4, 1.75, smoothstep(t, 0, .2));
  };
}

// 3. Declines: the gate refuses a good card, then opens once the check is done.
function declines(root) {
  const g = slab(root, 2, C.violet);
  const post = (z) => { box(g, .55, 2.5, .55, .12, C.navy, 3.2, 1.25, z); };
  post(-1.55); post(1.55);
  const arm = group(g, 3.2, 2.05, 1.55);
  for (let i = 0; i < 6; i++) add(arm, new BoxGeometry(.24, .34, .62), mat(i % 2 ? C.white : C.red), 0, 0, -.31 - i * .62);
  const lamp = new MeshStandardMaterial({ color: C.red, emissive: C.red, emissiveIntensity: .4, roughness: .4 });
  add(g, new SphereGeometry(.4, 24, 18), lamp, 3.2, 2.85, 1.55); add(g, new SphereGeometry(.4, 24, 18), lamp, 3.2, 2.85, -1.55);
  // big card standing in front, with a shield that lands on it
  const c = group(g, .2 + 2.6, 0, 4.1); c.rotation.y = .42;
  box(c, 4.4, 2.8, .2, .1, C.white, 0, 1.62, 0); box(c, 3, .22, .9, .08, C.navy, 0, .11, 0);
  face(c, 4.2, 2.6, print(4.2, 2.6, (x, w) => {
    x.fillStyle = css(C.navy); x.fillRect(-.1, .32, w + .2, .46); x.fillStyle = css(C.yellow); x.beginPath(); x.roundRect(.3, 1.08, .62, .46, .09); x.fill();
    x.fillStyle = css(C.navy); for (let i = 0; i < 4; i++) for (let k = 0; k < 4; k++) { x.beginPath(); x.arc(.38 + i * .72 + k * .14, 2.1, .045, 0, 7); x.fill(); }
  }), 0, 1.62, .11);
  const shield = group(c, 1.35, 1.25, .42); cyl(shield, .78, .78, .2, C.lime, 0, 0, 0, 40).rotation.x = Math.PI / 2;
  face(shield, 1.2, 1.2, print(1.2, 1.2, (x) => { x.strokeStyle = '#fff'; x.lineWidth = .2; x.lineCap = x.lineJoin = 'round'; x.beginPath(); x.moveTo(.3, .62); x.lineTo(.52, .84); x.lineTo(.92, .38); x.stroke(); }), 0, 0, .11);
  // three attempts
  const tries = [0, 1, 2].map((i) => { const q = group(g, -4.6 + i * 1.75, 0, -4.2); cyl(q, .62, .62, .3, C.white, 0, .15, 0); const b = new MeshStandardMaterial({ color: C.grey, roughness: .7 }); add(q, new SphereGeometry(.5, 26, 20), b, 0, .78, 0); return b; });
  const red = new Color(C.red), lime = new Color(C.lime), idle = new Color(C.grey), tmp = new Color();
  return (t) => {
    tries[0].color.copy(tmp.copy(idle).lerp(red, smoothstep(t, .06, .14))); tries[1].color.copy(tmp.copy(idle).lerp(red, smoothstep(t, .24, .32))); tries[2].color.copy(tmp.copy(idle).lerp(lime, smoothstep(t, .5, .58)));
    const shake = (a) => { const k = clamp((t - a) / .1, 0, 1); return Math.sin(k * Math.PI * 4) * (1 - k) * .16; };
    c.rotation.z = shake(.08) + shake(.26); shield.scale.setScalar(Math.max(.001, pop(t, .44, .16)));
    const open = smoothstep(t, .58, .76); arm.rotation.x = open * 1.35;
    lamp.color.copy(tmp.copy(red).lerp(lime, open)); lamp.emissive.copy(lamp.color);
  };
}

// 4. Billing: five documents stand up as the order passes.
function billing(root) {
  const g = slab(root, 3, C.green);
  const names = FR ? [['Pro forma'], ['Bon de', 'commande'], ['Facture'], ['Bon de', 'livraison'], ['Avoir']] : [['Pro forma'], ['Purchase', 'order'], ['Invoice'], ['Delivery', 'note'], ['Credit', 'note']];
  const docs = names.map((lines, i) => {
    const d = group(g, -4.7 + i * 2.35, 0, 3.7 + (i % 2) * .5), s = group(d); d.rotation.y = .28;
    box(s, 2.05, 2.75, .14, .05, C.white, 0, 1.4, 0);
    face(s, 1.95, 2.65, print(1.95, 2.65, (c, w, h) => {
      const last = i === 4; c.fillStyle = css(last ? C.red : C.navy); font(c, .34, 700); lines.forEach((l, k) => c.fillText(l, .16, .46 + k * .36));
      c.fillStyle = '#d5dae4'; for (let k = 0; k < 4; k++) { c.fillRect(.16, 1.18 + k * .24, .95, .09); c.fillRect(w - .56, 1.18 + k * .24, .4, .09); }
      c.fillStyle = css(last ? C.red : C.emerald); c.fillRect(w - .86, 2.24, .7, .18);
    }), 0, 1.4, .08);
    return s;
  });
  // printer feeding the paperwork
  const p = group(g, -3.3, 0, -3.8); box(p, 4, 1.9, 2.7, .28, C.navy, 0, .95, 0); box(p, 2.9, .5, 1.6, .12, C.white, 0, 2, -.3); box(p, 2.7, .1, .5, .04, 0x46527a, 0, 1.25, 1.3);
  const sheet = box(p, 2.2, .06, 1.7, .02, C.white, 0, 1.27, 1.2);
  const stack = [0, 1, 2, 3, 4].map((i) => { const b = box(g, 2.1, .12, 2.6, .04, i === 4 ? C.white : [C.paper, C.white][i % 2], 3.7, .1 + i * .14, -3.8); b.rotation.y = (i - 2) * .05; return b; });
  return (t) => {
    docs.forEach((d, i) => { const k = pop(t, .04 + i * .15, .18); d.rotation.x = lerp(-Math.PI / 2 + .03, -.1, clamp(k, 0, 1.04)); });
    sheet.position.z = 1 + ((t * 5) % 1) * 1; stack.forEach((b, i) => { b.visible = t > .1 + i * .15; });
  };
}

// 5. Bayti: a white hillside neighbourhood, and the door the parcel ends at.
function homes(root) {
  const g = slab(root, 4, C.orange);
  const house = (x, z, w, h, d, door, color = C.white) => {
    const q = group(g, x, 0, z); box(q, w, h, d, .06, color, 0, h / 2, 0); box(q, w + .16, .18, d + .16, .05, color, 0, h + .02, 0);
    for (let y = .95; y < h - .35; y += 1.25) for (let k = -1; k <= 1; k += 2) {
      add(q, new BoxGeometry(.42, .6, .05), mat(C.blue), k * w * .25, y + .3, d / 2 + .01, false);
      add(q, new BoxGeometry(.05, .6, .42), mat(C.blue), w / 2 + .01, y + .3, k * d * .25, false);
    }
    if (door) { add(q, new BoxGeometry(.9, 1.5, .08), mat(C.emerald), 0, .75, d / 2 + .03, false); add(q, new SphereGeometry(.06, 10, 8), mat(C.yellow), .28, .75, d / 2 + .1, false); }
    return q;
  };
  house(-4.1, -4.1, 3, 5.2, 3); house(-4.3, -.3, 2.7, 3.7, 2.9); house(-4.2, 3.7, 2.8, 2.3, 2.7);
  house(4.1, -4.2, 3, 4.1, 2.9); house(4.3, .2, 2.6, 2.2, 2.6);
  const home = house(0, -4.35, 3.3, 3.3, 2.6); home.children.forEach((m, i) => { if (i > 1) m.visible = false; });
  add(home, new BoxGeometry(1.3, 2, .1), mat(C.emerald), 0, 1.25, 1.33, false); add(home, new SphereGeometry(.08, 12, 10), mat(C.yellow), .42, 1.2, 1.42);
  box(home, 1.9, .14, .8, .04, C.emerald, 0, 2.5, 1.6);
  const tree = (x, z, s) => { const q = group(g, x, 0, z); q.scale.setScalar(s); cyl(q, .12, .15, .8, C.kraftDark, 0, .4, 0, 12); add(q, new ConeGeometry(.7, 1.9, 20), mat(C.emerald), 0, 1.6, 0); };
  tree(3.2, 3.7, 1); tree(4.7, 2.9, 1.25); tree(4.8, 4.8, .85); tree(-2.2, 5.1, .8);
  const pins = [[-4.1, 5.5, -4.1, C.violet], [4.1, 4.4, -4.2, C.pink], [-4.2, 2.6, 3.7, C.yellow], [0, 3.6, -4.35, C.blue]].map(([x, y, z, col]) => {
    const q = group(g, x, y, z); add(q, new SphereGeometry(.52, 26, 20), mat(col), 0, 1.35, 0); const t = add(q, new ConeGeometry(.42, 1, 24), mat(col), 0, .62, 0); t.rotation.x = Math.PI; add(q, new SphereGeometry(.2, 16, 12), mat(C.white), .26, 1.5, .34); q.userData.y = y; return q;
  });
  return (t) => pins.forEach((p, i) => { const k = clamp((t - .06 - i * .14) / .22, 0, 1); p.visible = k > 0; p.position.y = p.userData.y + 6 * Math.pow(1 - k, 3); p.scale.setScalar(Math.min(1, k * 3)); });
}

/* ---------- stage ---------- */
export async function start({ canvas, sections, labels, onStage }) {
  if (document.fonts) await Promise.race([Promise.all([document.fonts.load('800 40px "Funnel Display"'), document.fonts.load('700 40px "Funnel Display"')]), new Promise((r) => setTimeout(r, 1800))]);
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = PCFShadowMap;
  const scene = new Scene(), camera = new PerspectiveCamera(20, 1, 10, 600), root = group(scene);
  scene.add(new HemisphereLight(0xffffff, 0xd4dcf0, 2.05));
  const sun = new DirectionalLight(0xfff6e8, 2.15); sun.position.set(6, 62, 16); sun.target.position.set(16, 0, -16); sun.position.add(new Vector3(-18, 0, 14));
  const small = Math.min(innerWidth, innerHeight) < 700; sun.castShadow = true; sun.shadow.mapSize.setScalar(small ? 2048 : 4096); sun.shadow.radius = 3; sun.shadow.bias = -.0004; sun.shadow.normalBias = .05;
  Object.assign(sun.shadow.camera, { left: -40, right: 40, top: 40, bottom: -40, near: 10, far: 140 }); scene.add(sun, sun.target);
  const floor = new Mesh(new PlaneGeometry(400, 400), new ShadowMaterial({ color: 0x1a2340, opacity: .16 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);

  buildBelt(root);
  const parcel = buildParcel(root), stops = [catalogue, payments, declines, billing, homes].map((f) => f(root));

  // parcel distance along the belt: [on arrival, on leaving] for hero, five stops, contact
  const RUN = [[3.2, 3.2], [4.4, 15], [21, 27], [36, 49.5], [54, 62], [68, 74.6], [74.6, 74.6]];
  const portrait = () => innerWidth < 900 && innerHeight > innerWidth;
  // the opening scene lives in the space the headline leaves free, and scrolls with it
  const hero = {
    el: sections[0].querySelector('.btns'), space: 400,
    fit() { this.space = Math.max(280, innerHeight - this.text() - scrollY); },
    text() { const h = sections[0].querySelector('h1').getBoundingClientRect().bottom, b = this.el.getBoundingClientRect().bottom; return portrait() ? b : Math.max(h, b); },
    need(units) { return units * H / this.space; },
    oy() { return .5 - (this.text() + this.space / 2) / H; }
  };
  // framing per stage: point to look at, world width to show, where it sits on screen
  function view(i) {
    const p = portrait();
    if (i === 0) return p ? { x: 9, y: 0, z: -4, w: 33, h: hero.need(23), ox: 0, oy: hero.oy() } : { x: 17.5, y: 1.6, z: -14.5, w: 67, h: hero.need(25), ox: 0, oy: hero.oy() };
    if (i === 6) return p ? { x: 32, y: 1.4, z: -34, w: 14, h: 0, ox: 0, oy: .23 } : { x: 32, y: 1.6, z: -34, w: 23, h: 13, ox: .2, oy: 0 };
    const [x, z] = STOPS[i - 1]; return p ? { x, y: 1.2, z, w: 18.6, h: 0, ox: 0, oy: .2 } : { x, y: 1.2, z, w: 32, h: 18.4, ox: .2, oy: 0 };
  }

  let W = 0, H = 0, marks = [];
  function measure() {
    W = innerWidth; H = canvas.clientHeight || innerHeight;
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, small ? 1.75 : 2)); renderer.setSize(W, H, false);
    marks = sections.map((el) => { const r = el.getBoundingClientRect(), top = r.top + scrollY; return { a: Math.max(0, top), b: Math.max(top, top + r.height - innerHeight) }; });
    marks[0].a = 0; marks[0].b = 0; hero.fit(); wake();
  }
  // where are we: stage is 0..6 and moves between stops, inside[i] is progress while stop i is held
  const inside = Array(7).fill(0);
  function read() {
    const y = scrollY, speed = portrait() ? 2 : 1; let stage = 0; // on phones the scene finishes before the sheet covers it
    marks.forEach((m, i) => {
      inside[i] = m.b > m.a ? clamp((y - m.a) / (m.b - m.a) * speed, 0, 1) : (y >= m.a ? 1 : 0);
      if (y >= m.a) stage = i; else if (i && y > marks[i - 1].b) stage = i - 1 + (y - marks[i - 1].b) / (m.a - marks[i - 1].b);
    });
    return stage;
  }

  const now = { stage: 0, d: -6, px: 0, py: 0, t: Array(7).fill(0) }, want = { px: 0, py: 0 }, look = new Vector3(), dir = new Vector3(), v = new Vector3();
  let running = false, last = 0, intro = REDUCED.matches ? 1 : 0, lastStage = -1, lastVeil = '';
  function wake() { if (!running && !document.hidden) { running = true; last = performance.now(); requestAnimationFrame(frame); } }

  function frame(ms) {
    const dt = Math.min(.05, (ms - last) / 1000); last = ms;
    const stage = read(), snap = REDUCED.matches, ease = (a, b, l) => snap ? b : MathUtils.damp(a, b, l, dt);
    intro = Math.min(1, intro + dt / 1.5);
    now.stage = ease(now.stage, stage, 7); now.px = ease(now.px, want.px, 4); now.py = ease(now.py, want.py, 4);
    const i = Math.floor(stage), k = stage - i, held = k === 0;
    const dWant = held ? lerp(RUN[i][0], RUN[i][1], smoothstep(inside[i], .05, .92)) : lerp(RUN[i][1], RUN[i + 1][0], k);
    // the gate at stop 3 holds the parcel until it opens
    const d = i === 3 && held ? lerp(36, 43.6, smoothstep(inside[3], 0, .3)) + 5.9 * smoothstep(inside[3], .72, .98) : dWant;
    now.d = ease(now.d, d, 6);
    for (let s = 1; s < 6; s++) { now.t[s] = ease(now.t[s], inside[s], 8); stops[s - 1](now.stage < .5 ? lerp(1, now.t[s], now.stage * 2) : now.t[s]); }

    pads[3].visible = now.stage < 5.6; // out of frame at the end, behind the About section when it goes
    const [px, pz, pr] = along(now.d); const drop = 1 - Math.pow(1 - intro, 3);
    parcel.position.set(px, BELT + (1 - drop) * 9, pz); parcel.rotation.y = pr * (now.d > 70 ? 0 : 1);

    const s0 = clamp(Math.floor(now.stage), 0, 5), sk = smoothstep(now.stage - s0, 0, 1), A = view(s0), B = view(s0 + 1), m = (q) => lerp(A[q], B[q], sk);
    const aspect = W / H, visH = Math.max(m('w') / aspect, m('h')), dist = visH / (2 * Math.tan(MathUtils.degToRad(camera.fov / 2)));
    look.set(m('x'), m('y'), m('z'));
    const yaw = Math.PI / 4 + now.px * .1, el = MathUtils.degToRad(31) + now.py * .05;
    dir.set(Math.sin(yaw) * Math.cos(el), Math.sin(el), Math.cos(yaw) * Math.cos(el));
    camera.aspect = aspect; camera.near = Math.max(1, dist - 90); camera.far = dist + 160; camera.position.copy(look).addScaledVector(dir, dist); camera.lookAt(look);
    camera.setViewOffset(W, H, -m('ox') * W, m('oy') * H, W, H);
    renderer.render(scene, camera);
    const veil = portrait() ? '0' : clamp(now.stage * 1.4 - .4, 0, 1).toFixed(2);
    if (veil !== lastVeil) { lastVeil = veil; canvas.style.setProperty('--veil', veil); }

    if (labels.length) {
      const show = clamp(1 - now.stage * 3, 0, 1) * smoothstep(intro, .5, 1);
      labels.forEach((el, n) => { v.set(STOPS[n][0], [7, 4, 6.6, 5.4, 9][n], STOPS[n][1]).project(camera); el.style.transform = `translate(-50%,-100%) translate(${((v.x + 1) / 2 * W).toFixed(1)}px,${((1 - v.y) / 2 * H).toFixed(1)}px)`; const off = Math.abs(v.x) > (portrait() ? .72 : .92) ? 0 : show; el.style.opacity = off; el.style.visibility = off < .05 ? 'hidden' : 'visible'; });
    }
    if (Math.round(stage) !== lastStage) { lastStage = Math.round(stage); onStage(lastStage); }
    const moving = intro < 1 || Math.abs(now.stage - stage) > .0005 || Math.abs(now.d - d) > .002 || Math.abs(now.px - want.px) + Math.abs(now.py - want.py) > .002 || now.t.some((q, n) => n && n < 6 && Math.abs(q - inside[n]) > .001);
    if (moving && !document.hidden) requestAnimationFrame(frame); else running = false;
  }

  addEventListener('scroll', wake, { passive: true });
  let lw = innerWidth; addEventListener('resize', () => { if (innerWidth !== lw || !matchMedia('(pointer: coarse)').matches) { lw = innerWidth; measure(); } });
  document.addEventListener('visibilitychange', wake);
  if (matchMedia('(hover: hover)').matches && !REDUCED.matches) addEventListener('pointermove', (e) => { want.px = -(e.clientX / innerWidth - .5) * 2; want.py = (e.clientY / innerHeight - .5) * 2; wake(); }, { passive: true });
  new ResizeObserver(measure).observe(document.body);
  measure(); now.stage = read(); now.t = inside.slice(); if (now.stage > .2) { intro = 1; now.d = RUN[Math.round(now.stage)][0]; }
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); document.documentElement.classList.remove('gl'); });
  canvas.addEventListener('webglcontextrestored', () => { document.documentElement.classList.add('gl'); measure(); });
  // for checks and for rendering the still images
  function still(i, w, h) { // one stop on its own, transparent background; i = -1 draws the whole line
    renderer.setPixelRatio(1); renderer.setSize(w, h, false); intro = 1;
    pads.forEach((p, n) => { p.visible = i < 0 || n === i; }); stops.forEach((f) => f(1));
    const [px, pz, pr] = along(i < 0 ? 3.2 : [15, 27, 48.4, 61, 74.6][i]); parcel.position.set(px, BELT, pz); parcel.rotation.y = i === 4 ? 0 : pr;
    const [x, z] = i < 0 ? [17.5, -14.5] : STOPS[i], vis = i < 0 ? 62 : 19.5, vh = vis * h / w, dist = vh / (2 * Math.tan(MathUtils.degToRad(camera.fov / 2))), el = MathUtils.degToRad(31);
    look.set(x, 1.4, z); dir.set(Math.SQRT1_2 * Math.cos(el), Math.sin(el), Math.SQRT1_2 * Math.cos(el));
    camera.clearViewOffset(); camera.aspect = w / h; camera.near = 1; camera.far = dist + 160; camera.position.copy(look).addScaledVector(dir, dist); camera.lookAt(look); camera.updateProjectionMatrix();
    renderer.render(scene, camera); return canvas.toDataURL('image/webp', .86);
  }
  return { renderer, still, info: () => renderer.info.render, settle() { intro = 1; for (let q = 0; q < 200; q++) { last = 0; frame(50); } } };
}
