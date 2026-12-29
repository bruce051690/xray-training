/* Portable X 光模擬。人體假體與成像沿用 phantom.js（與 X 光室擺位模擬共用）。
   單位公分，Y 朝上；床的長軸是 X，病人頭朝 -X，病人右側朝 +Z（門與走道這一側）。 */
{
const $ = i => document.getElementById(i), P = window.Phantom, V = P.v, D = Math.PI / 180, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const TH = 62, BZ = -40, HY = 92, HX = -94, BED = { x0: -188, x1: 26, z0: -88, z1: 8 };   // 床面高、床中線、髖部轉折點
const CK = 1.4;                                                                        // 片匣厚度
const MAS = [.5, .63, .8, 1, 1.25, 1.6, 2, 2.5, 3.2, 4, 5, 6.3, 8, 10, 12.5, 16, 20, 25, 32, 40, 50];

/* 三個情境。條件與標準為教學用假設，需科內核對 */
const CASES = [
  { id: 'icu', name: 'Portable Chest AP (supine)', part: 'Chest', short: 'ICU 插管', bed: 'ICU 07 床', who: '劉建宏', sex: '男', dob: [1960, 5, 12], st: '鎮靜、使用呼吸器，無法配合', coop: 0, vent: 1, lead: 1,
    hob: 30, clue: '心尖和主動脈弓在病人左側，NG tube 也往左側的胃走。', ref: { kvp: 85, mas: 2, sid: 110 }, need: ['apexL', 'apexR', 'cpL', 'cpR'], needZh: '兩側 lung apex 到 costophrenic angle', fmax: [38, 42], fTxt: '左右到肺野外側、上下到 lung apex 和 costophrenic angle 就夠了。', ceph: [-10, 0], cephZh: '垂直 sternum（約 caudad 5°）', sid: [100, 130], cy: 123, crZh: 'T7',
    inLines: { ett: 1, cvc: 1, ng: 1 }, fam: 0, obs: ['iv', 'table', 'trash'], hose: [[-62, 10], [-40, 34], [-22, 40]], hoseZh: '胸腔引流管' },
  { id: 'ward', name: 'Portable Chest AP (semi-erect)', part: 'Chest', short: '病房清醒', bed: '8B 12 床', who: '郭怡君', sex: '女', dob: [1992, 4, 17], st: '清醒，可配合坐起與閉氣', coop: 1, vent: 0, lead: 0, f: 1, item: 1,
    hob: 15, wantHob: [40, 80], clue: '心尖、主動脈弓和胃泡都在病人左側。', ref: { kvp: 85, mas: 2, sid: 110 }, need: ['apexL', 'apexR', 'cpL', 'cpR'], needZh: '兩側 lung apex 到 costophrenic angle', fmax: [38, 42], fTxt: '左右到肺野外側、上下到 lung apex 和 costophrenic angle 就夠了。', ceph: [-10, 0], cephZh: '垂直 sternum（約 caudad 5°）', sid: [100, 130], cy: 123, crZh: 'T7',
    inLines: { patch: 1 }, fam: 1, obs: ['iv', 'chair', 'table'], hose: null },
  { id: 'kub', name: 'Portable KUB (AP supine)', part: 'Abdomen', short: '躁動 KUB', bed: '9A 03 床', who: '曾文彬', sex: '男', dob: [1947, 8, 6], st: '譫妄、躁動，聽不懂指令', coop: 0, vent: 0, lead: 0, rest: 1,
    hob: 0, clue: 'NG tube 往病人左側的胃走，肝臟在右側，右腎通常比左腎低。', ref: { kvp: 78, mas: 20, sid: 110 }, grid: 1, need: ['kidL', 'kidR', 'symph'], needZh: '兩側 kidney 到 symphysis pubis', fmax: [36, 43], fTxt: '左右到身體兩側、上下包含 kidney 和 symphysis pubis 就夠了。', ceph: [-3, 3], cephZh: '垂直 IR（0°）', sid: [100, 120], cy: 101, crZh: 'iliac crest',
    inLines: { ng: 1 }, fam: 1, obs: ['iv', 'chair', 'trash'], hose: [[-30, 10], [-10, 30], [10, 34]], hoseZh: '尿管' }
];
const dobTxt = c => `民國 ${c.dob[0] - 1911} 年 ${c.dob[1]} 月 ${c.dob[2]} 日`, female = c => c.sex === '女';
const ageOf = c => { const n = new Date(), [y, m, d] = c.dob; return n.getFullYear() - y - (n.getMonth() + 1 < m || n.getMonth() + 1 === m && n.getDate() < d ? 1 : 0); };
/* 劑量預設鍵：[名稱, kVp, mAs]，以 SID 110 cm、KUB 加 grid 為準 */
const PRE = { chest: ['Chest', 85, 2], abd: ['KUB／Abdomen', 78, 20], pelvis: ['Pelvis', 80, 16], ext: ['四肢', 60, 3.2] };
/* 情境題：右位心與體內植入物。pt 病人、fa 家屬、nu 護理師，各有 [知道, 不知道] 兩種回答 */
const TRAPS = { icu: ['dextro', 'pacer'], ward: ['dextro', 'pacer'], kub: ['screw'] };
const TRAP = {
  dextro: { n: '右位心', pt: ['知道，醫生說過我的心臟長在右邊。', '我不知道耶，沒有人跟我說過。'], fa: ['有，醫生說過他的心臟長在右邊。', '我不清楚，沒聽醫生說過。'], nu: ['有，病歷上寫右位心，內臟左右相反。', '交班沒有提到，要再查一下。'], doc: '有，這位病人病歷上記載右位心，內臟左右相反。影像方向沒有問題。', old: '一年前的 Chest 也是心尖和胃泡在病人右側，R 標在同一邊。', why: 'R 標對了，是病人的內臟左右相反，不能把標示改掉。' },
  pacer: { n: '心臟節律器', pt: ['有，我左胸裝過心臟節律器。', '我以前好像開過刀，但是不知道裝了什麼。'], fa: ['有，他左胸裝過心臟節律器。', '他好像開過刀，但是我不知道裝了什麼。'], nu: ['有，他裝過心臟節律器。', '交班沒有提到，要再查一下。'], doc: '有，病歷記載裝過心臟節律器，可以上傳。', old: '半年前的 Chest 就看得到左胸的節律器和導線。', why: '節律器在體內拿不下來，不是沒取下的異物，也不用因此重照。' },
  screw: { n: '腰椎骨釘', pt: ['有，我腰椎開過刀，有打骨釘。', '我背後開過刀，但是不知道裡面有放東西。'], fa: ['有，他腰椎開過刀，有打骨釘。', '他背後開過刀，但是我不知道有沒有放東西。'], nu: ['有，他腰椎有打骨釘。', '交班沒有提到，要再查一下。'], doc: '有，病歷記載做過腰椎內固定手術，可以上傳。', old: '去年的 KUB 就看得到腰椎骨釘。', why: '骨釘在體內拿不下來，不是沒取下的異物，也不用因此重照。' } };
const trapOf = c => window.PT?.trap ?? (Math.random() < .3 ? TRAPS[c.id][Math.floor(Math.random() * TRAPS[c.id].length)] : '');
const OBS = { iv: { n: '點滴架', r: 20, p: [-150, 38], to: [-172, 24] }, table: { n: '床旁餐桌', w: 72, d: 42, p: [-66, 62], to: [150, -150] }, chair: { n: '椅子', w: 46, d: 46, p: [-120, 92], to: [90, -160] }, trash: { n: '垃圾桶', r: 16, p: [-8, 96], to: [-60, -168] } };
const fresh = n => { const r = (a, b) => Math.round(a + Math.random() * (b - a)), c = CASES[n], s = () => r(0, 1) ? 1 : -1;
  return { n, shots: 0, t0: Date.now(), got: 0, bad: {}, obs: c.obs.map(k => ({ k, m: 0 })), mx: 196, mz: 112, mr: 180, brake: 0, slow: 0,
    ded: {}, kit: { ir: 0, cover: 0, apron: 0, grid: 0 }, wash: 0, id: 0, tell: 0, preg: 0, nurse: 0, napr: 0, tidy: 0, lead: c.lead, item: c.item || 0, hob: c.hob, roll: s() * r(5, 9), off: s() * 3, calm: 0,
    ir: 0, ix: 0, iy: 0, ia: 0, land: 0, grid: 0, latch: 1, th: 180, r: 55, y: 135, al: 0, be: 0, col: 0, w: 20, h: 20, light: 0, kvp: 70, mi: 9, fam: c.fam, apron: 0, dist: .5, look: 0, warn: 0,
    done: {}, said: {}, lean: 0, idN: 0, idB: 0, nod: 0, band: 0, pre: '', trap: trapOf(c), know: { pt: r(0, 1), fa: r(0, 1), nu: r(0, 1) }, asked: 0, src: 0, redo: 0, redoSaid: 0, end: 0 }; };
let S = fresh(0), tab = 'req', view = 'drive', vis = { ray: 1, mark: 0 }, clock = 0, br = { m: 'free', t: 0 }, ready = 0;
const C = () => CASES[S.n], bad = k => { S.bad[k] = (S.bad[k] || 0) + 1; };

/* ---------- 幾何：3D、影像、評分都用這一組 ---------- */
const axes = h => { const c = Math.cos(h * D), s = Math.sin(h * D); return { y: [-c, s, 0], z: [s, c, 0] }; };
function poseOf(s, leg) {
  const a = axes(leg ? 0 : s.hob), y = a.y; let z = a.z, x = V.cross(y, z); const c = Math.cos(s.roll * D), n = Math.sin(s.roll * D), g = [HX, TH, BZ];
  const o = V.add(V.add(V.add(g, V.mul(z, 11.3 + CK)), V.mul(y, -HY)), V.mul(x, s.off)); if (!leg) { z = V.norm(V.add(V.mul(z, c), V.mul(x, n))); x = V.cross(y, z); }
  return { x, y, z, o };
}
const toRoom = (p, b) => V.add(p.o, V.add(V.add(V.mul(p.x, b[0]), V.mul(p.y, b[1])), V.mul(p.z, b[2])));
const dirBody = (p, d) => [V.dot(d, p.x), V.dot(d, p.y), V.dot(d, p.z)], toBody = (p, r) => dirBody(p, V.sub(r, p.o));
function irOf(s) { const a = axes(s.hob), x = V.cross(a.y, a.z), c = Math.cos(s.ia * D), n = Math.sin(s.ia * D); return { c: V.add(V.add([HX, TH, BZ], V.mul(a.y, s.iy - HY)), V.add(V.mul(x, s.ix), V.mul(a.z, CK))), u: V.add(V.mul(x, c), V.mul(a.y, n)), v: V.add(V.mul(a.y, c), V.mul(x, -n)), n: a.z, w: s.land ? 43 : 35, h: s.land ? 35 : 43 }; }
const fwd = r => [Math.cos(r * D), 0, Math.sin(r * D)];
const colOf = s => V.add([s.mx, 0, s.mz], V.mul(fwd(s.mr), 62));                         // 立柱位置
function tubeOf(s) {
  const a = fwd(s.mr + s.th), q = [-a[2], 0, a[0]], cl = Math.cos(s.al * D), sl = Math.sin(s.al * D), cb = Math.cos(s.be * D), sb = Math.sin(s.be * D), d0 = [q[0] * sl, -cl, q[2] * sl];
  const d = V.add(V.mul(d0, cb), V.mul(a, sb)), es = [q[0] * cl, sl, q[2] * cl], ea = V.add(V.mul(a, cb), V.mul(d0, -sb)), c = Math.cos(s.col * D), n = Math.sin(s.col * D), k = colOf(s);
  return { o: [k[0] + a[0] * s.r, s.y, k[2] + a[2] * s.r], d, side: V.add(V.mul(ea, c), V.mul(es, n)), up: V.add(V.mul(es, c), V.mul(ea, -n)), a, ea, es };
}
const hit = (o, d, ir) => { const dn = V.dot(d, ir.n), k = V.dot(V.sub(ir.c, o), ir.n) / dn; return dn < 0 && k > 0 && isFinite(k) && k < 400 ? { k, p: V.add(o, V.mul(d, k)) } : null; };
const angle = (d, x, y, z) => ({ ceph: Math.atan2(V.dot(d, y), -V.dot(d, z)) / D, lat: Math.atan2(V.dot(d, x), -V.dot(d, z)) / D });
/* 呼吸：0 吐氣、1 吸飽 */
function breath(t) {
  const c = C(), free = c.vent ? (() => { const p = (t % 4) / 4; return p < .3 ? .9 * Math.sin(p / .3 * Math.PI / 2) : p < .42 ? .9 : .9 * Math.exp(-(p - .42) * 7); })() : .25 + .2 * Math.sin(t * 1.6);
  if (br.m === 'free' || !c.coop) return free; const k = t - br.t, f = .3, g = br.m === 'in' ? 1 : br.m === 'out' ? 0 : f, e = br.hold ? HOLDS : 2; if (k < 1.8) return f + (g - f) * Math.sin(k / 1.8 * Math.PI / 2); if (k < e) return g; if (k < e + 1.8) return g + (f - g) * (k - e) / 1.8; br.m = 'free'; return free;
}

/* ---------- 3D 病房 ---------- */
const T = THREE, R = new T.WebGLRenderer({ antialias: true }), sc = new T.Scene(), cam = new T.PerspectiveCamera(38, 1, 2, 2500);
R.shadowMap.enabled = true; R.setPixelRatio(Math.min(2, devicePixelRatio)); $('room').prepend(R.domElement); $('load').remove(); R.domElement.setAttribute('aria-label', '3D 病房，可拖曳旋轉視角，也可直接拖動 tube');
sc.background = new T.Color('#cfe0d8');
const M = (c, o = {}) => new T.MeshStandardMaterial({ color: c, roughness: .75, ...o });
const mWhite = M('#f3f5f2'), mGrey = M('#a9b5b2'), mDark = M('#2c4744'), mAcc = M('#ff7a5c'), mSkin = M('#dba585'), mGown = M('#7fb3cf'), mHair = M('#2f2622'), mPanel = M('#38504d'), mPad = M('#e8eeea'), mTyre = M('#22302e'), mWood = M('#c79f72'), mBlk = M('#b9d3c6');
const mesh = (g, m, x, y, z, par = sc) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; par.add(o); return o; };
const bx = (w, h, d, m, x, y, z, par) => mesh(new T.BoxGeometry(w, h, d), m, x, y, z, par), cy = (r, h, m, x, y, z, par, r2 = r) => mesh(new T.CylinderGeometry(r, r2, h, 22), m, x, y, z, par), grp = (p = sc) => { const g = new T.Group(); p.add(g); return g; };
sc.add(new T.HemisphereLight('#ffffff', '#8fb0a5', 1.7)); const sun = new T.DirectionalLight('#fff6e6', 1.25); sun.position.set(160, 330, 220); sc.add(sun);
bx(450, 2, 390, M('#7fa79b'), 22, -1, 0).castShadow = false; bx(120, 2, 390, M('#93b5aa'), 310, -1.2, 0).castShadow = false;
bx(450, 270, 4, M('#dbe8e1'), 22, 135, -197).castShadow = false; bx(4, 270, 390, M('#cddfd6'), -205, 135, 0).castShadow = false;
const doorW = grp(); { const w = M('#d5e4dc'); bx(4, 270, 230, w, 249, 135, -80, doorW); bx(4, 270, 20, w, 249, 135, 187, doorW); bx(4, 60, 142, w, 249, 240, 106, doorW); } bx(3, 210, 3, mAcc, 246, 105, 35); bx(3, 210, 3, mAcc, 246, 105, 177); bx(3, 3, 145, mAcc, 246, 210, 106);
bx(4, 26, 190, M('#8fb7ab'), -201, 135, BZ).castShadow = false; for (const z of [-90, -70, 0, 18]) bx(3, 8, 8, mWhite, -198, 135, z);
bx(110, 70, 2, M('#8fc4d0', { roughness: .2 }), 60, 150, -194);
// 病床：床頭段可升降
const headSec = grp(); headSec.position.set(HX, TH, BZ); bx(94, 12, 90, mPad, -47, -6, 0, headSec); bx(96, 3, 94, mGrey, -47, -13.5, 0, headSec); bx(20, 9, 48, mWhite, -80, 3, 0, headSec); for (const s of [1, -1]) { bx(56, 3, 2, mWhite, -48, 20, s * 48, headSec); for (const x of [-70, -48, -26]) bx(2, 30, 2, mWhite, x, 5, s * 48, headSec); }
bx(120, 12, 90, mPad, HX + 60, TH - 6, BZ); bx(120, 3, 94, mGrey, HX + 60, TH - 13.5, BZ); bx(3, 40, 94, mWhite, 27, 62, BZ); bx(3, 62, 94, mWhite, -189, 72, BZ); bx(150, 14, 50, mPanel, -80, 30, BZ); for (const x of [-160, 0]) for (const z of [-38, 38]) { const w = cy(6, 4, mTyre, x, 6, BZ + z); w.rotation.x = Math.PI / 2; bx(4, 30, 4, mGrey, x, 24, BZ + z); }
const pipe = (pts, r, m, par, seg = 40, closed = false) => mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p)), closed, 'catmullrom', .35), seg, r, 10, closed), m, 0, 0, 0, par);
// 病人：外形是真實人體表面（SKIN），與 X 光影像用同一套身體座標；下半身留在床面，上半身跟著床頭抬高
const pt = grp(), legG = grp(); pt.matrixAutoUpdate = legG.matrixAutoUpdate = false; const mCloth = M('#7fb3cf', { side: T.DoubleSide, roughness: .9 }), REST = -11.2;
const rod = (a, b, r0, r1, m, par) => { const A = new T.Vector3(...a), d = new T.Vector3(...b).sub(A), l = d.length(), o = mesh(new T.CylinderGeometry(r1, r0, l, 18), m, 0, 0, 0, par); o.position.copy(A).addScaledVector(d, .5); o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()); return o; }, ball = (p, r, m, par) => mesh(new T.SphereGeometry(r, 18, 14), m, ...p, par);
/* 女性外形：同一套關節，只改體表輪廓，手和腳的位置不變 */
function femme(e) {
  const o = new Float32Array(e.p0.length), it = (v, a, b) => { let i = 1; while (i < a.length - 1 && v > a[i]) i++; const t = Math.max(0, Math.min(1, (v - a[i - 1]) / (a[i] - a[i - 1]))); return b[i - 1] + (b[i] - b[i - 1]) * t * t * (3 - 2 * t); };
  const AX = [[[15.9, 135.4, -1.2], [21.3, 109.2, -2]], [[21.3, 109.2, -2], [25.3, 88.2, 2.7]], 0, [[8.7, 89.8, -.85], [9.2, 45.9, -.4]], [[9.2, 45.9, -.4], [9.1, 8.7, -1.2]], 0], K = [.84, .84, 1, .97, .9, 1], SH = [1.7, .7, 0, 0, 0, 0];
  for (let i = 0; i < o.length / 3; i++) {
    const p = [e.p0[i * 3], e.p0[i * 3 + 1], e.p0[i * 3 + 2]], sd = p[0] < 0 ? -1 : 1, a = [Math.abs(p[0]), p[1], p[2]]; let d = [0, 0, 0];
    for (let j = 0; j < 3; j++) {
      const sg = e.w[i * 6 + j], w = e.w[i * 6 + 3 + j] / 255; if (w < .004) continue; let q = [...a];
      if (sg === 0) {
        const ss = Math.max(0, Math.min(1, (149 - a[1]) / 8)); q[0] *= 1 + (it(a[1], [84, 95, 109, 124, 138], [1.03, 1.06, .85, .9, .9]) - 1) * ss; q[2] = -1 + (a[2] + 1) * (1 + (it(a[1], [84, 95, 110, 124, 138], [1.02, 1.03, .88, .93, .92]) - 1) * ss);
        if (a[2] > 0) q[2] += 2.7 * Math.exp(-(((a[0] - 7) / 5) ** 2) - ((a[1] - 124.5) / (a[1] > 124.5 ? 7 : 5.2)) ** 2) * Math.min(1, a[2] / 5); }
      if (sg <= 1) { const nk = Math.exp(-(((a[1] - 145) / 5) ** 2)) * (e.n === 'skin' ? 1 : 0) * (a[0] < 9 ? 1 : 0); q[0] *= 1 - .12 * nk; q[2] = -1.5 + (q[2] + 1.5) * (1 - .1 * nk); }
      if (sg === 1 && !/hair/.test(e.n)) { const jw = Math.exp(-(((a[1] - 147.5) / 4) ** 2)) * Math.max(0, Math.min(1, (a[2] + 1) / 4)); q[0] *= 1 - .1 * jw; if (e.n === 'brow') { q[1] = 158.2 + (a[1] - 158) * .55; } if (e.n === 'lip') q[1] = 149.3 + (a[1] - 149.3) * 1.12; }
      if (sg > 1) { const k = (sg - 2) % 6, A = AX[k]; if (A) { const u = V.norm(V.sub(A[1], A[0])), c = V.add(A[0], V.mul(u, V.dot(V.sub(a, A[0]), u))); q = V.add(c, V.mul(V.sub(a, c), e.n === 'cloth' && k === 3 ? 1.02 : K[k])); } q[0] -= SH[k]; }
      d = V.add(d, V.mul(V.sub(q, a), w)); }
    o[i * 3] = p[0] + d[0] * sd; o[i * 3 + 1] = p[1] + d[1]; o[i * 3 + 2] = p[2] + d[2]; }
  return o;
}
const SK = (() => {
  const K = window.SKIN, b = atob(K.b), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i);
  const P0 = new Int16Array(u.buffer, 0, K.nv * 3), F = new Uint16Array(u.buffer.slice(K.nv * 6, K.nv * 6 + K.ni * 6)), W = new Uint8Array(u.buffer, K.nv * 6 + K.ni * 6), o = { breath: 0, chin: 0, arms: 'side', legs: 'flat' };
  const sk = M('#d9a486', { roughness: .62 }), mLock = M('#2f2622', { roughness: .95, side: T.DoubleSide }), mt = { skin: sk, ear: sk, cloth: mCloth, hair: mLock, hairf: mLock, brow: mHair, lip: M('#b9705f') }, X = [p => p, p => P.headTo(p, o)], out = [];
  for (const sd of [1, -1]) { const L = P.limbs(o, sd); for (const f of [L.hum, L.fore, L.hnd, L.sfem, L.stib, L.foot]) X.push(p => { const q = f([p[0] * sd, p[1], p[2]]); return [q[0] * sd, q[1], q[2]]; }); }
  const lay = (raw, v0) => {   // 站姿外形擺成躺姿；一起算出吸氣時胸腹的起伏
    const p0 = new Float32Array(raw.length), mo = new Float32Array(raw.length);
    for (let i = 0; i < raw.length / 3; i++) {
      const p = [raw[i * 3], raw[i * 3 + 1], raw[i * 3 + 2]], q = [0, 0, 0]; for (let j = 0; j < 3; j++) { const w = W[(v0 + i) * 6 + 3 + j] / 255; if (w > .004) { const r = X[W[(v0 + i) * 6 + j]](p); for (let c = 0; c < 3; c++) q[c] += r[c] * w; } }
      q[2] = Math.max(q[2], REST); p0.set(q, i * 3);                                                                              // 躺著時背部貼平床面
      const torsoOnly = W[(v0 + i) * 6] === 0 ? W[(v0 + i) * 6 + 3] / 255 : 0; mo[i * 3 + 2] = 1.5 * torsoOnly * clamp((q[2] + 4) / 13, 0, 1) * Math.exp(-(((q[1] - 116) / 17) ** 2));
    }
    return { p0, mo };
  };
  for (const [n, [v0, nv, f0, nf]] of Object.entries(K.g)) {
    const raw = new Float32Array(nv * 3); for (let i = 0; i < nv * 3; i++) raw[i] = P0[v0 * 3 + i] / 180;
    const male = lay(raw, v0), female = lay(femme({ n, p0: raw, w: W.subarray(v0 * 6, (v0 + nv) * 6) }), v0), p0 = male.p0, mo = new T.BufferAttribute(male.mo, 3);
    const g = new T.BufferGeometry(), at = new T.BufferAttribute(p0.slice(), 3); g.setAttribute('position', at); g.setIndex(new T.BufferAttribute(F.slice(f0 * 3, (f0 + nf) * 3), 1)); g.morphAttributes.position = [mo]; g.morphTargetsRelative = true; g.computeVertexNormals();
    const m = mesh(g, mt[n], 0, 0, 0, pt); m.frustumCulled = false; m.morphTargetInfluences = [0]; if (n === 'hairf') m.visible = false; out.push({ n, m, p0, pm: male.p0, pf: female.p0 });
  }
  return out;
})();
const surf = (x, y) => { let z = REST; for (const e of SK) if (e.n === 'cloth' || e.n === 'skin') for (let i = 0; i < e.p0.length; i += 3) if (Math.abs(e.p0[i] - x) < 1.6 && Math.abs(e.p0[i + 1] - y) < 1.6) z = Math.max(z, e.p0[i + 2]); return z; };
/* 髖部以下轉回平躺的座標，轉折處漸變 */
let bendK = '', sexNow = 0;
/* 病人外觀跟著情境的性別；骨骼與影像不分性別 */
function setSex(f) { if (f === sexNow) return; sexNow = f; for (const e of SK) { e.p0 = f ? e.pf : e.pm; if (e.n === 'hair') e.m.visible = !f; if (e.n === 'hairf') e.m.visible = !!f; if (e.n === 'lip') e.m.material.color.set(f ? '#c4575a' : '#b9705f'); } bendK = ''; }
function bendSkin(p, q) {
  const k = [p.o, p.x, p.z, q.o].flat().map(v => v.toFixed(3)).join(); if (k === bendK) return; bendK = k; const O = V.sub(q.o, p.o), m = [q.x, q.y, q.z].map(a => dirBody(p, a)), t = dirBody(p, O);
  for (const e of SK) { const a = e.m.geometry.attributes.position, b = a.array, c = e.p0; for (let i = 0; i < c.length; i += 3) { const x = c[i], y = c[i + 1], z = c[i + 2], w = 1 - clamp((y - HY + 9) / 20, 0, 1), f = w * w * (3 - 2 * w); if (!f) { b[i] = x; b[i + 1] = y; b[i + 2] = z; continue; } for (let d = 0; d < 3; d++) b[i + d] = c[i + d] * (1 - f) + f * (t[d] + m[0][d] * x + m[1][d] * y + m[2][d] * z); } a.needsUpdate = true; e.m.geometry.computeVertexNormals(); }
}
// 被子：依腿部外形垂下的布面
{ const cs = 2, nx = 45, ny = 39, X0 = -44, Y0 = -6, H = new Float32Array(nx * ny).fill(REST), at = (i, j) => j * nx + i;
  for (const e of SK) for (let i = 0; i < e.p0.length; i += 3) { const a = Math.round((e.p0[i] - X0) / cs), b = Math.round((e.p0[i + 1] - Y0) / cs); if (a >= 0 && a < nx && b >= 0 && b < ny) H[at(a, b)] = Math.max(H[at(a, b)], e.p0[i + 2]); }
  let G = new Float32Array(nx * ny); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { let z = REST; for (let b = Math.max(0, j - 12); b < Math.min(ny, j + 13); b++) for (let a = Math.max(0, i - 12); a < Math.min(nx, i + 13); a++) z = Math.max(z, H[at(a, b)] - .95 * cs * Math.hypot(a - i, b - j)); G[at(i, j)] = z; }
  for (let n = 0; n < 3; n++) { const o = G.slice(); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { let q = 0, k = 0; for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) if (i + a >= 0 && i + a < nx && j + b >= 0 && j + b < ny) { q += o[at(i + a, j + b)]; k++; } G[at(i, j)] = q / k; } }
  const sheet = (j0, up, m) => { const ps = [], ix = [], w = nx + 2; for (let j = j0; j < ny; j++) for (let i = -1; i <= nx; i++) { const e = i < 0 || i === nx, x = e ? (i < 0 ? -1 : 1) * (46.4 + up * .3) : X0 + i * cs, y = Y0 + j * cs, z = e ? REST - 15 : G[at(i, j)] + up + .3 * Math.sin(x * .33 + y * .21) + .2 * Math.sin(y * .5 - x * .12), a = (j - j0) * w + i + 1; ps.push(x, y, z); if (i < nx && j < ny - 1) ix.push(a, a + 1, a + w, a + 1, a + w + 1, a + w); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(ps, 3)); g.setIndex(ix); g.computeVertexNormals(); mesh(g, m, 0, 0, 0, legG).frustumCulled = false; return j => { const o = []; for (let i = 0; i < nx; i++) o.push([X0 + i * cs, Y0 + j * cs, G[at(i, j)] + up - .3]); return o; }; };
  sheet(0, 2.3, M('#a9c8ba', { side: T.DoubleSide, roughness: .95 })); const mFold = M('#eef3ee', { side: T.DoubleSide, roughness: .95 }), f = sheet(ny - 6, 3.3, mFold); pipe(f(ny - 1), .9, mFold, legG, 90); pipe(f(ny - 6), .5, mFold, legG, 90); }   // 被頭反摺
const eyeG = grp(pt); eyeG.position.set(0, 152, -1); for (const q of [1, -1]) { const w = mesh(new T.SphereGeometry(1, 20, 14), M('#f4efe8', { roughness: .3 }), q * 3.05, 3.15, 9.95, eyeG); w.scale.set(1.25, .42, .75); const i = mesh(new T.SphereGeometry(1, 20, 14), M('#33221a', { roughness: .2 }), q * 3, 3.15, 10.4, eyeG); i.scale.set(.46, .42, .4); const l = mesh(new T.TorusGeometry(1.3, .13, 6, 20, Math.PI), mHair, q * 3.05, 3.2, 10.35, eyeG); l.scale.y = .42; }
const neckG = grp(pt); { const m = M('#d9a520', { metalness: .6, roughness: .3 }), n = mesh(new T.TorusGeometry(9.6, .42, 8, 40), m, 0, 141, 2.2, neckG); n.rotation.x = -46 * D; n.scale.set(.88, 1.22, 1); mesh(new T.SphereGeometry(1.1, 12, 10), m, 0, 132.6, 11.8, neckG); }
const mkG = grp(pt); for (const [n, y] of [['T7', P.MARK.T7[1]], ['Iliac crest', P.MARK.crest[1]], ['Symphysis', 88.3]]) { const c = document.createElement('canvas'); c.width = 260; c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#143f3b'; g.fillRect(0, 0, 260, 64); g.fillStyle = '#fff'; g.font = '700 40px Arial'; g.textAlign = 'center'; g.fillText(n, 130, 47); const sp = new T.Sprite(new T.SpriteMaterial({ map: new T.CanvasTexture(c), depthTest: false })); sp.scale.set(20, 5, 1); sp.position.set(-36, y, 4); sp.renderOrder = 12; mkG.add(sp); const l = new T.Line(new T.BufferGeometry().setFromPoints([new T.Vector3(-26, y, 6), new T.Vector3(24, y, 6)]), new T.LineBasicMaterial({ color: '#0e3330', depthTest: false })); l.renderOrder = 11; mkG.add(l); }
// 片匣
const irG = grp(); irG.matrixAutoUpdate = false; const irB = bx(1, 1, CK, mDark, 0, 0, -CK / 2, irG), irO = mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ color: '#ff7a5c', transparent: true, opacity: .38, depthTest: false, side: T.DoubleSide }), 0, 0, 0, irG); irO.castShadow = false; irO.renderOrder = 5; { const e = new T.LineSegments(new T.EdgesGeometry(new T.PlaneGeometry(1, 1)), new T.LineBasicMaterial({ color: '#c93c1c', depthTest: false })); e.renderOrder = 6; irO.add(e); }
// 移動式 X 光機（車頭朝 +X；原點在後輪軸中心）
const mShell = M('#f6f8f5', { roughness: .32 }), mTrim = M('#c3cdca', { roughness: .4, metalness: .25 }), mSteel = M('#8f9d9a', { roughness: .3, metalness: .6 }), mBlack = M('#1c2827', { roughness: .5 }), mLed = M('#4fd39a', { emissive: '#1f9a64' }), mCable = M('#2a3836', { roughness: .9 });
/* 圓角多邊形：pts 為 [x, y, 圓角半徑] */
function outline(pts) { const sh = new T.Shape(), n = pts.length; pts.forEach((p, i) => { const a = pts[(i + n - 1) % n], b = pts[(i + 1) % n], to = (q, r) => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]), k = Math.min(r, l / 2) / l; return [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k]; }, u = to(a, p[2]), v = to(b, p[2]); i ? sh.lineTo(...u) : sh.moveTo(...u); sh.quadraticCurveTo(p[0], p[1], ...v); }); sh.closePath(); return sh; }
const rect = (w, h, r) => outline([[-w / 2, -h / 2, r], [w / 2, -h / 2, r], [w / 2, h / 2, r], [-w / 2, h / 2, r]]);
const slab = (sh, d, bev, m, x, y, z, par) => { const g = new T.ExtrudeGeometry(sh, { depth: d - 2 * bev, bevelEnabled: bev > 0, bevelSize: bev, bevelThickness: bev, bevelOffset: -bev, bevelSegments: 4, curveSegments: 8 }); g.translate(0, 0, bev - d / 2); return mesh(g, m, x, y, z, par); };
const rb = (w, h, d, r, m, x, y, z, par) => slab(rect(w, h, r * 1.6), d, r, m, x, y, z, par);
const along = (o, ax) => { if (ax === 'x') o.rotation.y = Math.PI / 2; else if (ax === 'y') o.rotation.x = -Math.PI / 2; return o; };
const pic = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; };
const car = grp(), casters = [], rears = [];
slab(outline([[-20, 20, 7], [70, 20, 6], [77, 27, 6], [77, 46, 7], [68, 55, 6], [47, 55, 5], [37, 60, 6], [30, 79, 7], [4, 87, 5], [-22, 76, 6], [-22, 40, 9]]), 48, 2.4, mShell, 0, 0, 0, car);
slab(outline([[-15, 14, 3], [70, 14, 3], [75, 19, 3], [75, 27, 3], [-19, 27, 3]]), 45, 1, mPanel, 0, 0, 0, car);
for (const k of [1, -1]) {
  slab(outline([[20, 31, 3], [70, 31, 3], [70, 45, 4], [30, 45, 4]]), .8, .2, mTrim, 0, 0, k * 24.1, car);                    // 側面檢修蓋
  slab(outline([[-14, 60, 2], [27, 66, 2], [25.5, 70, 2], [-14, 64, 2]]), .9, .2, mAcc, 0, 0, k * 24.1, car);
  for (let i = 0; i < 5; i++) bx(1, 7, .5, mBlack, 56 + i * 2.6, 38, k * 24.5, car);                                       // 散熱孔
  const f = mesh(new T.TorusGeometry(15.6, 1.3, 8, 30, Math.PI), mPanel, 0, 14, k * 23.6, car); f.scale.z = .8;
}
rb(6, 9, 51, 2.4, mTyre, 76, 23, 0, car); for (const k of [1, -1]) rb(1, 3, 9, .4, mLed, 77.2, 41, k * 14, car);
// 操作台：螢幕顯示目前的 kVp 和 mAs
const con = grp(car); con.position.set(-8.8, 82.4, 0); con.rotation.z = .4; along(rb(27, 40, 3, 1.4, mBlack, 0, 0, 0, con), 'y');
let scrKey = ''; const scr = document.createElement('canvas'); scr.width = 512; scr.height = 320; const scrT = new T.CanvasTexture(scr); scrT.colorSpace = T.SRGBColorSpace;
{ const o = mesh(new T.PlaneGeometry(35, 21.9), new T.MeshBasicMaterial({ map: scrT }), .4, 1.62, 0, con); o.castShadow = false; o.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(new T.Vector3(0, 0, 1), new T.Vector3(1, 0, 0), new T.Vector3(0, 1, 0))); }
function screen() {
  const k = [C().name, S.pre, S.got].join(); if (k === scrKey) return; scrKey = k; const g = scr.getContext('2d'), t = (x, y, s, f, c) => { g.font = f; g.fillStyle = c; g.fillText(s, x, y); };
  g.fillStyle = '#0e3330'; g.fillRect(0, 0, 512, 320); g.fillStyle = '#1d5650'; g.fillRect(0, 0, 512, 56); t(20, 38, C().name, '700 25px Arial', '#f2f8f4');
  g.fillStyle = '#143f3b'; g.fillRect(20, 78, 226, 150); g.fillRect(266, 78, 226, 150); t(38, 114, 'kVp', '700 26px Arial', '#9fc4ba'); t(284, 114, 'mAs', '700 26px Arial', '#9fc4ba'); t(38, 204, S.pre ? S.kvp : '--', '700 84px Arial', '#fff'); t(284, 204, S.pre ? MAS[S.mi] : '--', '700 84px Arial', '#fff');
  g.fillStyle = S.got ? '#4fd39a' : '#ff7a5c'; g.fillRect(20, 250, 472, 48); t(38, 283, S.got ? 'PACS' : 'DR', '700 26px Arial', '#0e3330'); scrT.needsUpdate = true;
}
pipe([[-19, 66, 21], [-26, 72, 22], [-27.5, 80, 22], [-27.5, 82, 17], [-27.5, 82, 0], [-27.5, 82, -17], [-27.5, 80, -22], [-26, 72, -22], [-19, 66, -21]], 1.7, mBlack, car, 70); { const g = cy(2.1, 30, mAcc, -27.5, 82, 0, car); g.rotation.x = Math.PI / 2; }
cy(2.4, 1.6, mAcc, 16, 85, 16, car).rotation.z = .3; cy(3.2, 1, M('#e7c14a'), 16, 84.2, 16, car).rotation.z = .3;                      // 緊急停止鈕
{ const g = grp(car); g.position.set(12, 77, 25.6); rb(4, 9, 2.6, 1, mTrim, 0, 0, 0, g); cy(1.3, 9, mBlack, 0, 3, 1.8, g); cy(.9, 1.4, mAcc, 0, 8, 1.8, g); const q = []; for (let i = 0; i <= 90; i++) q.push([Math.cos(i * .9) * 1.1 - i * .14, -2 - Math.sin(i / 90 * Math.PI) * 15 , 1.8 + Math.sin(i * .9) * 1.1]); pipe(q, .3, mCable, g, 260); }   // 曝光手控開關與捲線
// 片匣收納槽：片匣放到病人身下後就空了
rb(6.5, 18, 47, 1.4, mPanel, 41, 63, 0, car); const spare = rb(2, 37, 44, .8, mBlack, 41, 73, 0, car); bx(2.2, 1.2, 12, mAcc, 0, 14, 0, spare);
for (const k of [1, -1]) {
  const w = grp(car); w.position.set(0, 14, k * 25); const t = mesh(new T.TorusGeometry(10.9, 3.1, 12, 36), mTyre, 0, 0, 0, w); t.scale.z = 1.05; const h = cy(9.4, 4.6, mTrim, 0, 0, 0, w); h.rotation.x = Math.PI / 2; const u = cy(3.4, 6.4, mShell, 0, 0, 0, w); u.rotation.x = Math.PI / 2;
  for (let i = 0; i < 5; i++) { const a = i * 72 * D, q = cy(1.7, 5, mPanel, Math.cos(a) * 6.3, Math.sin(a) * 6.3, 0, w); q.rotation.x = Math.PI / 2; } rears.push(w);
  const g = grp(car); g.position.set(62, 0, k * 19); cy(4, 3, mSteel, 0, 15, 0, g); rb(9, 5, 8.4, 1, mPanel, -2, 12.4, 0, g); for (const e of [1, -1]) rb(4, 9, 1, .3, mSteel, -4.4, 8, e * 3.6, g); const c = mesh(new T.TorusGeometry(4.2, 1.8, 10, 26), mTyre, -5, 6, 0, g); c.scale.z = 1.4; const i = cy(3.4, 3, mTrim, -5, 6, 0, g); i.rotation.x = Math.PI / 2; casters.push(g);
}
// 立柱：兩側有滑軌與高度刻度
const colG = grp(car); colG.position.set(62, 0, 0); cy(13, 3, mTrim, 0, 56, 0, colG); cy(11.5, 5, mPanel, 0, 59.5, 0, colG); along(slab(rect(13, 15, 3), 152, .8, mShell, 0, 136, 0, colG), 'y'); along(slab(rect(14.4, 16.4, 3.4), 5, 1.2, mPanel, 0, 213.5, 0, colG), 'y');
for (const k of [1, -1]) { bx(4.6, 146, .5, mBlack, 0, 136, k * 7.5, colG); for (const x of [1.5, -1.5]) bx(.7, 146, .5, mSteel, x, 136, k * 7.8, colG); }
{ const t = pic(64, 1460, (g, w, h) => { g.fillStyle = '#f6f8f5'; g.fillRect(0, 0, w, h); g.fillStyle = '#1c2827'; g.font = '700 21px Arial'; for (let c = 0; c < 146; c++) { const y = h - c * 10, v = c + 63; g.fillRect(0, y - 1, v % 10 ? (v % 5 ? 9 : 15) : 23, 2); if (v % 10 === 0 && c < 142) g.fillText(v, 26, y + 7); } }); const o = mesh(new T.PlaneGeometry(5, 146), new T.MeshStandardMaterial({ map: t, roughness: .5 }), -6.56, 136, 0, colG); o.rotation.y = -Math.PI / 2; o.castShadow = false; }
const armG = grp(colG); along(slab(rect(19, 21, 4), 19, 1.4, mShell, 0, 9, 0, armG), 'y'); along(slab(rect(19.6, 21.6, 4), 2.4, .5, mAcc, 0, 9, 0, armG), 'y'); for (const k of [1, -1]) { const q = cy(3.4, 3, mBlack, 0, 13.5, k * 11.6, armG); q.rotation.x = Math.PI / 2; const e = cy(2.2, 1, mTrim, 0, 13.5, k * 13.4, armG); e.rotation.x = Math.PI / 2; }
const arm1 = mesh(along(slab(rect(9.5, 10.5, 2), 1, 0, mShell), 'x').geometry, mShell, 0, 9, 0, armG), arm2 = mesh(slab(rect(6.6, 7.4, 1.6), 1, 0, mTrim).geometry, mTrim, 0, 9, 0, armG); for (const a of [arm1, arm2]) a.geometry.rotateY(Math.PI / 2);
const armC = along(slab(rect(11, 12, 2.6), 4, .8, mPanel, 0, 9, 0, armG), 'x'), wrist = grp(armG); { const a = cy(6.2, 5, mPanel, 0, 9, 0, wrist); a.rotation.z = Math.PI / 2; const b = cy(6.6, 1.2, mAcc, 1.6, 9, 0, wrist); b.rotation.z = Math.PI / 2; const c = cy(4.6, 9, mSteel, 3, 9, 0, wrist); c.rotation.z = Math.PI / 2; }
// Tube：原點是焦點，-Y 是射束方向，+Z 朝操作者
const head = grp(), dial = grp(head);
{
  slab(outline([[-20, -1, 6], [-13, -2.5, 4], [13, -2.5, 4], [20, -1, 6], [20, 17, 9], [-20, 17, 9]]), 21, 3.2, mShell, 0, 0, 0, head);
  for (const k of [1, -1]) { const x = (r, h, m, d) => { const c = cy(r, h, m, k * d, 8, 0, head); c.rotation.z = Math.PI / 2; }; x(7.4, 2, mPanel, 20.2); x(6.4, 3, mTrim, 21.6); x(2.6, 1, mPanel, 23.4); }
  bx(40.2, .5, 21.2, mTrim, 0, 2.2, 0, head).scale.set(.985, 1, .985); for (let i = 0; i < 6; i++) bx(1, .4, 9, mPanel, -7.5 + i * 3, 17, 0, head);
  dial.position.set(0, 8.6, 10.6); const t = pic(256, 256, (g, w) => { const c = w / 2; g.fillStyle = '#1c2827'; g.beginPath(); g.arc(c, c, c, 0, 7); g.fill(); g.translate(c, c); g.textAlign = 'center'; for (let a = -90; a <= 90; a += 5) { g.save(); g.rotate(a * D); g.fillStyle = a % 45 ? '#9fc4ba' : '#fff'; g.fillRect(-1.5, 88, 3, a % 15 ? 14 : 24); if (a % 45 === 0) { g.font = '700 26px Arial'; g.translate(0, 70); g.rotate(-a * D); g.fillText(Math.abs(a), 0, 9); } g.restore(); } });
  mesh(new T.CircleGeometry(6.8, 40), new T.MeshStandardMaterial({ map: t, roughness: .4 }), 0, 0, .1, dial); mesh(new T.TorusGeometry(6.9, .55, 8, 40), mTrim, 0, 0, 0, dial); dial.nd = grp(dial); bx(.5, 6, .3, mAcc, 0, -2.6, .5, dial.nd); const q = cy(.9, .8, mAcc, 0, 0, .5, dial.nd); q.rotation.x = Math.PI / 2;
  const co = grp(head); head.co = co; along(slab(rect(12, 12, 2), 3, .4, mPanel, 0, -3.6, 0, co), 'y'); along(slab(rect(19, 18, 2.6), 8.4, 1, mShell, 0, -8.8, 0, co), 'y'); along(slab(rect(17.6, 16.6, 1.6), 1.3, .3, mPanel, 0, -13.4, 0, co), 'y'); const wn = mesh(new T.PlaneGeometry(11, 11), M('#ffe9a8', { emissive: '#5a4a12', roughness: .2 }), 0, -14.1, 0, co); wn.rotation.x = Math.PI / 2; head.wn = wn;
  rb(16, 6.4, .8, .3, mTrim, 0, -8.8, 9.1, co); for (const k of [1, -1]) { const a = cy(1.9, 2.4, mBlack, k * 5, -8.8, 10.4, co); a.rotation.x = Math.PI / 2; bx(.4, 1.8, .3, mShell, k * 5, -8.2, 11.7, co); } const b = cy(1.1, .8, mAcc, 0, -8.8, 9.8, co); b.rotation.x = Math.PI / 2;   // 兩個照野旋鈕與光照野鈕
  for (const k of [1, -1]) { bx(3.4, 2.6, 6, mShell, k * 17, 1, 8, head); pipe([[k * 17, 1.6, 12], [k * 17.6, 1.8, 17], [k * 18, -.6, 19], [k * 18, -10, 19], [k * 17.6, -12.6, 17], [k * 17, -12.4, 13], [k * 17, -10, 11.4], [k * 17, -1, 11.4]], 1.25, mShell, head, 60, true); for (const y of [-3.4, -7]) { const g = cy(.75, .5, mLed, k * 18, y, 20.2, head); g.rotation.x = Math.PI / 2; } }
  head.traverse(o => { o.castShadow = false; o.tube = 1; });
}
// 高壓電纜：從管球兩端垂到立柱
let hv = grp(), hvKey = '';
function hvCable(o, tb, s) {
  const k = [o, tb.d, tb.a, S.mx, S.mz, s.y].flat().map(v => v.toFixed(1)).join(); if (k === hvKey) return; hvKey = k; hv.children.forEach(m => m.geometry.dispose()); sc.remove(hv); hv = grp();
  const c = colOf(s), u = V.mul(tb.d, -1), x = V.cross(u, tb.ea), P = (a, b, e) => V.add(o, V.add(V.add(V.mul(x, a), V.mul(u, b)), V.mul(tb.ea, e))), q = [tb.a[2], 0, -tb.a[0]], top = Math.min(206, s.y + 34);
  for (const i of [1, -1]) { const a = P(i * 13, 15, -5), b = P(i * 13, 21, -11), e = [c[0] + tb.a[0] * 9 + q[0] * i * 4, top, c[2] + tb.a[2] * 9 + q[2] * i * 4], m = V.add(V.mul(V.add(b, e), .5), [0, -5, 0]); m[1] = Math.max(m[1], s.y + 17); pipe([a, b, m, e, [c[0] + tb.a[0] * 7.6 + q[0] * i * 4, Math.max(s.y + 20, top - 12), c[2] + tb.a[2] * 7.6 + q[2] * i * 4]], 1.05, mCable, hv, 36).castShadow = false; }
}
// 燈光照野
const cv = document.createElement('canvas'); cv.width = cv.height = 512; const cx = cv.getContext('2d'), ltx = new T.CanvasTexture(cv), lamp = new T.SpotLight('#ffe28a', 4.5, 420, 32 * D, 0, 0); lamp.castShadow = true; lamp.shadow.mapSize.set(1024, 1024); lamp.shadow.camera.near = 16; lamp.shadow.bias = -.002; lamp.map = ltx; sc.add(lamp, lamp.target); let fk = '';
function field(w, h, sid) { const n = [w, h, sid].map(v => v.toFixed(1)).join(); if (n === fk) return; fk = n; const f = 256 / (Math.tan(32 * D) * sid), a = w / 2 * f, b = h / 2 * f; cx.fillStyle = '#000'; cx.fillRect(0, 0, 512, 512); cx.fillStyle = '#fff'; cx.fillRect(256 - a, 256 - b, 2 * a, 2 * b); cx.fillStyle = '#300'; cx.fillRect(256 - a, 254.5, 2 * a, 3); cx.fillRect(254.5, 256 - b, 3, 2 * b); ltx.needsUpdate = true; }
const ray = new T.Line(new T.BufferGeometry().setFromPoints([new T.Vector3(), new T.Vector3()]), new T.LineBasicMaterial({ color: '#e0311a', depthTest: false })); ray.renderOrder = 9; ray.frustumCulled = false; sc.add(ray); const dot = mesh(new T.SphereGeometry(1.3, 16, 12), new T.MeshBasicMaterial({ color: '#e0311a', depthTest: false }), 0, 0, 0); dot.castShadow = false; dot.renderOrder = 9;
// 人員
const person = (cl, ap) => { const g = grp(); for (const s of [1, -1]) cy(6, 78, M('#46605c'), 0, 39, s * 8, g); const b = cy(15, 62, M(cl), 0, 108, 0, g, 18); b.scale.x = .65; for (const s of [1, -1]) cy(4.6, 58, M(cl), 0, 108, s * 20, g).rotation.x = s * -.12; ball([0, 155, 0], 10, mSkin, g); const h = ball([-1.5, 159, 0], 10.4, mHair, g); h.scale.y = .8; g.ap = cy(17, 92, M('#c2478a'), 1, 96, 0, g, 20); g.ap.scale.x = .72; g.ap.visible = false; return g; };
const op = person('#2f8f86'), nurse = person('#f1f4ee'), fam = person('#d8a349'), ring = mesh(new T.RingGeometry(197, 200, 80), new T.MeshBasicMaterial({ color: '#e0311a', transparent: true, opacity: .8, side: T.DoubleSide }), 0, .6, 0); ring.rotation.x = -Math.PI / 2; ring.castShadow = false;
// 障礙物、呼吸器、管路
const obG = {}; { let g = obG.iv = grp(); cy(1.4, 185, mGrey, 0, 95, 0, g); for (let k = 0; k < 5; k++) { const a = k * 72 * D; bx(20, 2.5, 2.5, mGrey, 10 * Math.cos(a), 5, 10 * Math.sin(a), g).rotation.y = -a; } bx(26, 1.5, 1.5, mGrey, 0, 187, 0, g); bx(9, 17, 3, M('#d8eef0'), 9, 176, 0, g); bx(12, 16, 10, mPanel, 0, 125, 6, g);
  g = obG.table = grp(); bx(72, 3, 42, mWood, 0, 88, 0, g); bx(4, 78, 6, mGrey, -30, 48, 0, g); bx(66, 5, 5, mGrey, 0, 6, 16, g); bx(66, 5, 5, mGrey, 0, 6, -16, g); bx(5, 5, 36, mGrey, -30, 7, 0, g); cy(4, 11, mGown, 14, 95, 4, g);
  g = obG.chair = grp(); bx(46, 5, 46, mGown, 0, 44, 0, g); bx(5, 46, 46, mGown, -21, 68, 0, g); for (const a of [-19, 19]) for (const b of [-19, 19]) bx(3, 42, 3, mGrey, a, 21, b, g); g = obG.trash = grp(); cy(15, 44, mAcc, 0, 22, 0, g, 12); }
const ventG = grp(); ventG.position.set(-160, 0, -130); bx(42, 60, 40, mWhite, 0, 50, 0, ventG); bx(46, 6, 46, mTyre, 0, 8, 0, ventG); bx(8, 34, 42, mPanel, 0, 108, 0, ventG); bx(1, 28, 36, M('#9fe0d0', { emissive: '#2c7a6c' }), 4.6, 108, 0, ventG);
const bottle = grp(); bx(22, 24, 10, M('#e9f1ee'), 0, 12, 0, bottle); bx(18, 9, 10.4, M('#d9826f'), 0, 6, 0, bottle); let tubes = grp(), tk = '';
const hoseM = M('#b7d9e6'), leadM = M('#3b4f7a'), drM = M('#e0a48f'), ettM = M('#eaf4f6');
function cables(s) {
  const c = C(), k = [S.n, s.hob.toFixed(1), S.lead, S.tidy, S.obs.map(o => o.m)].join(); if (k === tk) return; tk = k; tubes.children.forEach(m => m.geometry.dispose()); sc.remove(tubes); tubes = grp(); const p = poseOf(s), B = (x, y, z) => toRoom(p, [x, y, z]);
  const tb = (pts, r, m) => mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(a => new T.Vector3(...a))), 40, r, 8), m, 0, 0, 0, tubes);
  if (c.vent) { const m = B(0, 149.3, 11.4); tb([m, B(1, 151, 20), B(18, 148, 18), [-165, 108, -100], [-160, 96, -112]], 1.6, hoseM); tb([m, B(-1, 152, 21), B(20, 152, 15), [-172, 104, -104], [-166, 88, -112]], 1.6, hoseM); ball(m, 2.4, ettM, tubes); }
  const iv = obG.iv.position; tb([[iv.x + 9, 166, iv.z], [iv.x + 12, 120, iv.z - 8], B(-37, 112, 6), B(-23, 100, surf(-23, 100) + .2)], .45, hoseM);
  if (S.lead) for (const [x, y] of [[9, 134], [-9, 134], [10, 113]]) { const z = surf(x, y); ball(B(x, y, z + .5), 1.5, mWhite, tubes); tb([B(x, y, z + 1.4), B(x * .5, y - 6, surf(x * .5, y - 6) + 2.2), B(-4, 112, surf(-4, 112) + 2.2), B(-10, 98, surf(-10, 98) + 2)], .5, leadM); }
  bottle.visible = !!c.hose; if (c.hose) { const e = c.hose[c.hose.length - 1]; bottle.position.set(...(S.tidy ? [e[0], 30, 14] : [e[0], 0, e[1]])); tb(S.tidy ? [[c.hose[0][0], TH + 4, -8], [c.hose[0][0] + 8, 52, 11], [e[0], 54, 14]] : [[c.hose[0][0], TH + 6, -8], [c.hose[0][0], 40, 11], ...c.hose.map(q => [q[0], 1.4, q[1]]), [e[0], 22, e[1]]], .9, drM); }
}
const A = {}, KEYS = ['hob', 'roll', 'off', 'ix', 'iy', 'ia', 'th', 'r', 'y', 'al', 'be', 'col', 'w', 'h']; let snap = 1, last = 0, cast = 0, wheel = 0; const still = matchMedia('(prefers-reduced-motion:reduce)').matches;
const lerp3 = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k), VIEWS = { all: ['全景', '看整間病房。'], drive: ['推車', '跟在機器後面看，推車用。'], top: ['俯視', '從天花板往下看，看機器和病床的距離。'], pt: ['病人', '靠近看病人和片匣。'], side: ['側面', '看 tube 的高度和角度。'], beam: ['Tube 視角', '從 tube 看出去，用來對中心和照野。'] }, orb = { th: .5, ph: 1, r: 620, c: [0, 60, 0] }, orbT = { ...orb };
function setView(v) { view = v; Object.assign(orbT, { all: { th: .45, ph: .95, r: 640, c: [0, 50, 10] }, drive: { th: 90 * D, ph: 1, r: 380, c: [90, 60, 60] }, top: { th: 0, ph: .02, r: 640, c: [20, 0, 0] }, pt: { th: .5, ph: .8, r: 300, c: [-115, 80, -25] }, side: { th: 0, ph: 1.45, r: 430, c: [-90, 95, -20] }, beam: {} }[v]); drawTop(); }
const mv = { f: 0, t: 0 };

/* 推車：後輪只能前後，前輪 360 度跟著轉；轉彎時以後輪軸為中心 */
const rectPts = s => { const f = fwd(s.mr), q = [-f[2], 0, f[0]]; return [[-28, -27], [77, -27], [77, 27], [-28, 27]].map(p => [s.mx + f[0] * p[0] + q[0] * p[1], s.mz + f[2] * p[0] + q[2] * p[1]]); };
const box = (x, z, w, d) => [[x - w / 2, z - d / 2], [x + w / 2, z - d / 2], [x + w / 2, z + d / 2], [x - w / 2, z + d / 2]];
const sat = (a, b) => { for (const q of [a, b]) for (let i = 0; i < q.length; i++) { const e = q[(i + 1) % q.length], n = [e[1] - q[i][1], q[i][0] - e[0]], pr = s => s.map(p => p[0] * n[0] + p[1] * n[1]), A1 = pr(a), B1 = pr(b); if (Math.max(...A1) < Math.min(...B1) || Math.max(...B1) < Math.min(...A1)) return false; } return true; };
const obPos = o => o.m ? OBS[o.k].to : OBS[o.k].p;
function bump(s) {
  const r = rectPts(s); for (const p of r) if (p[0] < -198 || p[1] < -192 || p[1] > 192 || (p[0] > 244 && (p[1] < 36 || p[1] > 176))) return ['牆面', 'hitObj'];
  if (sat(r, box((BED.x0 + BED.x1) / 2, (BED.z0 + BED.z1) / 2, BED.x1 - BED.x0, BED.z1 - BED.z0))) return ['病床', 'hitBed'];
  if (C().vent && sat(r, box(-160, -130, 46, 46))) return ['呼吸器', 'hitBed'];
  for (const o of S.obs) { const q = OBS[o.k], p = obPos(o); if (sat(r, box(p[0], p[1], (q.w || q.r * 1.7), (q.d || q.r * 1.7)))) return [q.n, 'hitObj']; }
  if (S.fam && sat(r, box(...famP(), 34, 34))) return ['家屬', 'hitObj']; if (S.nurse && sat(r, box(...nurP(), 34, 34))) return ['護理師', 'hitObj'];
  const h = C().hose; if (h && !S.tidy) { const f = fwd(s.mr), q = [-f[2], 0, f[0]]; for (const w of [[0, 25], [0, -25], [62, 19], [62, -19]]) { const x = s.mx + f[0] * w[0] + q[0] * w[1], z = s.mz + f[2] * w[0] + q[2] * w[1]; for (let i = 1; i < h.length; i++) { const a = h[i - 1], b = h[i], dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz), 0, 1); if (Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t) < 8) return [C().hoseZh, 'hose']; } } }
  return null;
}
const famP = () => S.n === 1 ? [-160, 130] : [-90, 150], nurP = () => S.nurse === 2 ? [170, -110] : [-95, -122]; let bumpT = -9;
function drive(dt) {
  if (S.end) return; if (pull && pull.k === 'car') carPull(); if (!mv.f && !mv.t) return; if (clock - bumpT < .5) return;
  if (S.brake) { hush('剎車還鎖著，先鬆開剎車。'); return; } if (!S.latch) { hush('Arm 還沒收回卡榫，不能移動機器。'); if (clock - (S._a || -9) > 3) bad('armOut'); S._a = clock; return; }
  const v = mv.f * (S.slow ? 22 : 55), w = mv.t * (S.slow ? 20 : 34) * (mv.f < 0 && !mv.raw ? -1 : 1), f = fwd(S.mr), n = { ...S, mr: S.mr + w * dt, mx: S.mx + f[0] * v * dt, mz: S.mz + f[2] * v * dt }, b = bump(n);
  cast += (((Math.atan2(w * D * 62, v || .001) - cast + 9.42478) % 6.28319) - 3.14159) * Math.min(1, dt * 7); wheel += v * dt / 14;
  if (b) { if (clock - (S._h || -9) > 3 || S._w !== b[0]) bad(b[1]); S._h = clock; S._w = b[0]; bumpT = clock; say(b[1] === 'hose' ? `輪子快壓到${b[0]}了！先整理管路再過去。` : `機器碰到${b[0]}了！退開一點再調整方向。`); return; }
  S.mx = n.mx; S.mz = n.mz; S.mr = ((n.mr % 360) + 360) % 360; if (S.got && S.mx > 262) finish(); else { if (S.mx > 262) hush('影像還沒完成 QC、上傳 PACS，先不要離開。'); S.mx = Math.min(S.mx, 268); }
}
let hushT = -9; const hush = t => { if (clock - hushT > 2) { hushT = clock; say(t); } };
function frame(now = performance.now()) {
  const dt = Math.min(.05, (now - last) / 1000 || 0); last = now; clock += dt; drive(dt); const k = snap || still ? 1 : .16; snap = 0; for (const n of KEYS) A[n] = (A[n] ?? S[n]) + (S[n] - (A[n] ?? S[n])) * k; const s = { ...S, ...A }, tb = tubeOf(s), ir = irOf(s), h = S.ir ? hit(tb.o, tb.d, ir) : null, b = breath(clock);
  car.position.set(S.mx, 0, S.mz); car.rotation.y = -S.mr * D; casters.forEach(g => g.rotation.y = -cast); rears.forEach(g => g.rotation.z = -wheel); colG.rotation.y = -A.th * D; armG.position.y = A.y; const L = A.r - 14; arm1.scale.x = Math.min(L, 48); arm1.position.x = 6 + Math.min(L, 48) / 2; arm2.scale.x = L; arm2.position.x = 6 + L / 2; armC.position.x = 6 + Math.min(L, 48); armC.visible = L > 48; wrist.position.x = L + 3.5; spare.visible = !!S.kit.ir && !S.ir; screen();
  const bas = (x, y, z) => new T.Matrix4().makeBasis(new T.Vector3(...x), new T.Vector3(...y), new T.Vector3(...z)), neg = V.mul(tb.d, -1); head.position.set(...tb.o); head.quaternion.setFromRotationMatrix(bas(V.cross(neg, tb.ea), neg, tb.ea)); head.co.rotation.y = A.col * D; { const X = V.cross(neg, tb.ea); dial.nd.rotation.z = Math.atan2(-X[1], neg[1]); } head.wn.material.emissive.set(S.light ? '#ffd35a' : '#3a3210'); hvCable(tb.o, tb, s); hv.visible = view !== 'beam';
  const on = S.light; lamp.intensity = on ? 4.5 : 0; lamp.position.set(...tb.o); lamp.target.position.set(...V.add(tb.o, V.mul(tb.d, 100))); lamp.shadow.camera.up.set(...tb.up); field(A.w, A.h, h ? h.k : 110);
  irG.visible = !!S.ir; irG.matrix.copy(bas(ir.u, ir.v, ir.n)).setPosition(...ir.c); irG.matrixWorldNeedsUpdate = true; irB.scale.set(ir.w, ir.h, 1); irO.scale.set(ir.w, ir.h, 1); irO.visible = !!vis.ray;
  ray.visible = dot.visible = !!vis.ray && !!h && !S.latch && view !== 'beam'; if (h) { ray.geometry.setFromPoints([new T.Vector3(...tb.o), new T.Vector3(...h.p)]); dot.position.set(...h.p); }
  headSec.rotation.z = -A.hob * D; const p = poseOf(s), q = poseOf(s, 1); pt.matrix.copy(bas(p.x, p.y, p.z)).setPosition(...p.o); legG.matrix.copy(bas(q.x, q.y, q.z)).setPosition(...q.o); pt.matrixWorldNeedsUpdate = legG.matrixWorldNeedsUpdate = true; setSex(female(C()) ? 1 : 0); bendSkin(p, q); for (const e of SK) e.m.morphTargetInfluences[0] = b; mkG.visible = !!vis.mark; for (const m of mkG.children) if (m.isSprite) m.position.x = view === 'beam' ? -19 : -36; eyeG.visible = !C().vent; neckG.visible = !!S.item;
  for (const n in obG) { const o = S.obs.find(o => o.k === n); obG[n].visible = !!o; if (o) { const a = obPos(o); obG[n].position.set(a[0], 0, a[1]); } } ventG.visible = !!C().vent; cables(s);
  fam.visible = !!S.fam; { const a = famP(); fam.position.set(a[0], 0, a[1]); fam.rotation.y = 1.2; } nurse.visible = !!S.nurse; { const a = nurP(); nurse.position.set(a[0], 0, a[1]); nurse.rotation.y = -1.5; nurse.ap.visible = !!S.napr; }
  const ex = tab === 'exp'; op.visible = ex; ring.visible = ex; { const c = [toRoom(p, P.MARK.T7)[0], BZ], g = V.norm([225 - c[0], 0, 95 - c[1]]), r = S.dist * 100; ring.position.set(c[0], .6, c[1]); op.position.set(c[0] + g[0] * r, 0, c[1] + g[2] * r); op.rotation.y = Math.PI - Math.atan2(g[2], g[0]) * -1; op.ap.visible = !!S.apron; }
  const e = $('bre'); if (e) e.firstElementChild.style.width = Math.round(b * 100) + '%';
  if (view === 'drive' && !(pull && pull.k === 'car')) { const f = fwd(S.mr); orbT.c = [S.mx + f[0] * 35, 55, S.mz + f[2] * 35]; if (!orb.free) { let a = Math.atan2(-f[0], -f[2]) - orbT.th; a = Math.atan2(Math.sin(a), Math.cos(a)); orbT.th += a * .06; } }
  for (const n of ['th', 'ph', 'r']) orb[n] += (orbT[n] - orb[n]) * k; orb.c = lerp3(orb.c, orbT.c, k);
  const el = $('room'), W = el.clientWidth, Hh = el.clientHeight; if (R.W !== W || R.H !== Hh) { R.setSize(W, Hh, false); R.W = W; R.H = Hh; } cam.aspect = W / Hh;
  if (view === 'beam') { cam.up.set(...tb.up); cam.position.set(...tb.o); cam.lookAt(...V.add(tb.o, V.mul(tb.d, 200))); cam.fov = 35; head.visible = false; }
  else { cam.up.set(0, 1, 0); const r = orb.r * Math.max(1, 1.25 / cam.aspect); cam.position.set(orb.c[0] + r * Math.sin(orb.ph) * Math.sin(orb.th), Math.max(6, orb.c[1] + r * Math.cos(orb.ph)), orb.c[2] + r * Math.sin(orb.ph) * Math.cos(orb.th)); cam.lookAt(...orb.c); cam.fov = 38; head.visible = true; }
  doorW.visible = cam.position.x < 245; cam.updateProjectionMatrix(); R.render(sc, cam); hud(s, tb);
}
const loop = t => { frame(t); if (!window.HOLD) requestAnimationFrame(loop); };

/* 直接在畫面上拉 tube：立柱旋轉和 arm 伸縮由拖曳位置反算 */
const rc = new T.Raycaster(), ndc = new T.Vector2(); let pull = null;
function aim(e) { const r = R.domElement.getBoundingClientRect(); ndc.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2); rc.setFromCamera(ndc, cam); }
const armOK = () => { if (S.latch) { hush('Arm 還卡在停駐位置，先到「拉 tube 微調對位」按「解開 arm 卡榫」。'); return false; } return true; };
function place(n) { // 檢查 tube 是否撞到病人或點滴架
  const t = tubeOf(n), ps = poseOf(n), b = toBody(ps, t.o), iv = S.obs.find(o => o.k === 'iv'), a = iv && obPos(iv);
  if (Math.abs(b[0]) < 34 && b[1] > 60 && b[1] < 178 && b[2] < 42) { hush('Tube 太靠近病人了，會撞到。'); if (clock - (S._c || -9) > 3) bad('tubeHit'); S._c = clock; return false; }
  if (a && Math.hypot(t.o[0] - a[0], t.o[2] - a[1]) < 24) { hush('Tube 會勾到點滴架，先把點滴架移開或繞過去。'); if (clock - (S._i || -9) > 3) bad('snag'); S._i = clock; return false; }
  return true;
}
function pullTo(x, z) { const c = colOf(S), dx = x - c[0], dz = z - c[2]; let th = Math.atan2(dz, dx) / D - S.mr; th = ((th + 540) % 360 + 360) % 360 - 180; const n = { ...S, th: Math.round(th), r: Math.round(clamp(Math.hypot(dx, dz), 55, 125)) }; if (place(n)) { release('我先呼吸一下。'); S.th = n.th; S.r = n.r; draw(); } }
/* 直接拖動機器：用射線和平面求交點，機器 1:1 跟著指標；只能拖目前步驟該動的東西 */
const hitP = pl => { const q = new T.Vector3(); return rc.ray.intersectPlane(pl, q) ? [q.x, q.y, q.z] : null; }, plane = (n, p) => new T.Plane(new T.Vector3(...n), -V.dot(n, p));
const GRAB = { car: () => [['car', [car, head]]], bye: () => S.latch ? [['car', [car, head]]] : [['tube', [head]], ['lift', [colG]]], tube: () => [['tube', [head]], ['lift', [colG]]], exp: () => [['tube', [head]], ['lift', [colG]]], bed: () => S.ir ? [['ir', [irG]]] : [] };
function pick(e) { // 先看正中央，再放寬約 14 px，手指比較好抓
  const L = GRAB[tab]?.() || []; if (!L.length || view === 'beam') return null; const n = e.pointerType === 'touch' ? 14 : 5;
  for (const [x, y] of [[0, 0], [n, 0], [-n, 0], [0, n], [0, -n]]) { aim({ clientX: e.clientX + x, clientY: e.clientY + y }); let best = null; for (const [k, o] of L) { const h = rc.intersectObjects(o, true).filter(h => h.object.visible)[0]; if (h && (!best || h.distance < best.d - (best.k === 'tube' ? 30 : 0))) best = { k, d: h.distance, p: [h.point.x, h.point.y, h.point.z] }; } if (best) return best; } return null;
}
function grab(e, g) {
  if (g.k !== 'car' && g.k !== 'ir' && !armOK()) return 0; if (g.k === 'ir' && !S.nurse && !C().coop) { two('移動片匣', () => { }); draw(); return 0; }
  Object.assign(orbT, orb, { c: [...orb.c] }); aim(e); let pl, o; // 拖曳時鎖住視角
  if (g.k === 'car') { const f = fwd(S.mr), r = [g.p[0] - S.mx, 0, g.p[2] - S.mz]; pl = plane([0, 1, 0], g.p); o = { gx: V.dot(r, f), gl: V.dot(r, [-f[2], 0, f[0]]) }; if (S.brake) hush('剎車還鎖著，先鬆開剎車。'); }
  else if (g.k === 'ir') { const a = axes(S.hob); pl = plane(a.z, irOf(S).c); o = { ix: S.ix, iy: S.iy }; }
  else if (g.k === 'tube') { const t = tubeOf(S).o; pl = plane([0, 1, 0], t); o = { t }; }
  else { const n = new T.Vector3(); cam.getWorldDirection(n); if (Math.abs(n.y) > .94) { hush('從正上方看不出高低，換個視角再升降。'); return 0; } n.y = 0; n.normalize(); pl = plane([n.x, n.y, n.z], g.p); o = { y: S.y }; }
  const q = hitP(pl); if (!q) return 0; pull = { id: e.pointerId, k: g.k, pl, q, e: { clientX: e.clientX, clientY: e.clientY }, ...o }; return 1;
}
function tug(e) {
  pull.e = { clientX: e.clientX, clientY: e.clientY }; if (pull.k === 'car') return; aim(e); const q = hitP(pull.pl); if (!q) return; const d = V.sub(q, pull.q);
  if (pull.k === 'tube') pullTo(pull.t[0] + d[0], pull.t[2] + d[2]); else if (pull.k === 'lift') set('y', Math.round(pull.y + d[1]));
  else { const a = axes(S.hob), x = V.cross(a.y, a.z); set('ix', Math.round(pull.ix + V.dot(d, x))); set('iy', Math.round(pull.iy + V.dot(d, a.y))); }
}
/* 拖機身：被抓住的點追著指標走，但後輪不能橫移，所以側向的拉力只會讓機器以後輪軸為中心轉 */
function carPull() {
  aim(pull.e); const q = hitP(pull.pl); mv.f = mv.t = 0; mv.raw = 1; if (!q) return; const f = fwd(S.mr), s = [-f[2], 0, f[0]], d = [q[0] - S.mx - f[0] * pull.gx - s[0] * pull.gl, 0, q[2] - S.mz - f[2] * pull.gx - s[2] * pull.gl], a = V.dot(d, f), b = V.dot(d, s), g = Math.abs(pull.gx) < 25 ? (pull.gx < 0 ? -25 : 25) : pull.gx; if (Math.hypot(a, b) < 1.5) return;
  const w = b / g * 4, v = a * 4 + w * pull.gl; mv.f = clamp(v / (S.slow ? 22 : 55), -1, 1); mv.t = clamp(w / D / (S.slow ? 20 : 34), -1, 1);
}
const drop = () => { if (pull && pull.k === 'car') { mv.f = mv.t = 0; } mv.raw = 0; pull = null; };
{ const pts = new Map(); let pd = 0; const c = R.domElement;
  c.onpointerdown = e => { c.setPointerCapture(e.pointerId); pd = 0; if (!pts.size && !pull) { const g = pick(e); if (g) { grab(e, g); return; } } pts.set(e.pointerId, [e.clientX, e.clientY]); };
  c.onpointermove = e => { if (pull) { if (pull.id === e.pointerId) tug(e); return; }
    const p = pts.get(e.pointerId); if (!p) { if (e.pointerType === 'mouse') c.style.cursor = pick(e) ? 'move' : ''; return; } const dx = e.clientX - p[0], dy = e.clientY - p[1]; 
    if (view === 'beam') { if ((tab !== 'tube' && tab !== 'exp') || !armOK()) return; const o = tubeOf(S), h = S.ir && hit(o.o, o.d, irOf(S)), k = 2 * (h ? h.k : 110) * Math.tan(17.5 * D) / c.clientHeight, m = V.add(V.mul(V.cross(o.d, o.up), -dx * k), V.mul(o.up, dy * k)); if (Math.hypot(m[0], m[2]) < 1) return; pts.set(e.pointerId, [e.clientX, e.clientY]); pullTo(o.o[0] + m[0], o.o[2] + m[2]); return; }
    pts.set(e.pointerId, [e.clientX, e.clientY]); orb.free = 1;
    if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pd) orbT.r = clamp(orbT.r * pd / d, 120, 800); pd = d; } else { orbT.th -= dx * .007; orbT.ph = clamp(orbT.ph - dy * .006, .02, 1.56); } };
  c.onpointerup = c.onpointercancel = e => { pts.delete(e.pointerId); pd = 0; if (pull && pull.id === e.pointerId) drop(); }; c.addEventListener('wheel', e => { e.preventDefault(); orbT.r = clamp(orbT.r * (1 + e.deltaY * .001), 120, 800); }, { passive: false }); }

/* ---------- 操作台 ---------- */
let sayT; const say = t => { $('say').textContent = t; clearTimeout(sayT); sayT = setTimeout(() => $('say').textContent = '', 5000); };
/* ---------- 說話：打字輸入，依關鍵詞判讀（規則與 X 光室擺位模擬一致） ---------- */
let log = [];
const SAYS = { ord: ['沒有核對檢查單', '你知道今天要照哪個部位嗎？'], ord2: ['核對檢查單太晚，擺位前就要先核對', '你知道今天要照哪個部位嗎？'], ordN: ['沒有核對檢查單', '護理師，請問這位病人今天是要照哪個部位？'], ordN2: ['核對檢查單太晚，擺位前就要先核對', '護理師，請問這位病人今天是要照哪個部位？'], id2: ['核對身分太晚，擺位前就要先核對', '請問你叫什麼名字？生日是哪一天？'], id3: ['看手圈太晚，碰病人之前就要先核對'], id: ['沒有請病人說出姓名和生日', '請問你叫什麼名字？生日是哪一天？'], tell: ['沒有說明要做什麼檢查', '醫師開了 X 光檢查，我來幫你在床邊照一張'], preg: ['沒有詢問懷孕可能', '請問有沒有可能懷孕？'], str: ['沒有請病人把身體坐正', '身體幫我坐正，不要歪'], bre: ['沒有下呼吸指令', '吸飽氣，閉住不要動'], early: ['閉氣指令下得太早，要在按下曝光前才說', '吸飽氣，閉住不要動'], nohold: ['沒有請病人閉氣', '吸飽氣，閉住不要動'], calm: ['沒有請護理師幫忙安撫固定', '護理師，麻煩幫我扶住病人'], bell: ['離開前沒有告訴病人檢查結束', '照好了，謝謝你，有事請按呼叫鈴'] };
const phrase = k => SAYS[k][1] ? `可以說：「${SAYS[k][1]}」` : '病人無法回答時，一到床邊就先看手圈。';
function hear(raw) {
  const t = raw.replace(/[\s，,。.、；;！!？?～~]+/g, ' ').replace(/妳|您/g, '你').replace(/学/g, '學'), has = r => r.test(t), out = [], c = C(), pt = x => out.push(['病人', x]), nu = x => out.push(['護理師', x]), fa = x => out.push(['家屬', x]), me = x => out.push(['', x]), deaf = () => me(c.vent ? '病人鎮靜中，沒有反應。' : '病人喃喃自語，沒有照著做。');
  const N = has(/護理師|護士|護理人員|學姊|學姐|學長|學妹|學弟|同事/), F = has(/家屬|訪客|親友|家人|太太|阿姨|叔叔|兒子|女兒/), ALL = has(/大家|所有人|各位|閒雜|無關|其他人|不必要|旁邊的人/);
  let used = 0; const hit1 = () => { used = 1; };
  // 請人離開、退後
  const self = has(/我(先|要|會)?.{0,2}(退|離開|出去|站遠)/);
  if (!self && has(/離開|出去|迴避|回避|外面|外頭|退後|後退|往後退|退到|退開|退出|走開|站遠|遠一點|讓開|避一下|淨空|清場/)) {
    hit1(); const any = ALL || (!N && !F); let n = 0;
    if ((F || any) && S.fam) { S.fam = 0; n++; fa('好，我們到外面等。'); }
    if ((N || any) && S.nurse === 1) { S.nurse = 2; n++; if (S.calm) { S.calm = 0; nu('那我先退開，不過病人可能又會開始動。'); } else nu('好，我退到 2 公尺外。'); }
    if (!n) me(S.nurse === 2 ? '護理師已經在 2 公尺外，沒有其他人在旁邊。' : '旁邊沒有需要離開的人。');
  }
  const left = used;
  // 核對檢查單：問病人今天要照哪個部位；無法回答時問護理師或家屬（暫定做法，待科內確認）
  const obj = /移除|拿掉|拿下|取下|取出|脫掉|脫下|金屬|飾品|首飾|項鍊|口袋|鑰匙|眼鏡|假牙|手錶|戒指/, things = has(obj) || has(/(身上|部位).{0,8}(東西|物品)/), again = S.redo && c.coop && !N && !left && REDO.test(t),   // 因為吸閉氣而重照：先向病人說明要再照一次
    tq = !things && !again && (RXH.test(t) || RXO.test(t)) && !has(/我(是|來)/), asks = !left && !things && !tq && !again && has(/(知道|曉得|清楚|了解).{0,12}(照|拍|檢查|部位)|(照|拍|檢查|做).{0,6}(哪|什麼|甚麼|部位)|哪.{0,4}(部位|照|拍)|(今天|這次|這床|是).{0,10}(照|拍|檢查).{0,10}(嗎|對不對|對吧|沒錯|是不是)|(核對|確認).{0,8}(檢查單|醫囑|部位|檢查)/);
  if (tq && !left) { hit1(); if (N) { if (!S.nurse) { S.nurse = 1; S.look = 0; } nu(history(t, 'nu')); } else if (F && !(c.coop && !has(/家屬|訪客|親友|家人/))) S.fam ? fa(history(t, 'fa')) : me('家屬現在不在床邊。'); else if (c.coop) pt(history(t, 'pt')); else deaf(); }
  if (asks) { hit1(); if (N) { S.nurse = 1; S.look = 0; S.ord = 1; nu(`對，醫囑是 ${c.part}，和檢查單一樣。`); } else if (S.fam && (c.coop ? has(/家屬|家人|訪客|親友/) : F)) { S.ord = 1; fa(c.part === 'Chest' ? '對，醫師說要照胸部。' : '對，醫師說要照肚子。'); } else if (c.coop) { S.ord = 1; pt(c.part === 'Chest' ? '知道，醫師說要照胸部。' : '知道，要照肚子。'); } else deaf(); }
  if (!asks && has(/哪.{0,3}不舒服|怎麼了|為什麼.{0,4}(來|住院)/)) { hit1(); c.coop ? pt('沒有特別說明，就是要照 X 光。') : deaf(); }
  // 鉛衣
  if (has(/鉛(衣|裙|背心)|防護衣/) && !has(/我(自己|先|來|要|也)?.{0,2}穿/)) { hit1(); if (!S.nurse && !(N || /扶|固定|幫/.test(t))) me('旁邊沒有護理師可以穿。'); else if (!S.kit.apron) nu('鉛衣在哪裡？你好像沒有帶來。'); else { S.napr = 1; nu('好，鉛衣穿上了。'); } }
  // 護理師協同
  const hold = has(/安撫|固定|扶(一下|住|著|好|病人)|壓住|穩住|抓住|抓好|按住|壓著/), call = has(/幫|協助|支援|過來|一起|搬|抬/) && N || has(/(找|叫|需要|有沒有|有).{0,3}(人|誰).{0,6}(幫|協助|支援)|誰.{0,4}(幫|協助)/) || (hold && !c.coop);
  if (!left && (hold || !used) && call) { hit1(); const was = S.nurse; S.nurse = 1; S.look = 0; if (hold && c.rest) { S.calm = 1; nu('好，我扶著，他比較安靜了。'); } else nu(was === 1 ? '我在這裡，需要我做什麼？' : '來了，我站在另一側幫你，管路我看著。'); }
  if (!used && N) { hit1(); S.nurse ? nu('嗯？需要我做什麼？') : me('護理師在護理站，聽到你叫了，但不知道你要什麼。'); }
  if (again) { hit1(); S.redo = 2; if (!S.fam) S.look = 1; pt('好，這次我會照你說的做。'); }
  // 出聲提醒曝光；tube 還沒到位時，同樣的話算是說明檢查
  const xr = has(/x ?-? ?ray|x ?光|曝光|照相|拍照|攝影|拍片|(要|準備|開始|現在|來|幫你).{0,4}(照|拍)|檢查/i), ready2 = S.ir && !S.latch;
  if (asks && !has(/幫你|醫(師|生)/)) { /* 只是在核對，不算說明或曝光提醒 */ }
  else if (xr && (!ready2 || has(/檢查|醫(師|生)/)) && !N) { hit1(); S.tell = 1; c.coop ? pt('好，我知道了，麻煩你。') : deaf(); }
  else if (xr && ready2) { hit1(); S.look = 1; if (S.fam) fa('要照了嗎？那我需要出去嗎？'); else if (S.nurse === 1 && !S.napr) nu('等一下，我還在旁邊。'); else if (!again) me('沒有人回應，周圍沒有其他人靠近。'); }
  // 身分與懷孕
  const nm = has(/姓名|名字|全名|叫什麼|叫甚麼|貴姓|大名|哪位/) && !has(/我的(姓名|名字)|我叫/), bd = has(/生日|出生|幾年次/);
  // 學生自己唸出姓名或生日、只讓病人點頭，不算核對
  const who = c.who, q = t.match(/你(?:是不是|是|叫|的(?:名字|姓名)(?:是|叫)) ?([^ 你]{1,4}?) ?(先生|小姐|女士|對嗎|對吧|嗎|吧)/), said = t.includes(who) || t.includes(who.slice(1)) || !!q && q[1] === who[0];
  const other = !said && !!q && !/什|甚|誰|哪|來|要|照|病|懷|男|女|不|第|姓|名/.test(q[1]) && (q[1].length > 1 || /先生|小姐|女士/.test(q[2]));
  const num = x => { const d = '零一二三四五六七八九'; if (/^\d+$/.test(x)) return +x; const [a, b] = x.includes('十') ? x.split('十') : ['0', x]; return (x.includes('十') ? (a ? d.indexOf(a) : 1) * 10 : 0) + (b ? d.indexOf(b) : 0); };
  const md = t.match(/([\d一二三四五六七八九十]+) ?月 ?([\d一二三四五六七八九十]+)/), yr = t.match(/([\d一二三四五六七八九十]{2,4}) ?年/), tellN = said || other, tellB = bd && !!(md || yr);
  const badB = tellB && (md && (num(md[1]) !== c.dob[1] || num(md[2]) !== c.dob[2]) || yr && ![c.dob[0], c.dob[0] - 1911].includes(num(yr[1])));
  const okN = nm && !tellN, okB = bd && !tellB;
  if (nm || bd || tellN || tellB) {
    hit1();
    if (!c.coop) { if (N) nu('他沒辦法自己回答，請看手圈核對。'); else deaf(); }
    else {
      if (okN) S.idN = 1; if (okB) S.idB = 1; if (S.idN && S.idB) S.id = 1; S.nod = tellN && !S.idN || tellB && !S.idB ? 1 : 0;
      if (okN || okB) pt(okN && okB ? `我叫${who}，生日是${dobTxt(c)}。` : okN ? `我叫${who}。` : `我的生日是${dobTxt(c)}。`);
      else pt(other ? '不是，你叫錯人了。' : badB ? '不對，那不是我的生日。' : '嗯，對。');
    }
  }
  if (has(/身分證|病歷號|健保卡/) && !okN && !okB) { hit1(); c.coop ? pt('號碼我記不得，我可以說姓名和生日。') : deaf(); }
  if (has(/懷孕|有孕|月經|生理期|懷小孩/)) { hit1(); S.preg = 1; c.coop ? pt(c.f ? '沒有懷孕，月經上週剛結束。' : '我是男生。') : deaf(); }
  // 移除物品：可以先問有沒有，再請病人拿下
  const qi = has(/有沒有|有無|是否|嗎|什麼|甚麼|哪些/) && things, yes = S.ask && has(/^ ?(好|對|是|要|嗯|麻煩|請)|拿|脫|摘|取/); if (t.trim()) S.ask = 0;
  if (!N && (qi || yes || has(obj))) { hit1(); if (!c.coop) deaf(); else if (!S.item) pt(c.item ? '項鍊已經拿下來了。' : '身上沒有東西要拿。'); else if (qi) { S.ask = 1; pt('有，我戴著項鍊，要拿下來嗎？'); } else { S.item = 0; pt('好，項鍊拿下來了。'); } }
  // 姿勢
  if (!N && c.coop && ORD.indexOf(tab) < 3 && has(/往前|向前|前傾|前彎|(身體|肩膀|人).{0,5}(正|直|歪|斜)|(坐|躺|擺|轉)(正|直)|坐起|坐高|往上坐/)) { hit1(); pt('好，等一下開始擺位時再跟我說。'); } else {
  if (!N && has(/往前|向前|前傾|前彎|起來一點|離開床|(背|身體).{0,3}(抬|離)|抬.{0,3}(背|身體|起來)/)) { hit1(); if (c.coop) { touch(); S.lean = 1; pt('好，我往前傾，你放。'); } else deaf(); }
  if (!N && has(/(身體|肩膀|人).{0,5}(正|直|歪|斜)|(坐|躺|擺|轉)(正|直)|不要(歪|斜)/)) { hit1(); if (c.coop) { touch(); S.roll = 0; S.off = 0; S.said = { ...S.said, str: 1 }; pt('這樣有正嗎？'); } else deaf(); }
  if (!N && has(/坐起|坐高|往上坐|床頭/)) { hit1(); c.coop ? pt('好，麻煩你把床頭搖高。') : deaf(); }
  }
  // 呼吸
  if (has(/(可以|正常|放鬆|自然|恢復).{0,3}(呼吸|吐氣|換氣)/)) { hit1(); if (c.coop) { br = { m: 'free', t: clock }; pt('呼……好。'); } else deaf(); }
  else { const b = [...t.matchAll(/(不要|別|先不)?.{0,1}?(吸.{0,5}?氣|吸(飽|滿|到底)|深呼吸|吐.{0,5}?氣|吐(光|完|乾淨)|呼氣)/g)].filter(x => !x[1]).pop(), hd = has(/憋|閉.{0,2}氣|閉住|屏住|停住|停止呼吸|(不要|別|不)(再)?(呼吸|吸氣|吐氣|換氣)/);
    if (b || hd) { hit1(); if (!c.coop) deaf(); else if (tab !== 'exp') { if (hd) S.brs = 'early'; const m = b ? /吸/.test(b[2]) ? 'in' : 'out' : 'mid'; br = { m, t: clock }; pt('（' + (m === 'in' ? '吸了一口氣' : m === 'out' ? '把氣吐掉' : '停了一下') + '，然後恢復呼吸）'); } else { S.brs = hd ? 'ok' : 'nohold'; const m = b ? /吸/.test(b[2]) ? 'in' : 'out' : ''; if (m) br = { m, t: clock, hold: hd ? 1 : 0 }; else if (br.m !== 'free' && clock - br.t < 6) br.hold = 1; else br = { m: 'mid', t: clock, hold: 1 }; pt('（' + (m === 'in' ? '吸了一大口氣' : m === 'out' ? '把氣吐掉' : '') + (hd ? (m ? '，' : '') + '閉氣不動）' : '，然後繼續呼吸）')); } } }
  if (has(/照好|拍好|結束|完成了|呼叫鈴|辛苦|謝謝/)) { if (!used || has(/照好|拍好|結束|呼叫鈴/)) { hit1(); if (S.got) S.said = { ...S.said, bell: 1 }; c.coop ? pt('好，謝謝你。') : me('病人沒有回應，但你還是告知了。'); } }
  if (!used && has(/不要動|別動|不動|保持/)) { hit1(); c.coop ? pt('好，我不動。') : deaf(); }
  if (!used && has(/你好|哈囉|早安|午安|晚安|我是/)) { hit1(); c.coop ? pt('你好。') : deaf(); }
  if (!used) c.coop ? pt('不好意思，我聽不太懂，可以再說清楚一點嗎？') : deaf();
  return out;
}
function talk(v) { const a = hear(v); log.push([1, v]); a.forEach(([w, x]) => log.push([0, w ? `${w}：${x}` : x])); log = log.slice(-40); say(a.map(([w, x]) => w ? `${w}：「${x}」` : x).join(' ')); draw(); showLog(); }
const showLog = () => { const l = $('log'); l.scrollTop = 1e6; if (innerWidth <= 860) l.scrollIntoView({ block: 'end' }); };
function ask(h, b, btns) { $('ask').innerHTML = `<h2 id="askh">${h}</h2>${b}<div class="bt">${btns.map((x, i) => `<button data-k="${i}" class="${i ? '' : 'pri'}">${x[0]}</button>`).join('')}</div>`; $('ask').onclick = e => { const k = e.target.dataset?.k; if (k === undefined) return; $('ask').close(); btns[k][1]?.(); draw(); }; $('ask').showModal(); }
/* 需要兩人合作的動作：病人清醒可配合時可以請病人幫忙，否則一定要護理師 */
/* 第一次碰病人或開始擺位時，記下身分核對和洗手是否已完成 */
const touch = () => { if (S.touched) return; S.touched = 1; S.idLate = S.id ? 0 : 1; S.ordLate = S.ord ? 0 : 1; S.washLate = S.wash ? 0 : 1; };
function two(what, g, me) {
  const f = () => { if (what !== '移動管路') touch(); g(); };   // 清走道時順地上的管路不算擺位
  if (S.nurse) { if (S.nurse === 2) { S.nurse = 1; S.look = 0; say('護理師回到床邊協助。'); } f(); return; } if (C().coop) { f(); if (me) say(me); return; }
  bad('alone'); ask('不要獨自操作', `<p>這位病人${C().st}。一個人${what}，可能造成跌落、管路滑脫，或讓自己受傷。</p>`, [['請護理師一起協助', () => { S.nurse = 1; f(); say('護理師：「好，我扶這一側，管路我看著。」'); }], ['先不做']]);
}
const near = () => { const c = colOf(S); return c[0] < 60 && c[2] < 90; }, zd = 100;
const irNeed = f => () => S.ir ? f() : say('片匣還沒放到病人身下。'), hasIR = () => S.kit.ir;
const kit = (k, n) => [n, () => { if (!S.kit[k] && S.touched) late('req', `開始擺位後才回去拿${n}`); S.kit[k] = S.kit[k] ? 0 : 1; }, () => S.kit[k]];
const ACT = {
  c0: [CASES[0].short, () => start(0), () => S.n === 0], c1: [CASES[1].short, () => start(1), () => S.n === 1], c2: [CASES[2].short, () => start(2), () => S.n === 2],
  kir: kit('ir', 'DR 片匣 35×43'), kco: kit('cover', '片匣防護套'), kap: kit('apron', '鉛衣'), kgr: kit('grid', 'Grid 6:1'),
  brake: ['鎖住剎車', () => { S.brake = S.brake ? 0 : 1; if (S.brake && !near()) say('剎車鎖好了，但機器離床還有點遠，arm 可能拉不到。'); }, () => S.brake], slow: ['慢速（靠近病床時）', () => { S.slow = S.slow ? 0 : 1; }, () => S.slow],
  wash: ['手部衛生', () => { S.wash = 1; say('已完成手部衛生。'); }, () => S.wash], id: ['看手圈', () => { S.band = 1; if (!C().coop) S.id = 1; say(`手圈：${C().who}，生日${dobTxt(C())}`); }, () => S.band],
  tidy: ['整理地上與身上管路', () => two('移動管路', () => { S.tidy = 1; say('管路已順好，離開走道，長度也留有餘裕。'); }, '管路已順好。'), () => S.tidy],
  lead: ['把 ECG 導線移出照野', () => { if (!C().lead) return say('這位病人沒有接 ECG 監視器。'); two('移動監視導線', () => { S.lead = 0; }); }, () => C().lead && !S.lead],
  put: ['放入片匣', () => { if (!hasIR()) return noKit(' DR 片匣'); if (S.ir) return say('片匣已經在病人身下了。'); if (C().coop && !S.nurse && !S.lean) return say('病人還靠在床上，片匣塞不進去。可以說：「請你往前傾一點」'); two('抬起病人放片匣', () => { S.ir = 1; const r = a => Math.round((Math.random() * 2 - 1) * a); S.ix = r(5) || 4; S.iy = C().cy + (r(6) || -5); S.ia = r(5) || 3; S.lean = 0; if (!S.kit.cover) bad('cover'); setView('pt'); }, '病人配合往前傾，片匣放到背後了。'); }, () => S.ir],
  str: ['動手把病人身體擺正', () => { if (C().coop && !S.nurse) return say('病人清醒，可以自己動。'); two('翻動病人', () => { S.roll = 0; S.off = 0; say('病人身體已擺正，沒有旋轉。'); }); }, () => !S.roll],
  por: ['直放', irNeed(() => two('調整片匣', () => { S.land = 0; })), () => !S.land], lan: ['橫放', irNeed(() => two('調整片匣', () => { S.land = 1; })), () => S.land], gr: ['加上 grid', irNeed(() => { if (!S.kit.grid) return noKit(' grid'); two('調整片匣', () => { S.grid = S.grid ? 0 : 1; }); }), () => S.grid],
  un: ['解開 arm 卡榫', () => { if (!S.latch) return say('Arm 已經解開了。'); if (!S.brake) { late('tube', '拉 arm 時才發現沒有鎖剎車'); return goBack('剎車還沒鎖', '拉 arm 之前要先鎖剎車，否則整台機器會滑動。', 'car', '回去鎖剎車'); } S.latch = 0; if (view === 'drive') setView('all'); say('Arm 可以拉動了。'); }, () => !S.latch], light: ['光照野', () => { S.light = S.light ? 0 : 1; }, () => S.light],
  apr: ['自己穿鉛衣', () => { if (!S.kit.apron) return noKit('鉛衣'); S.apron = S.apron ? 0 : 1; }, () => S.apron],
  out: ['取出片匣', () => { if (!S.ir) return say('片匣已經取出。'); if (C().coop && !S.nurse && !S.lean) return say('病人還靠著片匣，抽不出來。可以說：「請你往前傾一點」'); two('抬起病人取片匣', () => { S.ir = 0; S.done.out = 1; }, '病人配合往前傾，片匣已取出。'); }, () => S.done.out && !S.ir],
  park: ['收回 arm 並卡住', () => { if (S.latch) return; Object.assign(S, { th: 180, r: 55, y: 135, al: 0, be: 0, col: 0, latch: 1, light: 0 }); say('Arm 已收回並卡住。'); }, () => S.latch],
  rst: ['床頭、床欄、呼叫鈴復位', () => { S.hob = C().hob; S.done.rst = 1; say('床頭角度已恢復，床欄拉起，呼叫鈴放在病人手邊。'); }, () => S.done.rst], lin: ['再次檢查管路', () => { S.done.lin = 1; if (C().lead) S.lead = 1; say('管路沒有拉扯或鬆脫，監視導線已接回。'); }, () => S.done.lin], wipe: ['擦拭片匣與機器', () => { S.done.wipe = 1; }, () => S.done.wipe], wa2: ['手部衛生', () => { S.done.wa2 = 1; }, () => S.done.wa2]
};
for (const k of Object.keys(OBS)) ACT['o' + k] = ['移開' + OBS[k].n, () => { const o = S.obs.find(o => o.k === k); if (o) { o.m = 1; if (bump(S)) { o.m = 0; say('要放的位置被機器擋住了。'); } } }, () => S.obs.find(o => o.k === k)?.m];
const SL = { hob: ['床頭角度', 0, 80, 5, '°'], ix: ['片匣左右（往病人左側為正）', -14, 14, 1, 'cm'], iy: ['片匣頭腳向（IR 中心離腳底）', 80, 145, 1, 'cm'], ia: ['片匣旋轉', -15, 15, 1, '°'], th: ['立柱旋轉', -180, 180, 1, '°'], r: ['Arm 伸縮', 55, 125, 1, 'cm'], y: ['Tube 高度', 80, 215, 1, 'cm'], al: ['Tube 旋轉（以 arm 為軸）', -90, 90, 1, '°'], be: ['Tube 前後傾', -30, 90, 1, '°'], col: ['準直儀旋轉', -90, 90, 1, '°'], w: ['照野：順著 arm 方向', 5, 45, .5, 'cm'], h: ['照野：垂直 arm 方向', 5, 45, .5, 'cm'], dist: ['自己與病人的距離', .5, 3, .25, 'm'] };
const angT = v => Math.abs(v) < .5 ? '0°' : (v > 0 ? '向頭 ' : '向足 ') + Math.abs(v).toFixed(0) + '°';
const bt = a => `<div class="bt">${a.map(k => `<button data-a="${k}" id="a-${k}">${ACT[k][0]}</button>`).join('')}</div>`, sl = a => a.map(k => `<div class="sl"><label for="s-${k}"><span>${SL[k][0]}</span><output id="o-${k}"></output></label><button data-d="${k}" data-s="-1" aria-label="減少">−</button><input type="range" id="s-${k}" min="${SL[k][1]}" max="${SL[k][2]}" step="${SL[k][3]}"><button data-d="${k}" data-s="1" aria-label="增加">＋</button></div>`).join('');
const TABS = { req: ['準備用品', '你在科內，剛收到這張檢查單。'], car: ['推機器到床邊', '你推著機器到了病房門口。'], ask: ['確認病人身分', '你走到病床邊。'], bed: ['病人擺位與放片匣', '準備讓病人就位、放片匣。'], tube: ['拉 tube 微調對位', '把 tube 拉到病人上方，對準片匣。'], exp: ['選劑量與曝光', '你準備曝光這張影像。'], bye: ['收尾離開', '影像已經看過，準備收尾離開。'] }, ORD = Object.keys(TABS);
const PREP = 20, HOLDS = 15;
/* 依序放行與計分（和 X 光室同一套）：每一步做好才能往下，沒做好輕扣分，同一項只扣一次 */
const PTS = { bad: 8, fix: 2, redo: 5, small: 1, cap: 5 };
/* 這幾步還沒做好的項目，只用來決定「完成，請按下一步」的提示要不要出現 */
function lacks(k) {
  const s = S, c = C(), d = s.done;
  const all = {
    req: [s.kit.ir, s.kit.apron, s.kit.cover, !c.grid || s.kit.grid], car: [near(), s.brake, !c.hose || s.tidy],
    ask: [s.wash, s.id, s.ord, s.tell, !c.f || s.preg], bye: [!s.ir, d.lin, d.rst, d.wipe, d.wa2, s.said.bell]
  };
  return (all[k] || []).filter(x => !x);
}
/* 來得及補做就不扣分。已經太晚、事後才補好的，用 late 記下來，每項 −1，合計最多扣 PTS.cap */
const late = (k, t) => { S.ded[t] = k; };
function dedOf() { let left = PTS.cap; return Object.entries(S.ded).map(([t, k]) => { const v = Math.min(PTS.small, left); left -= v; return [k, t, v]; }); }
/* 缺了前面步驟的東西時，直接給按鈕退回去 */
const goBack = (h, b, k, label) => ask(h, `<p>${b}</p>`, [[label, () => toStep(k)], ['留在這一步']]), noKit = n => goBack(`沒有帶${n}`, '回科內拿，再繼續目前的步驟。', 'req', '回去準備用品，拿');
function toStep(k) { release('我先呼吸一下。'); tab = k; $('body').scrollTop = 0; orb.free = 0; if (k === 'tube') { vis.mark = 1; drawTop(); } if (k === 'car') setView('drive'); else if (k === 'ask' || k === 'bed') setView('pt'); else if (k !== 'req' && view !== 'beam') setView('all'); }
/* 閉氣只有在曝光階段才有效；之後動了任何設備、條件或病人就要重說 */
function release(t) { if (!br.hold || br.m === 'free') return; S.brs = 'early'; br = { m: 'free', t: clock }; const a = `呼……${t}`; log.push([0, '病人：' + a]); say(`病人：「${a}」`); }
const holding = () => br.hold && br.m !== 'free' && clock - br.t < HOLDS;
/* 只有需要跟人說話的步驟才顯示對話框；備物和對位是操作機器，不顯示 */
const TALK = { car: '訪客或護理師', ask: '病人或護理師', bed: '病人或護理師', exp: '病人、護理師或訪客', bye: '病人或護理師' };
/* 下一步提示：擺位和對位不說「完成」，要自己看畫面判斷 */
const NEXT = { req: 1, car: 1, ask: 1, bed: 0, tube: 0, bye: 1 };
function nextHint() {
  const n = $('next'), i = ORD.indexOf(tab), ok = !!NEXT[tab] && !lacks(tab).length && (tab !== 'bye' || S.got), to = i < ORD.length - 1 && TABS[ORD[i + 1]][0], nod = tab === 'ask' && S.nod && !S.id, ex = tab === 'exp' && !S.got, late = ex && !breathRedo() && lapsed(), re = late || ex && breathRedo();
  const t = late ? '病人已經恢復呼吸了，剛才的閉氣指令已經失效，曝光前要重新說一次。' : re ? S.redo === 1 ? '上一張呼吸沒有配合好，重照前要再跟病人說一次。' : 'Prep 就緒後，重新請病人吸氣、閉住，再曝光。' : tab === 'bye' ? !S.got ? '影像還沒上傳 PACS，要先回到「選劑量與曝光」。' : ok ? '收尾完成，把機器推出房門就結束了。' : '' : !(tab in NEXT) ? '' : nod ? '要請病人自己說出姓名和生日，再和檢查單對照。' : ok ? `「${TABS[tab][0]}」完成，請按下面的「下一步：${to}」` : `準備好就按下面的「下一步：${to}」`;
  if (n.textContent !== t) n.textContent = t; n.hidden = !t; n.className = re ? 're' : ok ? 'ok' : ''; $('fire').classList.toggle('go', ok && tab !== 'bye');
}
function fireText() { nextHint(); const f = $('fire'), i = ORD.indexOf(tab), e = tab === 'exp'; $('prep').hidden = !e; f.hidden = tab === 'bye'; $('tell').hidden = !TALK[tab]; if (TALK[tab]) $('cmd').placeholder = `對${TALK[tab]}說…`; f.style.gridColumn = e ? '' : '1/-1'; if (!busy) f.textContent = e ? holding() ? `曝光（閉氣中，剩 ${Math.ceil(HOLDS - clock + br.t)} 秒）` : '曝光' : i < ORD.length - 1 ? `下一步：${TABS[ORD[i + 1]][0]}` : ''; const y = ready && clock - ready < PREP; if (!spin) { $('prep').className = y ? 'on' : ''; $('prep').textContent = y ? '就緒' : 'Prep'; } }
let busy = 0, spin = 0; setInterval(() => { if (document.querySelector('dialog[open]')) return; if (br.hold && br.m !== 'free' && clock - br.t >= HOLDS) { release('我憋不住了。'); draw(); } fireText(); }, 250);
const noId = h => h.replace(/ id="[^"]*"/g, ''), PAD = `<div class="pad"><button data-m="1,-1">左前</button><button data-m="1,0">前進</button><button data-m="1,1">右前</button><button data-m="0,-1">左轉</button><button data-m="0,0">停</button><button data-m="0,1">右轉</button><button data-m="-1,-1">左後</button><button data-m="-1,0">後退</button><button data-m="-1,1">右後</button></div>`;
$('body').innerHTML = `<div id="here"><p id="where"></p><button id="prev"></button></div><section id="t-req"><h2>選擇情境</h2>${bt(['c0', 'c1', 'c2'])}<h2>出發前帶齊用品</h2>${bt(['kir', 'kco', 'kap', 'kgr'])}<p class="note">漏掉的項目不會提醒。想起來就退回去補做，來得及就不扣分。</p></section>
<section id="t-car"><h2>推動機器</h2><p class="note">在畫面上按住機器，往想去的方向拖。需要慢慢微調時，用下面的按鍵，按住就會動。</p>${PAD}<p class="note">也可以用方向鍵或 W A S D。後輪只能前後滾動，前輪會跟著轉，所以機器不能橫移，轉彎時車頭甩動比較大。床頭抬高時 tube 會往腳側移，機器要停在比胸部更靠腳側的位置。</p><h2>煞車與速度</h2>${bt(['brake', 'slow'])}${'<div style="height:6px"></div>' + noId(bt(['park']))}<h2>清出走道</h2>${bt(['oiv', 'otable', 'ochair', 'otrash'])}${noId(bt(['tidy']))}</section>
<section id="t-ask"><div data-log><div id="log" role="log" aria-label="對話紀錄"></div></div><h2>床邊動作</h2>${bt(['wash', 'id'])}</section>
<section id="t-bed"><div data-log></div><h2>管路與導線</h2>${bt(['tidy', 'lead'])}<h2>病人姿勢</h2>${sl(['hob'])}${bt(['str'])}<h2>片匣</h2>${bt(['put', 'por', 'lan', 'gr'])}<p class="note">放好後，可以直接拖動橘色框移動片匣，滑桿用來微調。</p>${sl(['iy', 'ix', 'ia'])}</section>
<section id="t-tube"><h2>Arm 與光照野</h2>${bt(['un', 'light'])}<p class="note">按住 tube 拖動，可以前後左右移動；按住立柱或 arm 上下拖，可以升降。立柱轉動時，tube 的方向也會跟著變。滑桿用來微調。</p><div class="bt"><button data-g="car">拉不到病人上方，重新停車</button></div><h2>位置</h2>${sl(['th', 'r', 'y'])}<h2>角度</h2><p class="note">調整時，畫面會標出 0°（虛線）和目前的方向（橘線）。</p>${sl(['al', 'be', 'col'])}<h2>光照野大小（在片匣平面）</h2>${sl(['w', 'h'])}<p class="note">影像只會出現在橘色片匣框和光照野重疊的地方。</p></section>
<section id="t-exp"><div data-log></div><h2>選擇劑量</h2><div class="pre">${Object.entries(PRE).map(([k, v]) => `<button data-pre="${k}">${v[0]}</button>`).join('')}</div><p class="note" id="prenote"></p><h2>自己的防護</h2>${bt(['apr'])}<div style="height:12px"></div>${sl(['dist'])}<p class="note">地上紅圈是離病人 2 公尺。</p><h2>呼吸（右邊是吸飽）</h2><div id="bre"><i></i></div><p class="note">Prep 就緒後維持 20 秒。</p></section>
<section id="t-bye"><div data-log></div><h2>床邊收尾</h2>${bt(['out', 'lin', 'rst', 'wipe', 'wa2'])}<h2>把機器推出去</h2>${bt(['park'])}${noId(bt(['brake']))}<div style="height:10px"></div>${PAD}<p class="note">從右側的門離開後，會看到整趟評核。</p></section>`;
$('tabs').innerHTML = ORD.map((k, i) => `<button data-t="${k}"><i>${i + 1}</i><span>${TABS[k][0]}</span></button>`).join('');
function drawTop() { $('views').innerHTML = Object.entries(VIEWS).map(([k, v]) => `<button data-v="${k}" aria-pressed="${view === k}">${v[0]}</button>`).join('') + `<button data-tour="1" id="tourbt">操作教學</button><p id="vcap">${VIEWS[view][0]}：${VIEWS[view][1]}</p>`; $('show').innerHTML = [['ray', '中心線與片匣'], ['mark', '體表定位點']].map(([k, v]) => `<button data-w="${k}" aria-pressed="${!!vis[k]}">${v}</button>`).join(''); }
function draw() {
  const c = C(); $('sheet').innerHTML = `<b>${c.name}</b><p>${c.bed}</p><p class="pid"><b>${c.who}</b>${c.sex}，${ageOf(c)} 歲，生日${dobTxt(c)}</p>${S.band ? `<p class="pid band">手圈 <b>${c.who}</b>生日${dobTxt(c)}</p>` : ''}<dl><dt>狀況</dt><dd>${c.st}</dd></dl>`;
  document.querySelectorAll('[data-t]').forEach((b, i) => { const n = ORD.indexOf(tab); b.className = i < n ? 'past' : ''; i === n ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current'); }); $('where').textContent = TABS[tab][1]; { const p = TABS[ORD[ORD.indexOf(tab) - 1]]; $('prev').hidden = !p; $('prev').textContent = '回上一步'; $('prev').title = p ? `回「${p[0]}」` : ''; } { const h = document.querySelector(`#t-${tab} [data-log]`); if (h && !h.contains($('log'))) h.append($('log')); } for (const k in TABS) $('t-' + k).hidden = k !== tab; for (const k in OBS) $('a-o' + k).hidden = !S.obs.some(o => o.k === k);
  document.querySelectorAll('[data-a]').forEach(b => { const f = ACT[b.dataset.a][2]; if (f) b.setAttribute('aria-pressed', !!f()); });
  for (const k in SL) { $('s-' + k).value = S[k]; $('o-' + k).textContent = `${S[k]} ${SL[k][4]}`; }
  const t = tubeOf(S), ir = irOf(S), h = S.ir ? hit(t.o, t.d, ir) : null, g = angle(t.d, V.cross(axes(S.hob).y, ir.n), axes(S.hob).y, ir.n); $('rs').textContent = h && !S.latch ? h.k.toFixed(0) + ' cm' : '—'; $('ra').textContent = h && !S.latch ? angT(g.ceph) : '—'; $('rl').textContent = h && !S.latch ? Math.abs(g.lat).toFixed(0) + '°' : '—'; $('rf').textContent = `${S.w} × ${S.h}`;
  document.querySelectorAll('[data-pre]').forEach(b => b.setAttribute('aria-pressed', S.pre === b.dataset.pre)); $('prenote').textContent = S.pre ? `${PRE[S.pre][0]}：${S.kvp} kVp、${MAS[S.mi]} mAs` : '依照射部位選一個，再按 Prep。';
  fireText(); const l = $('log'); l.innerHTML = log.length ? '' : '<p class="note">在下面的欄位打字，可以對病人、護理師或訪客說話。漏掉的會在最後評分時列出。</p>'; log.forEach(([me, x]) => l.append(Object.assign(document.createElement('p'), { className: me ? 'me' : 'he', textContent: x }))); l.scrollTop = 1e6; window.claude?.hot?.snapshot?.(() => tour ? tour.keep ? { ...tour.keep, d: '' } : {} : ({ S, tab, vis, log, d: $('cmd').value }));
}
function set(k, v) {
  v = clamp(v, SL[k][1], SL[k][2]); if (v === S[k]) return draw(); release('我先呼吸一下。'); const n = { ...S, [k]: v };
  if (['th', 'r', 'y', 'al', 'be', 'col'].includes(k)) { if (!armOK() || !place(n)) return draw(); S[k] = v; if (k === 'al' || k === 'be' || k === 'col') { angK = k; angAt = Date.now(); } }
  else if (['ix', 'iy', 'ia'].includes(k)) { if (!S.ir) { say('片匣還沒放到病人身下。'); return draw(); } if (!S.nurse && !C().coop) { two('移動片匣', () => { S[k] = v; }); return draw(); } if (S.nurse === 2) { S.nurse = 1; S.look = 0; } S[k] = v; }
  else if (k === 'hob') { if (!S.latch && !place(n)) return draw(); if (!S.nurse && !C().coop) { two('調整床頭', () => { S.hob = v; }); return draw(); } touch(); S.hob = v; }
  else { S[k] = v; if (k === 'w' || k === 'h') S.fset = 1; } draw();
}
document.addEventListener('click', e => { const b = e.target.closest('button'); if (!b || b.dataset.k !== undefined) return; const d = b.dataset;
  if (d.tour) return startTour(); if (tour && (d.t || d.g || b.id === 'prev' || b.id === 'fire' || b.id === 'prep')) return;
  if (d.t) toStep(d.t); else if (d.g) toStep(d.g); else if (b.id === 'prev') toStep(ORD[ORD.indexOf(tab) - 1]); else if (d.a) { release('我先呼吸一下。'); ACT[d.a][1](); } else if (d.v) { orb.free = 0; setView(d.v); } else if (d.w) { vis[d.w] = !vis[d.w]; drawTop(); } else if (d.pre) { release('我先呼吸一下。'); usePre(d.pre); } else if (d.d) set(d.d, S[d.d] + d.s * SL[d.d][3]); else if (b.id === 'prep') return prep(); else if (b.id === 'fire') { if (tab === 'exp') return fire(); toStep(ORD[ORD.indexOf(tab) + 1]); } else return; draw(); });
$('body').addEventListener('input', e => { const k = e.target.id.slice(2); if (SL[k]) set(k, +e.target.value); });
{ const stop = () => { if (pull && pull.k === 'car') return; mv.f = mv.t = 0; mv.raw = 0; document.querySelectorAll('.pad .on').forEach(b => b.classList.remove('on')); }; document.querySelectorAll('[data-m]').forEach(b => { b.addEventListener('pointerdown', e => { e.preventDefault(); stop(); [mv.f, mv.t] = b.dataset.m.split(',').map(Number); if (tab === 'bye' && view !== 'drive' && view !== 'top') setView('drive'); b.classList.add('on'); }); b.addEventListener('contextmenu', e => e.preventDefault()); }); for (const n of ['pointerup', 'pointercancel', 'blur']) addEventListener(n, stop);
  const K = { ArrowUp: ['f', 1], w: ['f', 1], ArrowDown: ['f', -1], s: ['f', -1], ArrowLeft: ['t', -1], a: ['t', -1], ArrowRight: ['t', 1], d: ['t', 1] }; addEventListener('keydown', e => { const k = K[e.key]; if (!k || (tab !== 'car' && tab !== 'bye') || e.target.id === 'cmd' || document.querySelector('dialog[open]')) return; e.preventDefault(); mv[k[0]] = k[1]; }); addEventListener('keyup', e => { const k = K[e.key]; if (k) mv[k[0]] = 0; }); }
$('tell').onsubmit = e => { e.preventDefault(); const v = $('cmd').value.trim(); if (!v) return; $('cmd').value = ''; talk(v); };
function start(n) { vis.mark = 0; S = fresh(n); log = []; tab = 'req'; br = { m: 'free', t: 0 }; ready = 0; snap = 1; setView('all'); draw(); }

/* ---------- 曝光 ---------- */
function unsafe(quiet) { const l = []; if (S.fam) l.push('家屬還在病床旁。'); if (S.nurse === 1 && !S.napr) l.push('護理師在床邊而且沒有穿鉛衣。'); if (S.dist < 2) l.push(`你離病人只有 ${S.dist} 公尺，至少要退到 2 公尺。`); if (!S.apron) l.push('你還沒穿鉛衣。'); if (!quiet && !S.look) l.push('還沒有出聲提醒周圍的人要曝光了。'); return l; }
const breathRedo = () => S.redo && C().coop, lapsed = () => C().coop && S.brs === 'early' && !holding();   // lapsed：說過閉氣，但病人已經恢復呼吸
function usePre(k) { S.pre = k; S.kvp = PRE[k][1]; S.mi = MAS.indexOf(PRE[k][2]); }
function prep() { if (spin) return; if (S.got) return say('影像已經上傳 PACS，不需要再曝光。'); if (!S.ir) return goBack('片匣還沒放好', '片匣還沒放到病人身下，沒辦法曝光。', 'bed', '回去放片匣'); if (S.latch) return goBack('Tube 還沒拉到病人上方', 'Arm 還卡在停駐位置。', 'tube', '回去拉 tube'); if (!S.fset) { return ask('照野還沒調整', '<p>曝光前，請先將照野範圍調整至適當大小。</p>', [['去調整照野', () => { toStep('tube'); draw(); $('s-w').scrollIntoView({ block: 'center' }); }]]); } if (!S.pre) return ask('還沒選擇劑量', '<p>依照射部位選一個劑量預設鍵，再按 Prep。</p>', [['去選劑量', () => $('prenote').scrollIntoView({ block: 'center' })]]); if (S.redo === 1) return ask('先再跟病人說一次', `<p>上一張因為呼吸沒有配合好要重照。先告訴病人要再照一次。</p><p>可以說：「${REDOT}」</p>`, [['我去跟病人說', () => $('cmd').focus()]]); const l = unsafe(); if (l.length) { bad('unsafe'); return ask('先不要曝光', `<p>周遭環境還沒確認好：</p><ul>${l.map(x => `<li>${x}</li>`).join('')}</ul>`, [['我去處理']]); } spin = 1; $('prep').textContent = '轉子加速…'; setTimeout(() => { spin = 0; ready = clock; draw(); say('Prep 就緒。看準呼吸再曝光。'); }, 1200); }
/* 管路、電極等加在共用假體上（身體座標） */
function extras(c, lead, m) {   // m：右位心時投影會左右相反，體外的導線先反過來抵銷
  const o = [], cy = (a, b, r, mu) => { const d = V.sub(b, a), h = V.len(d) / 2; if (!h) return; const y = V.mul(d, .5 / h), rf = Math.abs(y[1]) > .9 ? [1, 0, 0] : [0, 1, 0], u = V.norm(V.sub(rf, V.mul(y, V.dot(rf, y)))), w = V.cross(u, y); o.push({ t: 'c', c: V.mul(V.add(a, b), .5), ax: [V.mul(u, r), V.mul(y, h), V.mul(w, r)], mu }); }, el = (p, r, mu, x) => o.push({ t: 'e', c: p, ax: [[r[0], 0, 0], [0, r[1], 0], [0, 0, r[2]]], mu, ...x });
  const wire = (pts, r, mu) => { const q = new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p))).getPoints(26); for (let i = 1; i < q.length; i++) cy(q[i - 1].toArray(), q[i].toArray(), r, mu); }, L = c.inLines;
  if (L.ett) wire([[-.2, 154, 1.7], [-.2, 144, 1.3], [-.3, 136, .4]], .1, 4.5); if (L.cvc) wire([[-4.6, 152, 2.4], [-3.7, 144, 2], [-2.7, 138, 1.3], [-2.3, 130.5, .8]], .11, 4); if (L.ng) wire([[.8, 154, 0], [.8, 138, -2], [.8, 124, -2], [1.8, 116, -.6], [4.4, 112, 2.4], [7.6, 109.4, 3.6]], .1, 4);
  // 右下肺斑片狀浸潤
  if (L.patch) for (let i = 0; i < 46; i++) { const q = n => { const v = Math.sin(i * 12.9898 + n * 78.233) * 43758.5453; return v - Math.floor(v); }, a = q(1) * 6.283, d = Math.sqrt(q(2)) * 2.9, r = .5 + q(3) * 1.1; el([-7.4 + Math.cos(a) * d, 117 + Math.sin(a) * d * .8, -1.4 + (q(4) - .5) * 4], [r * 1.2, r, r], .035); }
  if (c.f) for (const s of [1, -1]) el([s * 8.4, 117.5, 12.5], [6, 5.6, 5.5], .19, { soft: 1 });
  if (lead) for (const [x, y] of [[9, 134], [-9, 134], [10, 113]]) { el([m * x, y, 11.6], [.75, .75, .12], 6); wire([[m * x, y, 11.8], [m * x * .5, y - 6, 12.6], [m * -4, 112, 12.8], [m * -10, 98, 12.6]], .12, 3.4); } return o;
}
function fire() {
  if (!(ready && clock - ready < PREP)) return say('先按 Prep，等轉子就緒。'); if (breathRedo() && !holding()) return ask('還沒請病人閉氣', `<p>重照時，之前的閉氣指令已經失效，要重新說一次。</p><p>${phrase('bre')}</p>`, [['我去跟病人說', () => $('cmd').focus()]]); if (lapsed()) return ask('病人已經恢復呼吸了', `<p>剛才的閉氣指令已經失效，曝光前要重新說一次。</p><p>${phrase('bre')}</p>`, [['我去跟病人說', () => $('cmd').focus()]]); ready = 0; S.heldOK = holding() ? 1 : 0; busy = 1; $('fire').textContent = '曝光中…'; const b0 = breath(clock), b1 = breath(clock + .05), rate = Math.abs(b1 - b0) / .05; S.shots++; S.redo = S.redoSaid = 0; $('fire').disabled = true; say('曝光。影像讀出中…'); draw(); setTimeout(() => { try { expose(b0, rate); } finally { $('fire').disabled = false; busy = 0; } }, window.HOLD ? 0 : 350);
}
const inFieldOf = (s, tb, h) => p => { const r = V.sub(p, tb.o), z = V.dot(r, tb.d); if (z <= 0 || !h) return -9; return Math.min(s.w / 2 / h.k - Math.abs(V.dot(r, tb.side) / z), s.h / 2 / h.k - Math.abs(V.dot(r, tb.up) / z)) * h.k; };
function expose(b, rate) {
  const s = S, c = C(), ir = irOf(s), tb = tubeOf(s), h = hit(tb.o, tb.d, ir), ps = poseOf(s), mas = MAS[s.mi], sec = mas / 250, blur = rate * 1.6 * sec + (c.rest && !s.calm ? 3 * sec + .05 : 0);
  const inF = inFieldOf(s, tb, h);
  const px = .085, nx = Math.round(ir.w / px), ny = Math.round(ir.h / px), p0 = V.add(V.add(ir.c, V.mul(ir.u, -ir.w / 2)), V.mul(ir.v, ir.h / 2)), mask = new Float32Array(nx * ny), tr = new Float32Array(nx * ny); let lit = 0, cut = 0;
  for (let j = 0, k = 0; j < ny; j++) for (let i = 0; i < nx; i++, k++) { const q = V.add(V.add(p0, V.mul(ir.u, i * px)), V.mul(ir.v, -j * px)), m = clamp(inF(q) / .25 + .5, 0, 1); mask[k] = m; lit += m; if (s.grid) { const r = V.sub(q, tb.o), t = V.dot(r, ir.u) / -V.dot(r, ir.n); tr[k] = Math.max(.04, 1 - 6 * Math.abs(t - (i * px - ir.w / 2) / 110)); } else tr[k] = 1; cut += tr[k] * m; }
  // 影像由儀器自動翻轉好；自動標示約四成把 R 印到另一側。右位心時標示一定正確，免得兩種狀況混在一起
  const lr = s.trap === 'dextro' ? 'ok' : window.PT.lr || (Math.random() < .6 ? 'ok' : 'side');
  let cvs = null, rel = 0, DI = 0; const seen = lit > 200;
  if (seen) {
    const g = { src: toBody(ps, tb.o), p0: toBody(ps, p0), du: dirBody(ps, V.mul(ir.u, px)), dv: dirBody(ps, V.mul(ir.v, -px)), nx, ny }; if (s.trap === 'dextro') for (const k of ['src', 'p0', 'du', 'dv']) g[k] = [-g[k][0], g[k][1], g[k][2]];   // 右位心：內臟左右相反
    let I = P.project(P.build({ breath: b, chin: 0, arms: 'side', legs: 'flat', necklace: !!s.item, imp: s.trap }).concat(extras(c, s.lead, s.trap === 'dextro' ? -1 : 1)), g);
    // 散射與 grid cut-off：先轉成穿透量，再轉回衰減
    const area = lit * px * px, k0 = (c.part === 'Abdomen' ? 2.2 : .55) * (1 - Math.exp(-area / 700)) * (s.grid ? .2 : 1); for (let k = 0; k < I.length; k++) I[k] = Math.exp(-I[k]) * tr[k] * mask[k];
    const bx2 = (a, r) => { r = Math.max(1, Math.round(r)); const o = new Float32Array(a.length), t = new Float32Array(a.length); for (let j = 0; j < ny; j++) { let q = 0; for (let i = -r; i < nx; i++) { if (i + r < nx) q += a[j * nx + i + r]; if (i - r - 1 >= 0) q -= a[j * nx + i - r - 1]; if (i >= 0) t[j * nx + i] = q / (2 * r + 1); } } for (let i = 0; i < nx; i++) { let q = 0; for (let j = -r; j < ny; j++) { if (j + r < ny) q += t[(j + r) * nx + i]; if (j - r - 1 >= 0) q -= t[(j - r - 1) * nx + i]; if (j >= 0) o[j * nx + i] = q / (2 * r + 1); } } return o; };
    if (blur > .06) I = bx2(I, blur / px); const sc2 = bx2(bx2(I, 2.5 / px), 2.5 / px), att = I.map((v, k) => mask[k] > .02 ? -Math.log(Math.max(1e-5, (v + sc2[k] * k0) / (1 + k0) / Math.max(.02, mask[k]))) : 9);
    rel = h ? P.exposure({ kvp: s.kvp, mas, sid: h.k }, c.ref).rel * (cut / lit) * (c.grid ? (s.grid ? 1.06 : 2.3) : (s.grid ? .45 : 1)) : 1; DI = 10 * Math.log10(rel);
    const im8 = P.develop(att, nx, ny, mask, px, rel); cvs = document.createElement('canvas'); cvs.width = nx; cvs.height = ny;
    cvs.raw = im8; cvs.wl = [128, 256]; cvs.rt = lr === 'side'; paint(cvs);
  }
  const tru = grade(s, c, ir, tb, h, inF, ps, seen, b, blur, DI); qc(tru, cvs, DI, mas, lr);
}
// rt：R 標在影像右側，也就是標錯
function paint(c) {
  const x = c.getContext('2d'), n = c.width, im = x.createImageData(n, c.height), [l, w] = c.wl, r = c.raw;
  for (let k = 0; k < r.length; k++) { const v = clamp((r[k] - l) / w * 255 + 128, 0, 255); im.data[k * 4] = im.data[k * 4 + 1] = im.data[k * 4 + 2] = v; im.data[k * 4 + 3] = 255; }
  x.putImageData(im, 0, 0); const m = n > 450 ? 40 : 14; x.fillStyle = '#fff'; x.font = '700 34px Arial'; x.textAlign = c.rt ? 'right' : 'left'; x.fillText('R', c.rt ? n - m : m, 58);
}

/* 影像評估：g 2 合格、1 可接受但要改善、0 不合格需重照 */
function grade(s, c, ir, tb, h, inF, ps, seen, b, blur, DI) {
  const G = {}, on = p => { const q = hit(tb.o, V.norm(V.sub(p, tb.o)), ir); if (!q) return 'ir'; const d = V.sub(q.p, ir.c); return Math.abs(V.dot(d, ir.u)) > ir.w / 2 || Math.abs(V.dot(d, ir.v)) > ir.h / 2 ? 'ir' : inF(q.p) > 0 ? '' : 'col'; };
  const NM = { apexL: '左 lung apex', apexR: '右 lung apex', cpL: '左 costophrenic angle', cpR: '右 costophrenic angle', kidL: '左 kidney', kidR: '右 kidney', symph: 'symphysis pubis' };
  const miss = seen ? c.need.filter(k => on(toRoom(ps, P.MARK[k]))) : c.need, why = seen ? miss.map(k => on(toRoom(ps, P.MARK[k]))) : []; G.cov = miss.length ? [0, `缺 ${miss.map(k => NM[k]).join('、')}`, !seen ? '射束沒有照到片匣。' : [why.includes('ir') && '超出片匣邊界，照野開再大也拍不到。請移動片匣、改直放或橫放，或把 tube 對回片匣中央。', why.includes('col') && '被照野切掉，請把照野開大或重新對中心。'].filter(Boolean).join('')] : [2, `已包含${c.needZh}`, ''];
  const across = Math.abs(V.dot(tb.side, ps.x)) >= Math.abs(V.dot(tb.up, ps.x)), fw = across ? s.w : s.h, fl = across ? s.h : s.w;   // 換成病人的左右寬與上下長
  if (!miss.length && (fw > c.fmax[0] || fl > c.fmax[1])) G.cov = [1, `範圍足夠，但照野 ${fw} × ${fl} cm 開得比需要的大`, c.fTxt + '縮小可減少病人劑量和散射。'];
  const a = angle(tb.d, ps.x, ps.y, ps.z), la = Math.abs(a.lat), [c0, c1] = c.ceph, off = a.ceph < c0 ? c0 - a.ceph : a.ceph > c1 ? a.ceph - c1 : 0;
  G.rot = la <= 3 ? [2, '沒有明顯旋轉', ''] : [la <= 7 ? 1 : 0, `射束與身體正中面差 ${la.toFixed(0)}°`, s.roll ? '病人身體沒有擺正。' : 'Tube 左右向沒有對準。'];
  const cw = c.part === 'Chest' ? (a.ceph > c1 ? '太向頭會變成 lordotic：clavicle 投影到肺尖上方。' : '太向足會讓 clavicle 往下蓋住肺野。') : '角度會讓骨盆變形，也容易切到邊緣。'; G.ang = off < .5 ? [2, `CR 對病人 ${angT(a.ceph)}`, ''] : [off <= 5 ? 1 : 0, `CR 對病人 ${angT(a.ceph)}，應${c.cephZh}`, cw + ' 床頭抬高幾度，tube 就要跟著轉幾度。'];
  const mv2 = blur > .12; G.bre = c.part === 'Chest' ? (b > .7 ? [2, '吸氣足夠', ''] : [b > .45 ? 1 : 0, '吸氣不足', c.vent ? '看呼吸器或胸部起伏，在吸氣末曝光。' : '請病人深吸氣閉住後再曝光。']) : b < .35 ? [2, '在吐氣時曝光', ''] : [1, '不是在吐氣末曝光', '吐氣時橫膈上升，腹部較薄。']; if (mv2) G.bre = [0, '影像有移動模糊', c.rest ? '請護理師安撫固定，並縮短曝光時間。' : '在閉氣或呼吸停頓時曝光。'];
  const n = Math.abs(DI), ds = `DI ${DI > 0 ? '+' : ''}${DI.toFixed(1)}`; G.exp = !seen ? [0, '沒有影像', ''] : n <= 1 ? [2, ds + '，曝光適當', ''] : DI < -3 ? [0, ds + '，曝光不足，雜訊明顯', '先確認選對劑量預設鍵，再檢查 SID 與 grid。'] : DI < 0 ? [1, ds + '，略為不足', '檢查 SID 是不是拉得太遠。'] : DI <= 6 ? [1, ds + '，曝光過度', '影像沒有過飽和就不必重照，但病人多受了劑量。檢查劑量預設鍵和 SID。'] : [0, ds + '，過度曝光且影像飽和', '先確認選對劑量預設鍵，再檢查 SID。'];
  if (c.grid && !s.grid) G.exp = [Math.min(1, G.exp[0]), G.exp[1] + '，散射偏多', 'Abdomen 較厚，建議加 grid。'];
  G.art = s.item ? [0, '項鍊沒有取下', '金屬會在影像上留下白色假影。可以說：「請把項鍊和金屬飾品拿下來」'] : s.lead ? [1, 'ECG 導線橫過肺野', '可能蓋住管路或病灶，曝光前先移開。'] : [2, '沒有多餘異物', ''];
  const sd = h ? h.k : 0; s._sid = sd; if (sd && (sd < c.sid[0] || sd > c.sid[1])) { G.cov = [Math.min(G.cov[0], 1), G.cov[1] + `；SID ${sd.toFixed(0)} cm`, G.cov[2] || `建議 ${c.sid[0]} 到 ${c.sid[1]} cm，太近會放大變形。`]; }
  const hb = c.wantHob || (c.part === 'Abdomen' ? [0, 5] : null); if (hb && (s.hob < hb[0] || s.hob > hb[1])) G.cov = [Math.min(G.cov[0], 1), G.cov[1] + `；床頭 ${s.hob}°`, G.cov[2] || (c.wantHob ? '這張是 semi-erect，病人可配合，床頭應再抬高。' : 'KUB 要讓病人平躺。')];
  return G;
}
const SRC = '<p class="note">影像由數位人體模型計算，只供練習，不能用於診斷。模型：BodyParts3D, © The Database Center for Life Science, <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>，經 Human Atlas 整理，本教材已修改。</p>';
const QC = { cov: ['Coverage', '該照的範圍都在嗎'], rot: ['Rotation', '左右是否對稱'], ang: ['Angulation', 'clavicle 或骨盆有沒有變形'], bre: ['Respiration／motion', '呼吸時機、有沒有模糊'], exp: ['Exposure', 'DI 與雜訊'], art: ['Artifact', '有沒有異物'] };
function missed() { const c = C(), m = []; if (c.coop && !S.id) m.push('id'); else if (S.idLate) m.push(c.coop ? 'id2' : 'id3'); if (!S.ord) m.push(c.coop ? 'ord' : 'ordN'); else if (S.ordLate) m.push(c.coop ? 'ord2' : 'ordN2'); if (!S.tell) m.push('tell'); if (c.f && !S.preg) m.push('preg'); if (c.coop && S.roll) m.push('str'); if (c.coop && !S.heldOK) m.push(S.brs === 'early' ? 'early' : S.brs ? 'nohold' : 'bre'); if (c.rest && !S.calm) m.push('calm'); return m; }
/* Side marker：不在 QC 逐項判讀，也不列入重照理由，只看上傳當下 R 在不在正確的一側 */
function sideItem(lr, c) {
  const was = lr === 'ok', same = !c.rt, dx = S.trap === 'dextro';
  const t = same ? was ? 'Side marker 正確' : 'Side marker 標錯，上傳前已修正' : 'Side marker 標錯邊就上傳了', fact = was ? same ? '' : '儀器原本標對了，上傳前卻被移到另一側。' : same ? '儀器把 R 印到病人左側。' : '儀器把 R 印到病人左側，上傳前沒有改過來。';
  return [same ? 2 : 0, t, fact + (dx ? TRAP.dextro.why : C().clue) + (C().part === 'Chest' && !dx ? '少數病人內臟左右相反，和標示不符時要先核對，不要直接改標示。' : '') + (same ? '' : '標錯邊，醫師可能看錯側。')];
}
/* 呼吸沒配合好而重照（只限能配合的病人）：S.redo 1 還沒說明，2 已說明。之前的閉氣指令不能沿用 */
const REDO = /再.{0,3}(照|拍|來|一次|一張)|重(照|拍|來|新)|多(照|拍)|剛(剛|才)|上一張|模糊|(有|會)動到/, REDOT = '剛剛呼吸有動到，影像不清楚，要再照一張';
/* 問病史與植入物：病人、家屬、護理師都可以問，問到知道的人就算確認。wide 是看到影像後，問法可以比較籠統 */
const RXH = /心臟|右位|左右相反|內臟|器官/, RXO = /開(過)?刀|手術|植入|裝(過|了|有|什|東)|節律|支架|人工|骨釘|鋼釘|鋼板|螺絲|體內|身體裡/, RXW = /金屬|關節|知道|特別|異常|以前|之前|病史|醫(生|師)|疾病|不一樣/;
const history = (t, w, wide) => { const a = answer(t, w, wide); return w !== 'pt' && C().f ? a.replace(/他/g, '她') : a; };
function answer(t, w, wide) {
  const T = TRAP[S.trap], heart = RXH.test(t), op = RXO.test(t) || wide && /金屬|關節/.test(t), gen = wide && RXW.test(t); if (!heart && !op && !gen) return '';
  if (T && (S.trap === 'dextro' ? heart || gen && !op : op || gen && !heart)) { S.asked = 1; if (S.know[w]) S.src = 1; return T[w][S.know[w] ? 0 : 1]; }
  return w === 'nu' ? heart ? '心臟的部分交班沒有特別提到。' : op ? '沒有，沒聽說開過刀或裝過東西。' : '沒有特別的狀況。' : w === 'fa' ? heart ? '心臟？沒聽說有什麼不一樣。' : op ? '沒有，他沒有開過刀。' : '沒有，沒什麼特別的。' : heart ? '我的心臟？沒聽說有什麼不一樣。' : op ? '沒有，我沒有開過刀，身體裡也沒有裝東西。' : '沒有，沒什麼特別的。';
}
const trapItem = () => { const T = TRAP[S.trap]; return !T ? null : S.src ? [2, `有確認病人${S.trap === 'dextro' ? '是' : '有'}${T.n}`, T.why] : S.asked ? [1, `還沒確認到${T.n}`, `問到的人不清楚時，要再詢問醫師或查舊片。${T.why}`] : [1, `沒有確認影像上的${T.n}`, `看到不尋常的地方，先問病人、家屬或護理師，都不知道就詢問醫師或查舊片。${T.why}`]; };
function qc(G, cvs, DI, mas, lr) {
  const ms = missed(); S.miss = [...new Set([...(S.miss || []), ...ms])]; S.missL = ms; const free = () => { br = { m: 'free', t: clock }; }; let wait = S.heldOK && cvs ? 1 : 0; S.heldOK = 0; S.brs = ''; if (!wait) free();
  let film = null; const my = {}, f = $('film'), need = Object.values(G).some(g => !g[0]); f.innerHTML = ''; if (cvs) { const w = document.createElement('div'); w.append(cvs); w.insertAdjacentHTML('beforeend', `<p>DI ${DI > 0 ? '+' : ''}${DI.toFixed(1)}，${S.kvp} kVp，${mas} mAs，SID ${S._sid.toFixed(0)} cm。在影像上拖曳可調整亮度與對比。Side marker 以上傳時的位置評分。</p><div class="bt" id="fix"><button data-x="rt">把 R 移到另一側</button></div>`); f.append(wait ? Object.assign(document.createElement('p'), { textContent: '影像處理中' }) : w); film = w; w.querySelector('#fix').onclick = e => { const k = e.target.dataset.x; if (k) { cvs[k] = !cvs[k]; paint(cvs); } }; let q = null; cvs.onpointerdown = e => { q = [e.clientX, e.clientY]; cvs.setPointerCapture(e.pointerId); }; cvs.onpointermove = e => { if (!q) return; cvs.wl[1] = clamp(cvs.wl[1] + (e.clientX - q[0]), 40, 500); cvs.wl[0] = clamp(cvs.wl[0] + (e.clientY - q[1]) * .6, 10, 245); q = [e.clientX, e.clientY]; paint(cvs); }; cvs.onpointerup = () => { q = null; }; } else f.innerHTML = '<p>片匣上沒有影像。</p>';
  let told = 0, txt = ''; const chat = [], c = C();
  const box = who => `${chat.length ? `<div class="chat">${chat.map(([k, t]) => `<p class="${k ? 'me' : 'he'}">${t.replace(/[&<>]/g, x => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[x])}</p>`).join('')}</div>` : ''}<form><input id="qtxt" aria-label="要說的話" autocomplete="off" maxlength="120" placeholder="對${who}說…"><button>說</button></form>`;
  const tellQ = v => {
    const has = x => x.test(v), rel = has(/呼吸|喘|吸氣|吐氣|換氣|放鬆|休息/) && !has(/不要|別|憋|閉|屏/) || has(/不(用|必|需要).{0,3}(憋|閉)|(憋|閉)氣.{0,4}(結束|完)|別憋/), he = (w, t) => chat.push([0, w ? `${w}：${t}` : t]); chat.push([1, v]);
    if (wait) { if (rel) { wait = 0; free(); S.freed = 1; he('病人', '呼……好，謝謝。'); f.replaceChildren(film); } else he('', '（病人還憋著氣，等你說可以呼吸）'); return; }
    const N = has(/護理師|護士|護理人員|學姊|學姐|學長|學妹|學弟/), F = has(/家屬|訪客|親友|家人|太太|先生|阿姨|叔叔|兒子|女兒/) && !(c.coop && !has(/家屬|訪客|親友|家人/)), w = N ? 'nu' : F ? 'fa' : 'pt', nm = { nu: '護理師', fa: '家屬', pt: '病人' }[w];
    if (w === 'fa' && !c.fam) return he('', '現在沒有家屬在場，可以問護理師。'); if (w === 'pt' && !c.coop) return he('', '病人沒辦法回答，可以問' + (c.fam ? '家屬或護理師。' : '護理師。'));
    if (w === 'pt' && REDO.test(v) && !RXO.test(v)) { S.redoSaid = 1; return he('病人', '好，這次我會照你說的做。'); }
    he(nm, history(v, w, 1) || (rel ? '好，謝謝。' : '不好意思，我聽不太懂，可以再說清楚一點嗎？'));
  };
  const rep = $('rep'), form = () => { if (wait) { rep.innerHTML = `<h2>曝光完成</h2><p class="note">病人還在閉氣，影像正在處理。你要對病人說什麼？</p>${box('病人')}<div class="bt"><button data-z="skip">直接看影像</button></div>`; return; } rep.innerHTML = `<h2>QC 影像</h2><p class="note">第 ${S.shots} 次曝光。${cvs ? '儀器已自動翻轉影像並標上 R。' : ''}逐項判斷，完成後再上傳 PACS。</p>${Object.entries(QC).map(([k, v]) => `<div class="q"><span>${v[0]}<small>${v[1]}</small></span><button data-q="${k}" data-y="1" aria-pressed="${my[k] === 1}">合格</button><button data-q="${k}" data-y="0" aria-pressed="${my[k] === 0}">不合格</button></div>`).join('')}<h3>有疑問時再確認</h3>${box(c.coop ? c.fam ? '病人、家屬或護理師' : '病人或護理師' : c.fam ? '家屬或護理師' : '護理師')}<div class="bt"><button data-z="doc">詢問醫師</button><button data-z="old">查詢舊片</button></div><div class="bt" style="margin-top:18px"><button class="pri" data-z="ok">上傳 PACS</button><button data-z="re">不合格，要重照</button></div><p class="note" id="qn"></p>${SRC}`; $('qtxt').value = txt; };
  const show = ok => {
    const right = ok !== need, mis = cvs && cvs.rt, sent = ok && !need, si = cvs && sent ? sideItem(lr, cvs) : null; if (!told) { if (!right) bad(ok ? 'accBad' : 'reGood'); } if (mis && sent) bad('sideUp'); told = 1; const ti = trapItem(), imp = ti && S.trap !== 'dextro'; if (sent) S.got = 1; if (need && c.coop && !G.bre[0]) S.redo = S.redoSaid ? 2 : 1; if (sent || need) $('fix')?.remove(); S.fin = G; S.last = Object.fromEntries(Object.entries(G).map(([k, g]) => [k, g[0]]));
    rep.innerHTML = `<h2>${need ? '這張要重照' : ok ? (mis ? '已上傳 PACS，但左右標錯了' : '影像合格，已上傳 PACS') : '其實這張可以接受'}</h2><p class="note">${right ? (mis && sent ? '影像品質判斷正確，但上傳後才發現標示錯誤，要依科內規定處理。' : '你的決定和評估結果一致。') : ok ? '你把不合格的影像上傳了，會影響診斷。' : '不必要的重照會讓病人多一次劑量。回到 QC 把影像上傳 PACS。'}</p><ul>${si ? `<li><b class="${'bwg'[si[0]]}">${['要修正', '可改善', '正確'][si[0]]}</b><p>${si[1]}<small>${si[2]}</small></p></li>` : ''}${Object.entries(G).map(([k, g]) => `<li><b class="${'bwg'[g[0]]}">${['不合格', '可改善', '合格'][g[0]]}</b><p>${QC[k][0]}：${g[1]}<small>${g[2]}${my[k] !== undefined && !!my[k] !== g[0] > 0 ? k === 'art' && imp ? ` 影像上的${TRAP[S.trap].n}是體內植入物，不用重照。` : ' 你的判斷不同。' : ''}</small></p></li>`).join('')}${ti ? `<li><b class="${'bwg'[ti[0]]}">${['要修正', '可改善', '正確'][ti[0]]}</b><p>${ti[1]}<small>${ti[2]}</small></p></li>` : ''}${ms.map(k => `<li><b class="${/(2|id3)$/.test(k) ? 'w' : 'b'}">${/(2|id3)$/.test(k) ? '太晚' : '漏掉'}</b><p>${SAYS[k][0]}<small>${phrase(k)}</small></p></li>`).join('')}</ul><div class="bt">${need ? '<button data-z="go" data-s="bed">重新擺位</button><button data-z="go" data-s="tube">重新對位</button><button data-z="go" data-s="exp">直接重照</button>' : sent ? '<button class="pri" data-z="go" data-s="bye">收尾離開</button>' : '<button class="pri" data-z="back">回到 QC</button>'}</div><p class="note">標準與 DI 界線為教學用，須由科內確認。</p>${SRC}`; rep.scrollTop = 0; rep.need = need; };
  rep.onclick = e => { const d = e.target.closest('button')?.dataset; if (!d) return; if (d.q) { my[d.q] = +d.y; form(); } else if (d.z === 'skip') { wait = 0; free(); bad('nofree'); f.replaceChildren(film); form(); } else if (d.z === 'doc' || d.z === 'old') { const T = TRAP[S.trap]; if (T) S.src = 1; chat.push([1, d.z === 'doc' ? '（詢問醫師）' : '（查詢舊片）'], [0, d.z === 'doc' ? `醫師：${T ? T.doc : '沒有特別的病史，請依影像判斷。'}` : `舊片：${T ? T.old : '和這張比對，沒有特別發現。'}`]); form(); } else if (d.z === 'back') { form(); rep.scrollTop = 0; } else if (d.z === 'go') { $('dlg').close(); toStep(d.s); S.look = 0; draw(); } else if (d.z) { const left = 6 - Object.keys(my).length; if (left) { $('qn').textContent = `還有 ${left} 項沒有判讀，完成 QC 才能上傳。`; return; } show(d.z === 'ok'); } }; rep.oninput = e => { if (e.target.id === 'qtxt') txt = e.target.value; }; rep.onsubmit = e => { e.preventDefault(); const v = $('qtxt').value.trim(); if (!v) return; txt = ''; tellQ(v); form(); $('qtxt').focus({ preventScroll: true }); }; form(); $('dlg').oncancel = e => e.preventDefault(); $('dlg').showModal(); rep.focus({ preventScroll: true }); $('dlg').scrollTop = 0;
}
/* 整趟評核 */
function finish() {
  S.end = 1; mv.f = mv.t = 0; const L = [], a = (ok, t, d, w) => L.push([ok ? 2 : w ? 1 : 0, t, ok ? '' : d]), B = S.bad, d = S.done, c = C();
  a(S.wash && !S.washLate && d.wa2, '接觸病人前後的手部衛生', S.washLate ? '碰到病人之前就要先洗手。' : '前後都要做。', S.wash && d.wa2);
  // M：最後一次曝光時仍沒做，而且到現在都沒補；之前漏掉但後來補好的記成 late
  const M = (S.missL || []).filter(k => !(k === 'tell' && S.tell || k === 'preg' && S.preg)), MT = { tell: '曝光後才說明檢查', preg: '曝光後才詢問懷孕可能', calm: '重照時才請護理師協助固定', bre: '重照時才下好呼吸指令', early: '重照時才下好呼吸指令', nohold: '重照時才下好呼吸指令' }; for (const k of S.miss || []) if (MT[k] && !M.includes(k)) late('exp', MT[k]); if (B.unsafe === 1) late('exp', '按 Prep 時還沒清場或做好防護'); a(S.id && !S.idLate, '擺位前核對病人身分', '一到床邊、還沒碰病人之前就要核對。' + phrase(c.coop ? 'id' : 'id3'), S.id); a(S.ord && !S.ordLate, '擺位前核對檢查單與部位', phrase(c.coop ? 'ord' : 'ordN') + (c.coop ? '' : '病人無法回答時改問護理師，這是暫定做法，待科內確認。'), S.ord); a(!M.includes('tell'), '曝光前說明檢查', '意識不清也要說明。' + phrase('tell'), 1); if (c.f) a(!M.includes('preg'), '曝光前詢問懷孕可能', phrase('preg')); if (c.coop) a(!['bre', 'early', 'nohold'].some(k => M.includes(k)), '曝光前一刻請病人吸氣閉住', phrase('bre')); if (c.rest) a(!M.includes('calm'), '曝光時有護理師協助固定', phrase('calm')); a(S.said.bell, '離開前告知病人檢查結束', phrase('bell'), 1);
  a(!B.alone, '沒有獨自移動無法配合的病人', `嘗試獨自操作 ${B.alone} 次。`, B.alone < 2); a(!(B.unsafe > 1), '曝光前已清場並做好防護', `有 ${B.unsafe} 次還沒清場就按 Prep。可以說：「請家屬先到外面，護理師請退後，要照 X 光了」`, 1); a(!B.hose && S.tidy | !c.hose, '管路安全', B.hose ? `輪子壓到管路 ${B.hose} 次。` : '推進前沒有整理管路。'); a(!B.hitBed, '沒有撞到病床或呼吸器', `碰撞 ${B.hitBed} 次。`, B.hitBed < 2); a(!B.hitObj, '沒有碰撞其他物品', `碰撞 ${B.hitObj} 次。先清出走道會比較好推。`, 1); a(!B.tubeHit && !B.snag, 'Tube 沒有太靠近病人或勾到點滴架', '移動 tube 時要看著周圍。'); a(!B.armOut, '推車前先收回 arm', 'Arm 還在外面時推車，容易撞到人或器材。', 1);
  a(!B.cover, '片匣有套防護套', '避免交叉感染。', 1); a(!B.accBad && !B.reGood, '影像 QC 判斷正確', '有判斷和評估結果不一致。', 1); a(!B.sideUp, 'R 標示正確才上傳 PACS', `儀器自動標示也會出錯，上傳前要自己核對。${S.trap === 'dextro' ? TRAP.dextro.why : c.clue}`); if (c.coop) a(!B.nofree, '曝光後請病人恢復呼吸', '曝光結束要馬上告訴病人。可以說：「好了，可以呼吸了」', 1); { const t = trapItem(); if (t) L.push(t); } a(d.out && !S.ir, '取出片匣', '片匣還留在病人身下。'); a(d.lin, '離開前再次檢查管路', '移動病人後要重新確認。'); a(d.rst, '床頭、床欄、呼叫鈴復位', '避免病人跌落。'); a(d.wipe, '擦拭片匣與機器', '離開前要消毒。', 1);
  for (const [k, g] of Object.entries(S.fin || {})) if (g[0] === 1) L.push([1, `影像 ${QC[k][0]}：${g[1]}`, g[2]]);
  const ded = dedOf(), q = g => L.filter(x => x[0] === g).length, redo = PTS.redo * (S.shots - 1), pt = Math.max(0, 100 - PTS.bad * q(0) - PTS.fix * q(1) - redo - ded.reduce((x, y) => x + y[2], 0)), m = Math.max(1, Math.round((Date.now() - S.t0) / 6e4)); S.pt = pt;
  $('film').innerHTML = `<div style="text-align:center"><div style="font-size:84px;font-weight:900;line-height:1">${pt}</div><p>滿分 100</p><p>${c.name}</p><p>約 ${m} 分鐘，曝光 ${S.shots} 次</p></div>`;
  const r = $('rep'); r.innerHTML = `<h2>${pt >= 95 ? '整趟流程完成得很好' : '完成了，有幾項可以更好'}</h2>${ded.length || redo ? `<h3>過程中的扣分（太晚才補做）</h3><ul class="ded">${ded.map(d => `<li><span>${TABS[d[0]][0]}：${d[1]}</span><b>${d[2] ? '−' + d[2] : '已達上限'}</b></li>`).join('')}${redo ? `<li><span>重照 ${S.shots - 1} 次</span><b>−${redo}</b></li>` : ''}</ul>` : ''}<h3>整趟評核</h3><ul>${L.sort((x, y) => x[0] - y[0]).map(x => `<li><b class="${'bwg'[x[0]]}">${['要修正', '可改善', '做到'][x[0]]}</b><p>${x[1]}<small>${x[2]}</small></p></li>`).join('')}</ul><p class="note">100 分起算。要修正扣 ${PTS.bad} 分，可改善扣 ${PTS.fix} 分，每重照一次扣 ${PTS.redo} 分。漏掉的項目，來得及補做就不扣分；已經太晚才補做的，每項扣 ${PTS.small} 分，最多扣 ${PTS.cap} 分。配分是暫定的，待科內確認。</p><div class="bt"><button class="pri" data-z="n">下一個情境</button><button data-z="s">再做一次</button></div>`; r.onclick = e => { const z = e.target.dataset?.z; if (!z) return; $('dlg').close(); start(z === 'n' ? (S.n + 1) % 3 : S.n); }; $('dlg').oncancel = e => e.preventDefault(); $('dlg').showModal(); r.scrollTop = 0; r.focus(); draw();
}
/* ---------- 操作教學（形式與 X 光室相同） ---------- */
/* 角度示意：調整 al（旋轉）、be（前後傾）、col（準直儀）時，畫出 0° 虛線、目前方向的橘線，以及＋、−各往哪邊 */
let angAt = 0, angK = 'al';
const toScr = p => { const q = new T.Vector3(...p).project(cam), r = $('room'); return [(q.x + 1) / 2 * r.clientWidth, (1 - q.y) / 2 * r.clientHeight]; };
function hud(s, tb) {
  const l = tour && TOUR[tour.i], k = l && l.hud || angK, g = $('hud'), on = view !== 'beam' && !$('dlg').open && !S.latch && (l ? !!l.hud : Date.now() - angAt < 4000 && (tab === 'tube' || tab === 'exp'));
  let h = ''; const px = p => toScr(p).map(v => v.toFixed(1));
  if (on) {
    const col = k === 'col', L = col ? 34 : innerWidth <= 860 ? 58 : 72, o3 = col ? V.add(tb.o, V.mul(tb.d, 32)) : tb.o, dir = a => { const t = tubeOf({ ...s, [k]: a }); return col ? t.up : t.d; }, at = (a, l = L) => px(V.add(o3, V.mul(dir(a), l))), o = px(o3), M = k === 'be' ? 30 : 40;
    const arc = (a, b, l) => { const n = Math.max(2, Math.ceil(Math.abs(b - a) / 3)); return Array.from({ length: n + 1 }, (_, i) => at(a + (b - a) * i / n, l).join()).join(' '); };
    const way = a => { const sg = a > 0 ? '＋' : '−'; if (col) return sg; if (k === 'be') return (a > 0 ? '遠離' : '靠近') + (innerWidth <= 860 ? ' ' : '立柱 ') + sg; const x = dir(a)[0] - dir(0)[0]; return (Math.abs(x) > .3 ? x < 0 ? '往床頭 ' : '往床尾 ' : '') + sg; };
    const lb = a => { const q = at(a, L + 9); return `<text x="${q[0]}" y="${q[1]}">${way(a)}</text>`; };
    h = `<polyline class="rng" points="${arc(-M, M, L)}"/><line class="zero" x1="${o[0]}" y1="${o[1]}" x2="${at(0)[0]}" y2="${at(0)[1]}"/><line class="now" x1="${o[0]}" y1="${o[1]}" x2="${at(s[k])[0]}" y2="${at(s[k])[1]}"/><polyline class="now" points="${arc(0, s[k], L * .55)}"/>${lb(M)}${lb(-M)}`;
  }
  if (l && l.spot) { const q = px(l.spot(s, tb)); h += `<circle class="spot" cx="${q[0]}" cy="${q[1]}" r="${l.rad || 46}"/>`; }
  g.style.display = h ? '' : 'none'; if (g.k !== h) { g.k = h; g.innerHTML = h; }
}
/* 每一課：t 標題、d 說明、el 要圈出來的地方、spot 畫面上的黃圈、room 是否在 3D 畫面操作、go 開始時的準備、ok 做到了沒有、yes 做到後的說明 */
let tour = null;
const seen = v => { try { if (v) localStorage.setItem('xray-portable-tour', '1'); else return !!localStorage.getItem('xray-portable-tour'); } catch { return false; } };
const parked = t => { S.obs.forEach(o => { o.m = 1; }); Object.assign(S, { mx: -48, mz: 97, mr: 270, brake: 1, hob: 0 }, t && { latch: 0, th: 0, r: 75, y: 170, al: 0, be: 0, col: 0 }); }, row = k => () => $('s-' + k).closest('.sl');
const TOUR = [
  { t: '歡迎來到病房', d: '你要推移動式 X 光機到床邊，替不方便下床的病人照 X 光。第一次玩，先花兩三分鐘學操作。' },
  { t: '先看檢查單', d: '這裡寫著要照什麼、病人在哪一床、姓名和生日，還有病人的狀況。', el: '#sheet' },
  { t: '整趟有七步', d: '準備用品、推機器到床邊、確認病人身分、病人擺位與放片匣、拉 tube 微調對位、選劑量與曝光、收尾離開。做完一步，就按最下面的「下一步」。忘記什麼，可以點上面的步驟回去補做。', el: '#tabs' },
  { t: '換角度看', d: '這排按鈕換的是你看的位置，機器和病人都不會動。推車時用「推車」或「俯視」，對位時用「側面」或「Tube 視角」。<b>按「俯視」試試看。</b>', el: '#views', room: 1, go: () => setView('all'), ok: () => view === 'top', yes: '這是從天花板往下看，推車時最容易看出離病床多遠。' },
  { t: '轉動和放大畫面', d: '<b>在空白的地方按住拖動，畫面會跟著轉。</b>電腦用滑鼠滾輪放大縮小，手機用兩隻手指。', room: 1, go: () => { setView('all'); tour.o = [orbT.th, orbT.ph, orbT.r]; }, ok: () => tour.o.some((v, i) => Math.abs(v - [orbT.th, orbT.ph, orbT.r][i]) > (i === 2 ? 15 : .08)), yes: '轉亂了沒關係，按「全景」就會回到原位。' },
  { t: '推動機器', d: '後輪只能前後滾，所以機器不能橫著走，要像開車一樣轉彎。<b>按住黃圈裡的機器，往想去的方向拖。</b>', spot: s => [s.mx + 25 * fwd(s.mr)[0], 75, s.mz + 25 * fwd(s.mr)[2]], rad: 70, room: 1, go: () => { tab = 'car'; Object.assign(S, { mx: 196, mz: 112, mr: 180, brake: 0, latch: 1 }); setView('drive'); tour.o = [S.mx, S.mz, S.mr]; }, ok: () => Math.hypot(S.mx - tour.o[0], S.mz - tour.o[1]) > 12 || Math.abs(S.mr - tour.o[2]) > 12, yes: '右邊也有方向按鍵，按住就會慢慢動。停好以後，記得鎖剎車。', yesM: '下面也有方向按鍵，按住就會慢慢動。停好以後，記得鎖剎車。' },
  { t: '跟病人和護理師說話', d: '他們會照你打的字回答和動作，意思對就可以，不用一字不差。<b>輸入「請告訴我你的姓名和生日」，再按「說」。</b>', el: '#tell', go: () => { tab = 'ask'; log = []; setView('pt'); }, ok: () => log.some(l => l[0]), yes: '病人回答了。要找護理師或訪客，就先叫對方，例如「護理師，請來幫忙一下」。' },
  { t: '移動片匣', d: '片匣放到病人身下後，會看到橘色框。<b>按住橘色框拖動，調整片匣的位置。</b>', spot: s => irOf(s).c, room: 1, go: () => { tab = 'bed'; Object.assign(S, { mx: 196, mz: 112, mr: 180, latch: 1, th: 180, r: 55, y: 135, ir: 1, ix: 6, iy: 118, ia: 0, land: 0 }); setView('pt'); tour.o = [S.ix, S.iy]; }, ok: () => Math.abs(S.ix - tour.o[0]) + Math.abs(S.iy - tour.o[1]) >= 2, yes: '滑桿也能調，按＋和－可以一格一格動。' },
  { t: '解開 arm', d: '推車時 arm 是卡住的，要先解開才拉得動 tube。拉之前一定要先鎖剎車，教學已經幫你停好、鎖好了。<b>按「解開 arm 卡榫」。</b>', el: '#a-un', go: () => { tab = 'tube'; parked(); Object.assign(S, { ir: 1, ix: 0, iy: 122, ia: 0, latch: 1, th: 180, r: 55, y: 135, al: 0, be: 0 }); setView('all'); }, ok: () => !S.latch, yes: 'Arm 可以拉動了。' },
  { t: '拉動 tube', d: '<b>按住黃圈裡的 tube 拖動，它會前後左右移動。</b>Arm 會自己伸縮，立柱也會跟著轉。', spot: () => { const q = new T.Box3().setFromObject(head).getCenter(new T.Vector3()); return [q.x, q.y, q.z]; }, room: 1, go: () => { tab = 'tube'; parked(1); setView('all'); Object.assign(orbT, { r: 480, c: [-60, innerWidth <= 860 ? 125 : 90, 30] }); tour.o = [S.th, S.r]; }, ok: () => Math.abs(S.th - tour.o[0]) + Math.abs(S.r - tour.o[1]) > 5, yes: 'Tube 要移到片匣正上方。紅線是中心線，代表 X 光打到哪裡。' },
  { t: '升高和降低 tube', d: '<b>按住黃圈裡的立柱，往上或往下拖。</b>Tube 越高，離片匣的距離（SID）越長。', spot: s => { const c = colOf(s); return [c[0], s.y - 25, c[2]]; }, room: 1, go: () => { tab = 'tube'; parked(1); setView('side'); orbT.c = [-60, 110, 0]; tour.o = S.y; }, ok: () => Math.abs(S.y - tour.o) >= 4, yes: '畫面右上角會顯示目前的 SID。' },
  { t: 'Tube 旋轉', d: 'Tube 繞著 arm 轉，讓 X 光往床頭或床尾斜。床頭抬高時，就要用它對正片匣。<b>把「Tube 旋轉」拉動 15° 左右。</b>', hud: 'al', el: row('al'), go: () => { tab = 'tube'; parked(1); setView('side'); orbT.c = [-60, 120, 0]; }, ok: () => Math.abs(S.al) >= 10, yes: '虛線是 0°，橘線是現在的方向。角度一變，打到的位置也會跑，要再移動 tube 對回來。' },
  { t: 'Tube 前後傾', d: '這個角度讓 X 光往遠離或靠近立柱的方向斜，也就是病人的左右方向。<b>把「Tube 前後傾」拉動 15° 左右。</b>', hud: 'be', el: row('be'), go: () => { tab = 'tube'; parked(1); setView('all'); Object.assign(orbT, { th: 80 * D, ph: 1.35, r: 420, c: [-60, 115, 20] }); }, ok: () => Math.abs(S.be) >= 10, yes: '一般的 Chest AP 和 KUB 不需要左右傾斜，記得回到 0°。' },
  { t: '準直儀旋轉', d: '這個不會改變 X 光的方向，只會把光照野轉個角度，用來和片匣對齊。<b>把「準直儀旋轉」拉動 15° 左右。</b>', hud: 'col', el: row('col'), go: () => { tab = 'tube'; parked(1); Object.assign(S, { light: 1, w: 30, h: 36, y: 185 }); setView('all'); Object.assign(orbT, { th: .35, ph: .75, r: 420, c: [-60, 90, 10] }); }, ok: () => Math.abs(S.col) >= 10, yes: '看床上的光照野，它跟著轉了。用「Tube 視角」最容易看出有沒有對齊。' },
  { t: '可以開始了', d: '先選一位病人練習。忘記怎麼操作，隨時按畫面上方的「操作教學」再看一次。', el: '#tourbt', room: 1, go: () => setView('all') }
];
function startTour(first) {
  if (tour || busy || spin) return; const keep = first ? null : { S, log, tab, vis: { ...vis }, view, br, ready };
  start(1); S.item = 0; tour = { i: 0, keep, done: 0 }; document.body.classList.add('touring'); lesson(0);
}
function endTour(back) {
  const k = tour.keep; tour = null; seen(1); drop(); document.body.classList.remove('touring'); document.querySelectorAll('.hl').forEach(e => e.classList.remove('hl')); $('coach').hidden = true; $('say').textContent = ''; angAt = 0;
  if (k && back) { ({ S, log, tab, br, ready } = k); vis = k.vis; snap = 1; setView(k.view); draw(); } else start(0);
}
function lesson(i) { drop(); document.body.classList.remove('typing'); tour.i = i; tour.done = 0; $('say').textContent = ''; const l = TOUR[i]; snap = 1; l.go?.(); drawTop(); draw(); $('body').scrollTop = 0; coach(); $('coach').focus({ preventScroll: true }); }
function coach() {
  const l = TOUR[tour.i], n = TOUR.length - 1, last = tour.i === n, el = typeof l.el === 'function' ? l.el() : l.el && document.querySelector(l.el), c = $('coach'), phone = innerWidth <= 860, go = !l.ok || tour.done;
  document.querySelectorAll('.hl').forEach(e => e !== el && e.classList.remove('hl')); if (el && !el.classList.contains('hl')) { el.classList.add('hl'); el.scrollIntoView({ block: 'nearest' }); }
  c.hidden = false; c.className = (l.room ? 'low' : l.hud ? 'mid' : '') + (tour.done ? ' did' : '');
  c.innerHTML = `${tour.i ? `<small>${tour.i}／${n}</small>` : ''}<h2>${l.t}</h2><p>${tour.done ? `<b class="yes">做到了！</b>${phone && l.yesM || l.yes}` : l.d}</p><div class="bt">${tour.i === 0 ? '<button data-tnext="1" class="pri">開始教學</button><button data-tend="1">直接練習</button>' : last ? '<button data-tend="1" class="pri">開始練習</button>' + (tour.keep ? '<button data-tend="2">回到剛才的進度</button>' : '') : `<button data-tnext="1" class="${go ? 'pri' : ''}">${go ? '繼續' : '跳過這項'}</button>${tour.i > 1 ? '<button data-tprev="1">上一項</button>' : ''}<button data-tend="2">結束教學</button>`}</div>`;
}
setInterval(() => { if (!tour) return; const l = TOUR[tour.i]; if (l.ok && !tour.done && !pull && l.ok()) { tour.done = 1; coach(); } }, 150);
$('coach').addEventListener('click', e => { const d = e.target.closest('button')?.dataset; if (!d || !tour) return; e.stopPropagation(); if (d.tnext) lesson(tour.i + 1); else if (d.tprev) lesson(tour.i - 1); else endTour(d.tend === '2' || tour.i === 0); });
/* 手機鍵盤：用 visualViewport 量出沒被鍵盤和網址列蓋住的範圍，整個畫面只排在這個範圍內；打字時收起不需要的部分，讓對話看得到 */
{ const vv = window.visualViewport, fit = () => { const r = document.documentElement; r.style.setProperty('--vh', (vv ? vv.height : innerHeight) + 'px'); r.style.setProperty('--vt', (vv ? vv.offsetTop : 0) + 'px'); if (document.body.classList.contains('typing')) showLog(); };
  let off, said; const typing = on => { clearTimeout(off); off = setTimeout(() => { document.body.classList.toggle('typing', on); fit(); if (on) said = log.length && log[log.length - 1]; else if (log.length && log[log.length - 1] !== said) showLog(); }, on ? 0 : 200); };
  if (vv) { vv.addEventListener('resize', fit); vv.addEventListener('scroll', fit); } addEventListener('resize', fit); fit();
  $('cmd').addEventListener('focus', () => typing(true)); $('cmd').addEventListener('blur', () => typing(false));
  $('tell').querySelector('button').addEventListener('mousedown', e => { if (document.activeElement === $('cmd')) e.preventDefault(); });   // 按「說」時不收鍵盤，回答才不會跳走
  $('rep').addEventListener('focusin', e => { if (e.target.id === 'qtxt' && innerWidth <= 860) setTimeout(() => e.target.scrollIntoView({ block: 'end' }), 350); }); }
window.PT = { startTour, endTour, TOUR, toScr, get tour() { return tour; }, get view() { return view; }, get orbT() { return orbT; }, orb: [orb, orbT], car, head, colG, irG, cam, get pull() { return pull; }, clk: () => clock, talk, hear, goStep: toStep, lacks, get br() { return br; }, get S() { return S; }, ACT, set, frame, draw, prep, fire, usePre, start, setView, drive: (f, t, sec) => { mv.f = f; mv.t = t; for (let i = 0; i < sec * 30; i++) { clock += 1 / 30; drive(1 / 30); } mv.f = mv.t = 0; }, tick: s => { clock += s; }, breath: () => breath(clock), snap: () => { snap = 1; Object.assign(orb, orbT, { c: [...orbT.c] }); }, tab: t => { tab = t; draw(); }, tubeOf, irOf, poseOf, hit };
const boot = d => { start(d?.S?.n ?? 0); if (d?.S) { S = { ...fresh(d.S.n), ...d.S }; tab = TABS[d.tab] ? d.tab : 'req'; vis = d.vis; log = d.log || []; $('cmd').value = d.d || ''; drawTop(); draw(); } requestAnimationFrame(loop); if (!d?.S && !seen()) startTour(1); }; window.claude?.hot?.ready ? window.claude.hot.ready(boot) : boot();
}
