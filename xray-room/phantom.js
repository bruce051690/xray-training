/* 數位假體與投影成像。
   身體座標（公分）：x 朝病人左側、y 由腳往頭、z 朝前；標準身高 170。
   每個部位是一個單位球（e）或單位圓柱（c），經過仿射變形；成像時逐像素計算射線穿過的長度。 */
(function (root) {
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const len = a => Math.hypot(a[0], a[1], a[2]);
  const norm = a => mul(a, 1 / (len(a) || 1));
  const rx = (p, a) => { const c = Math.cos(a), s = Math.sin(a); return [p[0], p[1] * c - p[2] * s, p[1] * s + p[2] * c]; };
  const ry = (p, a) => { const c = Math.cos(a), s = Math.sin(a); return [p[0] * c + p[2] * s, p[1], -p[0] * s + p[2] * c]; };
  const rz = (p, a) => { const c = Math.cos(a), s = Math.sin(a); return [p[0] * c - p[1] * s, p[0] * s + p[1] * c, p[2]]; };
  const D = Math.PI / 180;

  // 體表與骨骼標記點
  const T = i => 138.5 - (i - 1) * 2.17;          // 胸椎第 i 節高度
  const C = i => 151.2 - (i - 1) * 1.75;          // 頸椎第 i 節高度
  const L = i => 111.2 - (i - 1) * 3.35;          // 腰椎第 i 節高度
  const MARK = {
    T7: [0, T(7), 0], crest: [0, 102, 0], C4: [0, C(4), -1],
    apexL: [5, 136.6, -1], apexR: [-5, 136.6, -1],
    cpL: [11.7, 108, -1], cpR: [-11.7, 108, -1],
    symph: [0, 85.2, 4], kidL: [6, 116, -4], kidR: [-6, 116, -4],
    C3: [0, C(3), -1], T2: [0, T(2), -4]
  };

  if (root.BODY) Object.assign(MARK, { T7: [0, 125, 0], crest: [0, 102.2, 0], C4: [0, 147, -1], C3: [0, 148.6, -1], T2: [0, 138.8, -3], apexL: [5, 138.6, 0], apexR: [-5, 138.6, 0], cpL: [11.9, 107.2, 0], cpR: [-11.9, 107.2, 0], symph: [0, 85, 3], kidL: [6.2, 114.4, -.8], kidR: [-5.9, 112.6, 0] });
  // 手臂與腿的關節位置（左側；右側鏡射）
  const ARMS = {
    side: [[17.5, 133, -1], [22.5, 108, -2], [23, 84, 2]],
    hips: [[17, 132, 4], [35, 115, 7], [20, 102, -1]],
    grip: [[17, 132, 4], [35, 114, 8], [31, 114, 30]],   // 往前握住影像板後方的握把
    up: [[16, 136, -1], [25, 157, 3], [9, 173, 1]]
  };
  const LEGS = { flat: [[9, 89, 0], [9.5, 47, 0], [9, 8, -2]], bent: [[9, 89, 0], [9.5, 53, 19], [9, 21, -4]], sit: [[9, 89, 0], [9.5, 87, 36], [9, 48, 38]], long: [[9, 89, 0], [9.2, 89, 43], [9.1, 88.5, 80]] };

  /* 頭部基準：OML 高度 158.5（頭部座標）。chin 後仰、hy 轉頭（正為臉朝病人左側）、ht 側傾，都是度數，全為 0 時臉朝正前方、OML 與身體長軸垂直。 */
  const PV = [0, 152, -1], OML = 158.5;
  const headRot = (v, o) => ry(rz(rx(v, -(o.chin || 0) * D), (o.ht || 0) * D), (o.hy || 0) * D);
  const headTo = (p, o) => add(headRot(sub(p, PV), o), PV);
  /* 肩胛骨平面與冠狀面夾 35.5 度，外側偏前；患側貼板、身體斜 54.5 度時肩胛骨體與射線平行 */
  const SCAP = 35.5;
  /* 坐姿時手放在床面上：腕關節位置（病人右側為負），z 朝手指 */
  const handAt = (o, p) => {                          // p：[朝拇指, 朝手背, 朝指尖]，以腕關節為原點
    const s = o.hand.side, a = o.hand.rot * D, c = Math.cos(a), n = Math.sin(a), w = o.hand.w;   // rot 0 掌心朝下，90 側立（拇指在上）
    return [w[0] - s * (p[0] * c - p[1] * n), w[1] + p[0] * n + p[1] * c, w[2] + p[2]];
  };
  /* 骨性目標點；o 與 build 相同，side 為患側（1 左、-1 右） */
  function mark(name, o = {}) {
    const s = o.side || 1, H = p => headTo(p, o), dt = 119.8 - 6.6 * (o.breath || 0);
    const t = {
      nasion: () => H([0, OML + 1, 9.4]), latC: () => H([0, OML + 5, 0]), vtx: () => H([0, OML + 11, -.5]), menton: () => H([0, 149.4, 8.4]), latL: () => H([7.2, OML + 4, 0]), latR: () => H([-7.2, OML + 4, 0]),
      fore: () => H([0, OML + 3, 9.2]), nose: () => H([0, OML - 1.5, 9.6]), occP: () => H([0, OML + 3.5, -9.3]), base: () => H([0, OML - 3.4, -4]),
      gh: () => [s * 16.5, 131, -5], acro: () => [s * 18.6, 136.6, -5.4], clavMid: () => [s * 8, 136.6, 5], scapInf: () => [s * 9.6, 121, -9.9], humProx: () => [s * 20, 122.5, -3.6],
      abd: () => [0, 107, 0], diaL: () => [7, dt - .7, .4], diaR: () => [-7, dt + .7, .4], pubTop: () => [0, 89, 4],
      pelvis: () => [0, 92, 0], ilL: () => [10, 102.4, -1], ilR: () => [-10, 102.4, -1], troL: () => [14.6, 82, 0], troR: () => [-14.6, 82, 0],
      knee: () => [s * 9.5, 46.3, 0], femD: () => [s * 9.4, 54, 0], tibP: () => [s * 9.4, 39.5, 0],
      ankle: () => [s * 9, 8.6, -2], tibD: () => [s * 9, 15.5, -2], calc: () => [s * 9, 4.6, -3],
      mcp3: () => handAt(o, [0, 0, 8.4]), tip3: () => handAt(o, [0, 0, 18]), wristB: () => handAt(o, [0, 0, -1.5]), carp: () => handAt(o, [0, 0, 1.4]), mcD: () => handAt(o, [0, 0, 5]), radD: () => handAt(o, [0, 0, -4])
    }[name];
    if (root.BODY) {                                   // 真實模型的定位點
      const RH = { nasion: [0, 159.4, 10.4], latC: [0, 162, .8], vtx: [0, 169.5, 0], menton: [0, 145.8, 7.6], latL: [7.5, 162, 0], latR: [-7.5, 162, 0], fore: [0, 163.5, 11.4], nose: [0, 156.8, 12.4], occP: [0, 160, -8.1], base: [0, 155, -5] }[name]; if (RH) return H(RH);
      const RB = { gh: [s * 15.6, 134.8, -.3], acro: [s * 17, 138.2, -2.6], clavMid: [s * 7, 138.2, 3], scapInf: [s * (o.near ? 11.2 : 10.3), 122.9, o.near ? -6.9 : -7.6], humProx: [s * 18.5, 125, -.8], abd: [0, 107.2, 0], diaL: [6.6, 119.4 - 6.6 * (o.breath || 0), .6], diaR: [-6.6, 121.1 - 6.6 * (o.breath || 0), .6], pubTop: [0, 88.3, 4], pelvis: [0, 92.8, 0], ilL: [10.9, 102.2, -2.6], ilR: [-10.9, 102.2, -2.6], troL: [15, 81, -1], troR: [-15, 81, -1], knee: [s * 9.2, 45.7, -.5], femD: [s * 9.2, 54, -.5], tibP: [s * 9.2, 38, -.5], ankle: [s * 9.1, 8.9, -1.2], tibD: [s * 9.1, 15.5, -1.2], calc: [s * 9.1, 4.6, -3], C1: [0, 152.6, -.5], T1: [0, 140.2, -2.6], mal: [s * 9.1, 8.9, -1.2] }[name];
      if (o.kf && /^(tibP|tibD|ankle|calc|mal)$/.test(name)) { const q = bend(o.kf)([RB[0] * s, RB[1], RB[2]]); return [q[0] * s, q[1], q[2]]; }
      if (RB) return RB; if (name === 'mcp2') return handAt(o, [1.73, 0, 8.8]);
    }
    return t ? t() : MARK[name];
  }

  function build(o) { const RB = body();
    const P = [];
    const E = (c, r, mu, x = {}) => {
      let ax = [[r[0], 0, 0], [0, r[1], 0], [0, 0, r[2]]];
      if (x.rot) ax = ax.map(x.rot);
      P.push({ t: 'e', c, ax, mu, ...x });
    };
    const cyl = (a, b, r, mu, x = {}) => {        // r 可為 [主,次] 半徑
      const d = sub(b, a), h = len(d) / 2; if (!h) return;
      const y = mul(d, 1 / (2 * h)); let ref = x.ref || (Math.abs(y[1]) > .9 ? [1, 0, 0] : [0, 1, 0]);
      const u = norm(sub(ref, mul(y, dot(ref, y)))), w = cross(u, y); r = Array.isArray(r) ? r : [r, r];
      P.push({ t: 'c', c: mul(add(a, b), .5), ax: [mul(u, r[0]), mul(y, h), mul(w, r[1])], mu, ...x });
    };
    const B = { bone: 1, hollow: .72 }, S = { soft: 1 }, both = f => { f(1); f(-1); };
    /* 粗細漸變的長條（圓錐段，g 為半徑變化率）：pts 為 [x, y, z, 主半徑, 次半徑]，F 把局部座標轉到身體座標 */
    const flare = (F, pts, mu, x = {}) => {
      for (let k = 0; k + 1 < pts.length; k++) {
        const p = pts[k], q = pts[k + 1], A = F(p[0], p[1], p[2]), Z = F(q[0], q[1], q[2]), d = mul(sub(Z, A), x.soft ? .02 : 0);
        cyl(sub(A, d), add(Z, d), [(p[3] + q[3]) / 2, (p[4] + q[4]) / 2], mu, { ...x, g: (q[3] - p[3]) / (q[3] + p[3]) });
      }
    };
    const m = (p, s) => [p[0] * s, p[1], p[2]];
    const br = o.breath;                          // 0 吐氣，1 吸飽

    // 軟組織：以聯集計算，不重複累加
    const sm = .19;
    E([0, 121, 0], [17, 25, 11.3], sm, S); E([0, 100, .3], [16.8, 27, 11.2], sm, S);
    E([0, 87, -.5], [18.2, 16, 11.4], sm, S); E([0, 133, -1], [20, 6.5, 6.5], sm, S);
    cyl([0, 128, -1], [0, 151, -1], [6.1, 6.2], sm, S);
    const arm0 = ARMS[o.arms] || ARMS.side, leg = LEGS[o.legs] || LEGS.flat, toe = (o.toe ?? 0) * D, sd0 = o.side || 1;
    /* 坐姿檢查手部時，患側手臂往前放到床面 */
    const armOf = s => o.hand && o.hand.side === s ? [[17, 132, 2], [18, o.hand.w[1] + 1.5, o.hand.w[2] - 25], [Math.abs(o.hand.w[0]), o.hand.w[1], o.hand.w[2] - 3]] : arm0;
    both(s => {
      const arm = armOf(s);
      cyl(m(arm[0], s), m(arm[1], s), 4.6, sm, S); cyl(m(arm[1], s), arm === arm0 ? m(arm[2], s) : m(lerp(arm[1], arm[2], .55), s), 3.6, sm, S);
      E(m(arm[0], s), [5.2, 5.2, 5.2], sm, S);
      if (o.detail === 'knee' || o.detail === 'ankle') flare((x, y, z) => [s * x, y, z], [[9.3, 80, 0, 8.4, 8.4], [9.5, 56, 0, 6.6, 7], [9.5, 47, 0, 6, 6.2], [9.5, 41, -.6, 5.3, 5.8], [9.3, 32, -1.6, 5.4, 5.9], [9, 16, -2, 3.7, 4], [9, 5, -2, 3.7, 4.2]], sm, S, 3);
      else { cyl(m(leg[0], s), m(leg[1], s), 8.4, sm, S); if (o.legs !== 'sit') { cyl(m(leg[1], s), m([leg[2][0], leg[2][1] + 6, leg[2][2]], s), 5.2, sm, S); E(m(leg[1], s), [6.4, 6.8, 6.6], sm, S); } }
    });

    // 頭部：繞 C1 前後仰
    function lerp(a, b, k) { return a.map((v, i) => v + (b[i] - v) * k); }
    const H = p => headTo(p, o), hr = { rot: a => headRot(a, o) }, SK = o.detail === 'skull';
    if (RB) { P.length = 0; real(RB, P, o, { E, cyl, sm, S, armOf, leg }); items(); return P; }
    E(H([0, 159.5, 1]), [7.6, 10.6, 9.6], sm, { ...S, ...hr });
    if (!SK) { E(H([0, 161, 0]), [7.3, 8.3, 9.2], .42, { bone: 1, hollow: .93, ...hr }); E(H([0, 154.6, -1.5]), [4.5, 1.2, 5], .22, { bone: 1, ...hr }); }
    else skull();
    function skull() {
      const h = (x, y, z) => H([x, OML + y, z]), cy = (a, b, r, mu, x = {}) => cyl(h(...a), h(...b), r, mu, { bone: 1, ...x }), el = (c, r, mu, x = {}) => E(h(...c), r, mu, { ...x, ...hr });
      const ring = (c, ra, rb, u, v, r, mu, n = 20) => { let a = null; for (let k = 0; k <= n; k++) { const f = k / n * 2 * Math.PI, p = c.map((q, i) => q + u[i] * ra * Math.cos(f) + v[i] * rb * Math.sin(f)); if (a) cy(a, p, r, mu); a = p; } };
      el([0, 4.3, -.2], [7.3, 7.4, 9.2], .42, { bone: 1, hollow: .93 });                 // 顱骨
      el([0, -2.4, -4.6], [4.6, .5, 4], .2, { bone: 1 });                                // 枕骨底
      ring([0, -2.6, -3.6], 1.55, 1.8, [1, 0, 0], [0, 0, 1], .2, .9); el([0, -2.4, -3.6], [1.5, .6, 1.75], -.2);   // 枕骨大孔
      cy([-.85, .1, .7], [.85, .1, .7], [.22, .2], 1.5); both(s => { cy([s * .8, 0, .7], [s * .95, .5, .75], .2, 1.5); cy([s * .5, -1, .5], [s * .7, .1, .7], [.3, .15], .8); });   // 鞍背與後床突
      for (const x of [-.7, 0, .7]) { let a = null; for (const p of [[.6, .85], [-.35, 1.05], [-.55, 1.75], [-.3, 2.4], [.45, 2.7]]) { const q = [x, p[0] - .1, p[1]]; if (a) cy(a, q, .14, 1.1, { ref: [1, 0, 0] }); a = q; } }   // 蝶鞍
      both(s => { cy([s * .9, .45, 2.6], [s * 1.2, .6, 3.6], .2, 1); cy([s * 1.5, 1.9, 3.2], [s * 3, 2.1, 7.8], [1, .12], .5); cy([s * 4.2, 1.7, 3.2], [s * 4.6, 1.9, 7.2], [.8, .12], .5); });   // 前床突、眶頂
      cy([0, -2.4, -1.4], [0, -.5, .9], [.95, .5], .3);                                  // 斜坡
      both(s => {
        let a = null; for (let k = 0; k <= 5; k++) { const f = k / 5, p = [s * (6.2 - 4.8 * f), .65 + .35 * Math.sin(f * 3.1), -1.4 + 2 * f]; if (a) cy(a, p, [.95 - .35 * f, .9], .5); a = p; }   // 岩骨
        cy([s * 6, 1.3, -1.3], [s * 1.6, 1.25, .4], .16, 1.1);                              // 岩脊
        el([s * 6.1, -2.1, -2.4], [1, 1.7, 1.2], .16, { bone: 1 }); for (let k = 0; k < 6; k++) el([s * (5.7 + (k % 2) * .6), -1 - k * .42, -2.4 + (k % 3 - 1) * .5], [.36, .34, .4], -.22);   // 乳突氣室
        cy([s * 6.8, 0, -1.1], [s * 5, 0, -.8], .32, -.4);                                // 外耳道
        ring([s * 3.3, .2, 7.4], 2.05, 1.8, [1, 0, -.22 * s], [0, 1, .06], .2, .85); el([s * 3, .2, 5.4], [1.8, 1.6, 2.4], -.03);   // 眼眶
        cy([s * 2, 1.5, 5.4], [s * 5.2, 2.2, 4.4], [.16, .1], .8);                        // 蝶骨大翼斜線
        el([s * 3.05, -2.9, 5.1], [1.75, 2.1, 1.85], .5, { bone: 1, hollow: .9 }); el([s * 3.05, -2.9, 5.1], [1.55, 1.9, 1.65], -.17);   // 上頜竇
        el([s * 1.15, 2.9, 7.9], [1.05, 1, .6], .5, { bone: 1, hollow: .86 }); el([s * 1.15, 2.9, 7.9], [.92, .86, .5], -.2);   // 額竇
        for (let k = 0; k < 4; k++) el([s * .75, .5 - (k % 2) * .8, 6.6 - k * .9], [.42, .42, .5], -.17);   // 篩竇
        el([s * .75, -.7, 2.6], [.8, .75, .95], .4, { bone: 1, hollow: .86 }); el([s * .75, -.7, 2.6], [.68, .64, .8], -.17);   // 蝶竇
        el([s * .7, -2.6, 6.2], [.6, 1.9, 2.6], -.15); cy([s * 1.4, -4, 6], [s * 1.5, .3, 6.6], [.12, .5], .5);   // 鼻腔
        el([s * 4.7, -1.8, 6.1], [1.1, .85, .9], .4, { bone: 1 });                       // 顴骨體
        let z = null; for (const p of [[5.4, -1.9, 5.4], [6.5, -1.6, 3.8], [6.9, -1.3, 2], [6.6, -.9, .2]]) { const q = [s * p[0], p[1], p[2]]; if (z) cy(z, q, [.42, .2], .6); z = q; }   // 顴弓
        cy([s * 5.2, .3, 6.4], [s * 4.9, -1.6, 6.2], .35, .5);
      });
      cy([0, -4.4, 6.4], [0, .6, 6.8], [.08, 1.8], .5); cy([-2.6, -4.9, 5], [2.6, -4.9, 5], [2.4, .22], .35, { ref: [0, 0, 1] });   // 鼻中隔、硬腭
      cy([0, 1.4, 8.7], [0, -.8, 10], [.7, .16], .4);                                   // 鼻骨
    }
    let q = null;
    for (let k = 0; k <= 12; k++) {
      const a = (k / 12 * 2 - 1) * 1.45, p = H([5.4 * Math.sin(a), 149.6 + (1 - Math.cos(a)) * 1.6, 2 + 6.8 * Math.cos(a)]);
      if (q) cyl(q, p, [1.35, .6], .55, { bone: 1, hollow: .6 }); q = p;
    }
    both(s => cyl(H([5.4 * s, 150.6, 2.6]), H([5.6 * s, 156, .6]), [1.4, .5], .5, { bone: 1, hollow: .6, ref: [0, 0, 1] }));
    for (let k = -4; k <= 4; k++) both(s => E(H([k * .95, 152.6 + s * .75, 8.2 - k * k * .14]), [.42, .8, .4], 1.1, { bone: 1, ...hr }));

    // 脊椎
    const vert = (y, w, h, d, z, tilt, tp) => {
      const R = p => add(rx(p, tilt), [0, y, z]), a = R([0, -h / 2, 0]), b = R([0, h / 2, 0]);
      cyl(a, b, [w, d], .17, B);
      cyl(R([0, h / 2 - .14, 0]), R([0, h / 2, 0]), [w, d], .5, { bone: 1 }); cyl(R([0, -h / 2, 0]), R([0, -h / 2 + .14, 0]), [w, d], .5, { bone: 1 });
      both(s => {
        cyl(R([s * w * .62, h * .12, -d]), R([s * w * .66, h * .1, -d - 1.6]), [.5, .42], .4, { bone: 1, hollow: .6 });
        cyl(R([s * w * .6, h * .1, -d - 1.2]), R([s * (w + tp), h * .16, -d - 1.8]), [.55, .4], .22, { bone: 1, hollow: .5 });
      });
      cyl(R([0, 0, -d - 1.6]), R([0, -h * .55, -d - 4.2]), [.4, .75], .3, { bone: 1, hollow: .6 });
    };
    for (let i = 2; i <= 7; i++) vert(C(i), 1.25 + i * .05, 1.22, .85, -1 - Math.pow((i - 4) / 3, 2) * .8 - .4, 17 * D, .8);
    for (let i = 1; i <= 12; i++) vert(T(i), 1.45 + i * .06, 1.72, 1.35 + i * .03, -3.6 - Math.sin(i / 12 * Math.PI) * 1.4, (i < 4 ? 10 : i > 9 ? -4 : 0) * D, 1.5);
    for (let i = 1; i <= 5; i++) vert(L(i), 2.25 + i * .06, 2.55, 1.7, -3 + Math.sin(i / 5 * Math.PI) * 1.3, (i - 3) * 4 * D, 2.1);

    // 肋骨
    const W = [5.6, 8.2, 10.2, 11.6, 12.6, 13.3, 13.8, 14, 13.9, 13.4, 12.4, 11], DP = [5.2, 7, 8.2, 9, 9.4, 9.6, 9.6, 9.4, 9.2, 9, 8.6, 8.2];
    const DR = [3.5, 5.5, 7, 8.2, 9.3, 10.2, 11.4, 12.8, 14.4, 15.8, 14, 8], END = [150, 150, 148, 145, 142, 138, 134, 128, 122, 115, 88, 55];
    for (let i = 0; i < 12; i++) both(s => {
      let a = null; const n = 22, st = 14;
      for (let k = 0; k <= n; k++) {
        const f = (st + (END[i] - st) * k / n) * D;
        const p = [s * W[i] * Math.sin(f), T(i + 1) + .7 - DR[i] * (1 - Math.cos(f)) / 1.75 + br * 1.1 * (1 - Math.cos(f)) / 2, -.3 - DP[i] * Math.cos(f) * (Math.cos(f) > 0 ? .92 : 1)];
        if (a) cyl(a, p, [.72, .34], .62, { bone: 1, hollow: .66, ref: [0, 1, 0] }); a = p;
      }
    });
    cyl([0, 136, 7.4], [0, 119, 9.6], [1.7, .5], .14, { bone: 1, hollow: .6, ref: [1, 0, 0] });

    // 鎖骨、肩胛骨、肱骨
    const fwd = o.fwd ?? o.arms === 'hips';   // 肩膀向前時肩胛骨離開肺野
    both(s => {
      if (o.detail === 'shoulder') { shoulder(s); return; }
      const arm = armOf(s);
      const c = [[1.8, 135.2, 6.6], [5.5, 136, 7], [9.5, 137.2, 4.8], [13, 138, 2.6], [16, 137.6, .6]];
      for (let k = 0; k < 4; k++) cyl(m(c[k], s), m(c[k + 1], s), [.62, .55], .55, { bone: 1, hollow: .66 });
      const ce = fwd ? [15.2, 127, -4] : [10.2, 127, -8], an = (fwd ? 62 : 24) * D * s;
      E(m(ce, s), [4.6, 7.6, .45], .3, { bone: 1, rot: a => ry(rz(a, -10 * D * s), an) });
      const rim = [[-3.6, 6], [-2.4, -7], [3.6, 4.6], [-3.6, 6]].map(p => add(m(ce, s), ry(rz([p[0] * s, p[1], 0], -10 * D * s), an)));
      for (let k = 0; k < 3; k++) cyl(rim[k], rim[k + 1], .38, .5, { bone: 1, hollow: .5 });
      const sh = m(arm[0], s), el = m(arm[1], s), wr = m(arm[2], s);
      E(sh, [2.5, 2.5, 2.5], .24, { bone: 1, hollow: .9 }); cyl(sh, el, 1.15, .5, B); if (arm === arm0) cyl(el, wr, .75, .5, B);
    });

    function shoulder(s) {
      E([s * 13.2, 127, -6.6], [5.8, 10, 5.2], sm, S);                                  // 肩胛部肌肉
      const cy = (a, b, r, mu, x = {}) => cyl(m(a, s), m(b, s), r, mu, { bone: 1, ...x }), el = (c, r, mu, x = {}) => E(m(c, s), r, mu, { bone: 1, ...x }), an = SCAP * D;
      const bl = (u, y, n = 0) => [11.7 + u * Math.cos(an) + n * -Math.sin(an), y, -8.4 + u * Math.sin(an) + n * Math.cos(an)];   // u 沿肩胛骨平面朝外，n 朝前
      const path = (ps, r, mu, x) => { for (let k = 0; k + 1 < ps.length; k++) cy(ps[k], ps[k + 1], r, mu, x); };
      const cl = [[1.8, 135.2, 6.6], [5.5, 136, 7], [9.5, 137.2, 4.8], [13.4, 138, .4], [17.2, 137.2, -3.6]]; path(cl, [.62, .55], .55, { hollow: .66 });
      const cv = y => -.75 * Math.sin(Math.max(0, Math.min(1, (y - 120.5) / 13)) * Math.PI);   // 體部往後微凸
      const med = [bl(-3.6, 134), bl(-4.1, 131, cv(131)), bl(-4.2, 128, cv(128)), bl(-3.6, 124.5, cv(124.5)), bl(-2.6, 121)], lat = [bl(-2.6, 121), bl(-.4, 124, cv(124)), bl(1.8, 126.8, cv(126.8)), bl(4, 129.6)], sup = [bl(-3.6, 134), bl(1.2, 134.4), bl(3.4, 133.4)];
      path(med, .42, .5); path(lat, [.62, .6], .8, { hollow: .55 }); path(sup, .28, .6, { hollow: .5 });
      for (let k = 0; k < 9; k++) { const y = 122.4 + k * 1.35, a = y < 129 ? -2.6 - 1.6 * (y - 121) / 8 : -4.2 + .6 * (y - 129) / 5, b = y < 129.6 ? -2.6 + 6.6 * (y - 121) / 8.6 : 4; cy(bl(a, y, cv(y)), bl(b, y, cv(y)), [.7, .2], .2, { ref: [0, 1, 0] }); }   // 肩胛骨體
      cy(bl(4, 129.4), bl(4.8, 133), [.55, .9], .4, { hollow: .7 }); E(m(bl(5.1, 131.2), s), [.35, 1.9, 1.3], .5, { bone: 1, rot: a => ry(a, -an * s) });   // 關節盂
      path([bl(-3.8, 131.8, -.6), bl(1, 133.6, -2.6), bl(4.6, 135.4, -3.8), bl(7.4, 136.6, -3.2)], [.75, .3], .75, { hollow: .5 }); path([bl(7.4, 136.6, -3.2), bl(8.4, 136.8, -1), bl(7.4, 136.8, 1)], [.45, .9], .75, { hollow: .6 });   // 肩胛棘與肩峰
      path([bl(3.6, 133.4, .3), bl(3.4, 134.8, 2), bl(4.6, 134.2, 4), bl(5.6, 133, 5)], .6, .95, { hollow: .6 });   // 喙突
      const c = bl(7.5, 131.3), hr = (o.hum ?? 0) * 75 * D, t = (x, y, z) => [c[0] + x * Math.cos(hr) - z * Math.sin(hr) * -1, c[1] + y, c[2] - x * Math.sin(hr) + z * Math.cos(hr)];   // hum 1 外轉、0 自然、-1 內轉
      const ha = (.5 * 75) * D, w = (x, y, z) => t(x * Math.cos(ha) + z * Math.sin(-ha), y, x * Math.sin(ha) + z * Math.cos(ha));
      E(m(c, s), [2.35, 2.35, 2.35], .3, { bone: 1, hollow: .88 }); E(m(w(1.9, .1, .3), s), [1.15, 1.7, 1.3], .26, { bone: 1 }); E(m(w(.4, -.3, 2), s), [.75, 1.1, .8], .4, { bone: 1 });   // 肱骨頭、大結節、小結節
      const sh = [c[0] + 1.3, 128.6, c[2] + .1], e2 = [22.5, 108, -2]; flare((x, y, z) => [s * x, y, z], [[c[0] + .5, 131, c[2], 2.3, 2.1], [c[0] + 1.2, 128.4, c[2], 1.5, 1.4], [c[0] + 1.9, 125, c[2], 1.18, 1.15]], .36, { bone: 1, hollow: .78 }); cy([c[0] + 1.9, 125, c[2]], e2, 1.15, .5, { hollow: .72 }); cy(e2, [23, 84, 2], .75, .5, { hollow: .72 });
    }

    // 骨盆與股骨
    both(s => {
      E([s * 8.6, 95.6, -1.6], [6.2, 7.4, .75], .22, { bone: 1, rot: a => ry(a, -s * 38 * D) });
      let a = null;
      for (let k = 0; k <= 12; k++) {             // 髂嵴
        const f = (-15 + k * 16) * D, p = add([s * 8.6, 95.6, -1.6], ry([s * 6.2 * Math.cos(f), 7.3 * Math.sin(f), 0], -s * 38 * D));
        if (a) cyl(a, p, .55, .5, { bone: 1, hollow: .5 }); a = p;
      }
      if (o.detail === 'pelvis') { hip(s); } else {
      E([s * 9, 89.9, .3], [3.1, 3.1, 3.1], .5, { bone: 1, hollow: .9 }); E([s * 9, 89.7, .3], [2.4, 2.4, 2.4], .3, { bone: 1, hollow: .85 });
      cyl([s * 9, 89.7, .3], [s * 13.4, 85.9, -.6], 1.6, .4, B); E([s * 14.4, 85.9, -1], [1.8, 2.7, 1.9], .26, { bone: 1 });
      cyl([s * 13.6, 85.5, -.6], o.detail === 'knee' ? [s * 9.8, 56, 0] : m(leg[1], s), 1.5, .6, B); }
      lower(s);
      if (o.detail === 'pelvis') {
        const F = (x, y, z) => [s * x, y, z];
        flare(F, [[8.4, 91, .8, 1.9, 1.3], [5.4, 88.8, 3, .95, .8], [2.4, 88, 4.3, .8, .7], [1, 87, 4.5, 1.1, .9]], .5, { bone: 1, hollow: .7 }); flare(F, [[1.1, 85.8, 4.4, 1, .8], [2.4, 83.4, 3, .6, .55], [4.4, 81.4, 1, .75, .7], [6, 81.2, -.6, 1.3, 1.1]], .5, { bone: 1, hollow: .7 });
        flare(F, [[6, 81.2, -.6, 1.4, 1.1], [7, 84, -1.2, 1.2, 1.1], [8, 88, -1.6, 1.7, 1.3], [8.8, 92.5, -1.4, 3, 1]], .36, { bone: 1, hollow: .75 });
        flare(F, [[8.6, 92.5, -1, 2.6, .9], [6.6, 96, -3, 2, .9], [4.6, 99, -5, 2.2, .8]], .3, { bone: 1, hollow: .7 });
      } else {
      cyl([s * 7, 89.1, 2.4], [s * .7, 87.4, 4.6], [1, .7], .45, { bone: 1, hollow: .6 }); cyl([s * .9, 86.1, 4.4], [s * 5.4, 80.9, .4], [.8, .6], .45, { bone: 1, hollow: .6 });
      cyl([s * 7.6, 87.9, -1], [s * 5.6, 80.7, -.4], [1.2, 1], .4, { bone: 1, hollow: .6 }); } E([s * .95, 86.7, 4.4], [.75, 2, .9], .4, { bone: 1 });
    });
    /* 股骨近端：繞股骨頭到膝的軸旋轉。內轉 15 度時股骨頸與片匣平行，小轉子藏在骨幹後面 */
    function hip(s) {
      const a = toe - 15 * D, R = (x, y, z) => { const c = Math.cos(a), n = Math.sin(a); return [s * (9 + x * c - z * n), y, .3 + x * n + z * c]; }, cy = (p, q, r, mu, x) => cyl(R(...p), R(...q), r, mu, { bone: 1, ...x });
      E([s * 9, 89.9, .3], [3.1, 3.1, 3.1], .5, { bone: 1, hollow: .9 }); E(R(0, 89.7, 0), [2.4, 2.4, 2.4], .3, { bone: 1, hollow: .85 });
      flare(R, [[.8, 89.1, 0, 2, 1.8], [2.6, 87.6, 0, 1.45, 1.3], [4.9, 85.4, 0, 2.2, 1.6]], .42, { bone: 1, hollow: .78 }); E(R(5.5, 86.4, -.3), [1.5, 2.5, 1.7], .3, { bone: 1 }); cy([4.4, 87.6, -1], [3.6, 82.9, -1.5], .4, .4, {});
      E(R(3.9, 82.4, -1.9), [.95, 1.3, 1], .62, { bone: 1 });                         // 小轉子：後內側
      flare(R, [[5, 86.4, 0, 2.3, 1.7], [4.7, 82.6, 0, 1.75, 1.6], [4.4, 79, 0, 1.5, 1.5]], .55, B); cyl(R(4.4, 79, 0), m(leg[1], s), 1.5, .6, B);
    }
    /* 膝、小腿與踝。各關節繞肢體長軸旋轉 */
    function lower(s) {
      if (o.legs === 'sit') { cyl(m(leg[1], s), m(leg[2], s), 1.3, .5, B); return; }
      if (o.detail !== 'knee' && o.detail !== 'ankle') return;
      const at = (cx, cz) => (x, y, z) => { const c = Math.cos(toe), n = Math.sin(toe); return [s * (cx + x * c - z * n), y, cz + x * n + z * c]; };   // x 朝外側，z 朝前
      const K = at(9.5, 0), A = at(9, -2), kc = (p, q, r, mu, x = {}) => cyl(K(...p), K(...q), r, mu, { bone: 1, ...x }), ac = (p, q, r, mu, x = {}) => cyl(A(...p), A(...q), r, mu, { bone: 1, ...x });
      const sph = (F, c, r, mu, x = {}) => E(F(...c), r, mu, { bone: 1, rot: a => ry(a, -s * toe), ...x });
      // 膝：關節面在 y = 46.3
      flare(K, [[.3, 56, 0, 1.55, 1.5], [.1, 53, 0, 1.95, 1.7], [0, 49.6, -.2, 3.9, 2.3], [0, 48, -.3, 3.85, 2.3]], .36, { bone: 1, hollow: .86 });
      for (const x of [-2, 2]) { sph(K, [x * .98, 48.7, -.7], [1.95, 2.2, 2.7], .1); sph(K, [x * .98, 48.7, -.7], [1.95, 2.2, 2.7], .32, { hollow: .94 }); }
      flare(K, [[0, 45.8, -.4, 3.85, 2.4], [0, 44.4, -.4, 3.7, 2.4], [0, 41.6, -.1, 2.1, 2], [0, 38, .1, 1.5, 1.5]], .4, { bone: 1, hollow: .84 }); for (const x of [-2, 2]) kc([x - 1.7, 45.85 + (x > 0 ? .05 : 0), -.4], [x + 1.6, 45.75, -.4], [.12, 2.1], .7, { ref: [0, 1, 0] });
      kc([-.45, 45.8, -.3], [-.4, 46.5, -.3], .28, .8); kc([.45, 45.8, -.3], [.4, 46.4, -.3], .28, .8);   // 髁間隆起
      sph(K, [0, 49.6, 3.2], [2.1, 2.2, .95], .24, { hollow: .85 });   // 髕骨
      sph(K, [3.35, 43.9, -2.2], [1.05, 1.15, 1.1], .4, { hollow: .8 }); 
      cyl(K(0, 38, .1), A(0, 17, 0), [1.5, 1.45], .75, B); cyl(K(3.3, 43, -2.2), A(2.35, 13.5, -.75), .62, .8, { bone: 1, hollow: .5 });
      // 踝：脛距關節在 y = 9.4；外踝比內踝偏後，所以要內轉約 17 度，兩側間隙才會打開
      flare(A, [[0, 17, 0, 1.45, 1.4], [0, 13, 0, 1.75, 1.6], [0, 10.2, 0, 2.15, 1.9]], .5, { bone: 1, hollow: .82 }); ac([-2, 10, 0], [2, 10, 0], [.16, 1.8], .85, { ref: [0, 1, 0] });
      flare(A, [[-1.8, 11, .5, .8, 1], [-2.1, 9.2, .55, .6, .85], [-2.25, 7.7, .6, .35, .5]], .6, { bone: 1, hollow: .5 }); flare(A, [[2.35, 13.5, -.75, .62, .7], [2.45, 9.8, -.75, .75, .85], [2.5, 7.8, -.8, .68, .85], [2.55, 6.7, -.8, .35, .5]], .65, { bone: 1, hollow: .5 });
      const f = (o.dors ? 0 : 25) * D, T = (x, y, z) => A(x, 8.4 + y * Math.cos(f) - z * Math.sin(f), y * Math.sin(f) + z * Math.cos(f)), tc = (p, q, r, mu, x = {}) => cyl(T(...p), T(...q), r, mu, { bone: 1, ...x });
      const M = 17 * D, MX = (x, y, z) => T(x * Math.cos(M) + z * Math.sin(M), y, -x * Math.sin(M) + z * Math.cos(M));   // 距骨滑車與踝穴同向
      cyl(MX(-1.25, 0, 0), MX(1.4, 0, 0), [1.25, 1.9], .36, { bone: 1, hollow: .85, ref: [0, 1, 0] });
      tc([0, -1.6, -3.6], [.3, -1.8, 3.4], [1.5, 1.2], .32, { hollow: .85 });
      for (let k = 0; k < 5; k++) tc([-1.6 + k * .85, -1.9, 3.6], [-2.6 + k * 1.4, -3, 11.5], [.7, .6], .4, { hollow: .7 });
      cyl(T(0, -1.6, -4), T(0, -2.4, 13), [3.6, 2.6], sm, S);
    }
    if (o.hand) hand();
    function hand() {
      const s = o.hand.side, q = (...p) => handAt(o, p), cy = (a, b, r, mu, x = {}) => cyl(q(...a), q(...b), r, mu, { bone: 1, ...x }), rf = { ref: sub(q(0, 1, 0), q(0, 0, 0)) };
      const el = (c, r, mu, x = {}) => E(q(...c), r, mu, { rot: a => sub(handAt(o, a), o.hand.w), ...x }), sp = o.hand.spread ? 1 : .35;
      cyl(q(0, 0, -26), q(0, 0, -1), [2.2, 2.9], sm, { ...S, ...rf }); el([0, -.1, 4.6], [4.1, 1.35, 5.6], sm, S);
      cy([1.1, 0, -24], [1.15, 0, -7], .68, .7, { hollow: .55 }); cy([-1.3, 0, -25], [-1.55, 0, -2.6], .5, .7, { hollow: .55 });   // 橈骨、尺骨
      flare((x, y, z) => q(x, z, y), [[1.1, -7.2, 0, .68, .68], [1.15, -4, 0, 1, .85], [1.2, -.9, 0, 1.6, .95]], .5, { bone: 1, hollow: .8, ref: sub(q(1, 0, 0), q(0, 0, 0)) }); cy([1.2, 0, -.95], [1.2, 0, -.7], [1.5, .9], .4, { ref: sub(q(1, 0, 0), q(0, 0, 0)) }); el([2.35, 0, -.15], [.38, .45, .65], .55, { bone: 1 }); el([-1.6, 0, -1.7], [.8, .75, .95], .45, { bone: 1, hollow: .8 }); cy([-2.1, 0, -1.2], [-2.2, 0, -.5], .22, .8);
      for (const [x, z, a, b] of [[1.6, .75, .78, .68], [.35, .55, .72, .72], [-.75, .75, .66, .62], [-1.05, 1, .42, .42], [1.95, 2.05, .62, .58], [1.05, 2, .52, .55], [.15, 1.95, .7, .95], [-1.15, 2.05, .74, .82]]) { el([x, 0, z], [a * 1.08, .7, b * 1.08], .3, { bone: 1 }); el([x, 0, z], [a * 1.08, .7, b * 1.08], .5, { bone: 1, hollow: .86 }); }
      const F = [[1.25, 3, 8.9, .115, [4.1, 2.4, 1.7]], [.1, 3.1, 8.6, .02, [4.5, 2.9, 1.8]], [-.95, 3, 7.9, -.07, [4.2, 2.7, 1.8]], [-1.9, 2.9, 7.2, -.16, [3.3, 2, 1.6]]];
      for (const [x, z0, z1, an, ph] of F) {
        let a = an * (z1 - z0) / 1.6, p = [x + a * 1.1, 0, z1]; cy([x, 0, z0], p, .43, .85, { hollow: .5 }); el(p, [.6, .6, .5], .5, { bone: 1, hollow: .7 }); let c = [p[0], 0, z1 + .7];
        const f = an * 1.6 * sp, d = [Math.sin(f), Math.cos(f)]; for (let k = 0; k < 3; k++) { const l = ph[k], e = [c[0] + d[0] * l, 0, c[2] + d[1] * l], w = .42 - k * .07; cy(c, e, w, .8, { hollow: .45 }); for (const g of [c, e]) el(g, [w + .15, .42, .26], .4, { bone: 1 }); c = [e[0] + d[0] * .22, 0, e[2] + d[1] * .22]; }
        cyl(q(p[0], -.1, z1 - 1), q(c[0] + d[0] * .3, -.1, c[2] + d[1] * .3), [.85, .8], sm, { ...S, ...rf }); el([c[0] + d[0] * .3, -.1, c[2] + d[1] * .3], [.85, .8, .85], sm, S);
      }
      const th = [[2.2, .1, 2.9], [4, -.3, 6.2], [5.1, -.4, 9], [5.7, -.4, 11.1]]; for (let k = 0; k < 3; k++) { const a = th[k], b = th[k + 1], g = sub(b, a), e = add(a, mul(g, .94)); cy(a, e, .5 - k * .06, .8, { hollow: .45 }); for (const c of [a, e]) el(c, [.6 - k * .06, .5, .32], .4, { bone: 1 }); }
      cyl(q(2, 0, 2.6), q(6, -.4, 11.8), [1.15, 1], sm, { ...S, ...rf });
    }
    E([0, 91.6, -5.2], [4.9, 5.4, 1.7], .2, { bone: 1, rot: a => rx(a, 25 * D) });
    for (let k = 0; k < 4; k++) both(s => E([s * (2.3 - k * .25), 94 - k * 2, -4.6 - k * .5], [.55, .5, 1.6], -.2));
    cyl([0, 88, -7.2], [0, 85.6, -5.6], [.8, .5], .3, { bone: 1 });

    // 肺、橫膈、縱膈
    const dt = 119.8 - 6.6 * br, lung = (.125 + .025 * br);
    // 肺：肋骨籠內側的橢球，扣掉縱膈與左右橫膈，所以不會超出肋骨
    const CG = { c: [0, 117, -.2], r: [13.1, 20.6, 8.7] };
    E(CG.c, CG.r, -lung, { lung: [
      { t: 'e', c: [0, 119, -5], ax: [[2.3, 0, 0], [0, 34, 0], [0, 0, 3.6]] },
      { t: 'e', c: [.3, 113, 2], ax: [[3.7, 0, 0], [0, 27, 0], [0, 0, 4.6]] },
      ...[1, -1].map(s => ({ t: 'e', c: [s * 7, dt + (s < 0 ? .7 : -.7) - 15, .4], ax: [[7.4, 0, 0], [0, 15, 0], [0, 0, 9.8]] }))] });
    E([2.6, 117.4 - br, 3], [6.3, 6.6, 4.9], .17, { rot: a => rz(a, -32 * D) });
    E([-1.6, 119.5, 1], [3.2, 6, 3.6], .1); E([1.9, 130, -1.5], [2, 2.1, 3], .13); E([0, 128, 1], [2.9, 8, 3], .06);
    cyl([0, 150, 1.2], [0, 128.4, -.6], [.85, .8], -.18); cyl([0, 128.6, -.6], [-3.4, 125.4, -.8], .65, -.16); cyl([0, 128.6, -.6], [4, 124.6, -.8], .6, -.16);
    let sd = 7; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    both(s => {
      const grow = (p, d, r, n) => {
        const e = add(p, mul(d, 2.2 + rnd() * 1.6)); if (((e[0] - CG.c[0]) / CG.r[0]) ** 2 + ((e[1] - CG.c[1]) / CG.r[1]) ** 2 + ((e[2] - CG.c[2]) / CG.r[2]) ** 2 > .86 || Math.abs(e[0]) < 2 || e[1] < dt - 1) return;
        cyl(p, e, r, .17); if (n) for (let k = 0; k < 2; k++) grow(e, norm(add(d, [(rnd() - .4) * 1.1 * s, (rnd() - .5) * 1.3, (rnd() - .5) * 1.1])), r * .74, n - 1);
      };
      for (let k = 0; k < 9; k++) { const a = (-80 + k * 20) * D; grow([s * 2.8, 124.4 + rnd(), -.5], norm([s * Math.cos(a), Math.sin(a), (rnd() - .5) * 1.2]), .52, 4); }
      E([s * 3.6, 124.2, -.4], [1.5, 2.4, 1.6], .12);
    });

    // 腹部
    const du = (br - .2) * -2.2;
    E([-7, 108.6 + du, 1], [8, 6.6, 8], .035); E([9, 111 + du, -3], [3.4, 5.4, 3.6], .03);
    both(s => { E([s * 6, 108.6 + du + s * .8, -4.6], [2.9, 5.4, 2.4], .05, { rot: a => rz(a, s * 14 * D) }); cyl([s * 3.2, 112, -4], [s * 7, 90, .6], [2.2, 2.2], .045); });
    E([0, 88, 3], [4.6, 3.4, 3.6], .03);
    E([6, 113 + du, 4], [3.4, 1.9, 2.6], -.16);
    [[-11, 104], [-11.3, 101], [-11, 98], [-10, 95], [-7, 107.4], [-3.6, 105.6], [0, 105], [3.6, 105.8], [7.2, 107.6], [11.6, 105], [12, 101.6], [12, 98], [10.6, 94.4], [4, 91], [1.4, 89.6], [2, 99], [-3, 98.4]].forEach((p, k) =>
      E([p[0], p[1], 3 + rnd() * 3], [1.5 + rnd() * .7, 1.2 + rnd() * .6, 1.4], -.13));

    items(); return P;
    // 沒取下的物品
    function items() {
    // 體內植入物：節律器、右側人工髖關節、腰椎骨釘
    const chain = (L, w) => { for (let i = 1; i < L.length; i++) cyl(L[i - 1], L[i], w, 9, { metal: 1 }); };
    if (o.imp === 'pacer') { E([10.2, 130, 8.6], [2.5, 2.1, .45], 6, { metal: 1 }); E([9.4, 132.2, 8.6], [1.3, .7, .4], 4, { metal: 1 }); chain([[8.8, 132.8, 8.4], [7.6, 135, 6], [5, 135.6, 3.4], [2, 134.4, 2], [-.6, 132, 1.4], [-2.2, 128.6, 1], [-2.7, 124.5, .8], [-2.3, 120.5, 1], [-.6, 117, 2.2], [2, 115, 3.6], [4.8, 114, 4.8]], .13); }
    if (o.imp === 'hip') { const f = limbs(o, -1).sfem, h = p => { const q = f(p); return [-q[0], q[1], q[2]]; }; E(h([8.7, 88.6, -1.3]), [2.5, 2.5, 2.5], 1.6, { metal: 1 }); E(h([8.9, 88.3, -1.3]), [1.6, 1.6, 1.6], 5, { metal: 1 }); cyl(h([9.2, 88, -1.4]), h([12, 83.6, -1.4]), .75, 6, { metal: 1 }); const st = [[12, 83.8, -1.4, 1.15], [11.9, 80, -.7, .95], [11.5, 75, .2, .75], [11.1, 69, .6, .6], [10.9, 65.5, .7, .45]]; for (let i = 1; i < st.length; i++) for (let k = 0; k < 14; k++) { const t = k / 14, p = st[i - 1].map((v, j) => v + (st[i][j] - v) * t); E(h(p.slice(0, 3)), [p[3], .7, p[3]], 2.2, { metal: 1 }); } }
    if (o.imp === 'screw') both(s => { for (const [y, x] of [[107.4, 2.3], [104, 2.4], [100.6, 2.6]]) { cyl([s * (x + .5), y, -6.6], [s * (x - 1), y - .1, .6], .3, 7, { metal: 1 }); E([s * (x + .5), y, -6.8], [.6, .6, .6], 6, { metal: 1 }); } cyl([s * 2.8, 108.6, -7.2], [s * 3.1, 99.6, -7.2], .3, 7, { metal: 1 }); });
    if (o.necklace) {
      let a = null;
      for (let k = 0; k <= 44; k++) { const f = k / 44 * 2 * Math.PI, p = [7.2 * Math.sin(f), 137.2 - 4.4 * Math.cos(f) , 1.2 + 8 * Math.cos(f)]; if (a && k % 1 === 0) cyl(a, add(a, mul(sub(p, a), .8)), .13, 9, { metal: 1 }); a = p; }
      E([0, 131.6, 9.9], [.75, 1, .15], 12, { metal: 1 });
    }
    if (o.glasses) { let a; both(s => { a = null; for (let k = 0; k <= 16; k++) { const f = k / 16 * 2 * Math.PI, p = H([s * 3.4 + 2.4 * Math.cos(f), OML + .2 + 1.7 * Math.sin(f), RB ? 12.2 : 10.6]); if (a) cyl(a, p, .11, 7, { metal: 1 }); a = p; } cyl(H([s * 5.8, OML + .6, 10.4]), H([s * 7.6, OML + .4, -.6]), .11, 6, { metal: 1 }); }); cyl(H([-1, OML + .5, 10.7]), H([1, OML + .5, 10.7]), .11, 7, { metal: 1 }); }
    if (o.watch && o.hand) { let a = null; for (let k = 0; k <= 18; k++) { const f = k / 18 * 2 * Math.PI, p = handAt(o, [3.3 * Math.cos(f), 2.4 * Math.sin(f), -4.4]); if (a) cyl(a, p, [.12, .5], 6, { metal: 1, ref: [1, 0, 0] }); a = p; } const c = handAt(o, [0, 2.6, -4.4]); cyl(c, handAt(o, [0, 3.1, -4.4]), 1.5, 8, { metal: 1 }); a = null; for (let k = 0; k <= 10; k++) { const f = k / 10 * 2 * Math.PI, p = handAt(o, [-2 + 1 * Math.cos(f), Math.sin(f), 10.4]); if (a) cyl(a, p, .14, 10, { metal: 1 }); a = p; } }
    if (o.belt) {
      E([0, 97, 11.6], [2.2, 1.6, .2], 7, { metal: 1 }); E([0, 93, 11.6], [.7, .7, .2], 8, { metal: 1 });
      E([10.5, 90, 10], [1.5, 1.5, .3], 7, { metal: 1 }); cyl([10.5, 91, 10], [12.5, 94.6, 9.6], [.5, .15], 7, { metal: 1 });
    }
    }
  }

  /* ---------- 真實人體網格（body.js） ---------- */
  let BD = null;
  function body() {
    if (BD || !root.BODY) return BD;
    const B = root.BODY, bin = atob(B.b), u = new Uint8Array(bin.length); for (let i = 0; i < u.length; i++) u[i] = bin.charCodeAt(i);
    const vi = new Int16Array(u.buffer, 0, B.nv * 3), ix = new Uint16Array(u.buffer, B.nv * 6, B.ni * 3), th = new Uint8Array(u.buffer, B.nv * 6 + B.ni * 6, B.nv), G = {};
    for (const k in B.g) G[k] = B.g[k].map(([v0, nv, f0, nf]) => {
      const p = new Float32Array(nv * 3), n = new Float32Array(nv * 3), f = ix.subarray(f0 * 3, (f0 + nf) * 3); let q = null;
      for (let i = 0; i < nv * 3; i++) p[i] = vi[v0 * 3 + i] / 180;
      let any = 0; for (let i = 0; i < nv; i++) any |= th[v0 + i];
      if (any) {                                      // 皮質骨內面：沿頂點法線往內縮
        for (let t = 0; t < f.length; t += 3) { const a = f[t] * 3, b = f[t + 1] * 3, c = f[t + 2] * 3, ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], wx = p[c] - p[a], wy = p[c + 1] - p[a + 1], wz = p[c + 2] - p[a + 2], nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx; for (const e of [a, b, c]) { n[e] += nx; n[e + 1] += ny; n[e + 2] += nz; } }
        q = new Float32Array(nv * 3); for (let i = 0; i < nv; i++) { const e = i * 3, l = Math.hypot(n[e], n[e + 1], n[e + 2]) || 1, c = th[v0 + i] / 400 / l; for (let d = 0; d < 3; d++) q[e + d] = p[e + d] - n[e + d] * c; }
      }
      return { p, q, f };
    });
    return BD = { G, mk: B.mk };
  }
  /* 封閉網格沿射線的厚度：進出面的距離正負相加 */
  const tmpA = { d: null, c: null };
  function rasterize(P3, F, g, G2, D2, C2, bb, A2) {
    const { src, nx, ny } = g, { nrm, dist, du, dv, uu, vv, p0 } = G2, nv = P3.length / 3, X = new Float32Array(nv), Y = new Float32Array(nv), K = new Float32Array(nv);
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, zmin = 1e9;
    for (let i = 0; i < nv; i++) { const a = P3[i * 3] - src[0], b = P3[i * 3 + 1] - src[1], c = P3[i * 3 + 2] - src[2], z = (a * nrm[0] + b * nrm[1] + c * nrm[2]) / dist; K[i] = z; if (z < zmin) zmin = z; const w = 1 / z, hx = src[0] + a * w - p0[0], hy = src[1] + b * w - p0[1], hz = src[2] + c * w - p0[2]; const x = X[i] = (hx * du[0] + hy * du[1] + hz * du[2]) / uu, y = Y[i] = (hx * dv[0] + hy * dv[1] + hz * dv[2]) / vv; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (zmin < .03 || zmin >= 1 || x1 < 0 || y1 < 0 || x0 > nx - 1 || y0 > ny - 1) return false;
    bb[0] = Math.min(bb[0], Math.max(0, Math.floor(x0))); bb[1] = Math.max(bb[1], Math.min(nx - 1, Math.ceil(x1))); bb[2] = Math.min(bb[2], Math.max(0, Math.floor(y0))); bb[3] = Math.max(bb[3], Math.min(ny - 1, Math.ceil(y1)));
    for (let t = 0; t < F.length; t += 3) {
      const a = F[t], b = F[t + 1], c = F[t + 2], ax = X[a], ay = Y[a], bx = X[b], by = Y[b], cx = X[c], cy = Y[c], ar = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay); if (ar === 0) continue;
      const ym = Math.min(ay, by, cy), yM = Math.max(ay, by, cy), xm = Math.min(ax, bx, cx), xM = Math.max(ax, bx, cx); if (xM < 0 || xm > nx - 1) continue;
      const j0 = Math.max(0, Math.ceil(ym)), j1 = Math.min(ny - 1, Math.floor(yM)); if (j0 > j1) continue; const sg = ar > 0 ? 1 : -1;
      const ka = 1 / K[a], kb = 1 / K[b], kc = 1 / K[c], gx = ((kb - ka) * (cy - ay) - (kc - ka) * (by - ay)) / ar, gy = ((kc - ka) * (bx - ax) - (kb - ka) * (cx - ax)) / ar;   // 1/深度 在影像上是線性的
      for (let j = j0; j <= j1; j++) {
        let l = 1e9, r = -1e9;                       // 半開區間，相鄰三角形不會重複或漏掉像素
        const e = (px, py, qx, qy) => { if (py > qy) { let w = px; px = qx; qx = w; w = py; py = qy; qy = w; } if (j >= py && j < qy) { const x = px + (qx - px) * ((j - py) / (qy - py)); if (x < l) l = x; if (x > r) r = x; } };
        e(ax, ay, bx, by); e(bx, by, cx, cy); e(cx, cy, ax, ay); if (r < l) continue;
        const i0 = Math.max(0, Math.ceil(l)), i1 = Math.min(nx - 1, Math.ceil(r) - 1); let k = ka + gx * (i0 - ax) + gy * (j - ay);
        for (let i = i0, o = j * nx + i0; i <= i1; i++, o++, k += gx) { if (A2) { const z = 1 / k; if (z < A2[o]) A2[o] = z; if (z > D2[o]) D2[o] = z; } else { D2[o] += sg / k; C2[o] += sg; } }
      }
    }
    return true;
  }
  const xform = (p, m) => { const o = new Float32Array(p.length); for (let i = 0; i < p.length; i += 3) { const r = m([p[i], p[i + 1], p[i + 2]]); o[i] = r[0]; o[i + 1] = r[1]; o[i + 2] = r[2]; } return o; };

  /* ---------- 真實模型的關節與擺位；座標為左側，右側鏡射 ---------- */
  const J0 = { gh: [15.9, 135.4, -1.2], el: [21.3, 109.2, -2], wr: [25.3, 88.2, 2.7], hip: [8.7, 89.8, -.85], kn: [9.2, 45.9, -.4], an: [9.1, 8.7, -1.2], sc: [1.4, 0, 4.4] };
  const around = (a, b, ang) => { const u = norm(sub(b, a)), c = Math.cos(ang), n = Math.sin(ang); return p => { const v = sub(p, a), k = dot(u, v) * (1 - c), w = cross(u, v); return [a[0] + v[0] * c + w[0] * n + u[0] * k, a[1] + v[1] * c + w[1] * n + u[1] * k, a[2] + v[2] * c + w[2] * n + u[2] * k]; }; };
  const seg = (a0, b0, a, b) => {                      // 把 a0→b0 的肢段搬到 a→b，長度依比例
    const u = norm(sub(b0, a0)), w = norm(sub(b, a)), k = len(sub(b, a)) / len(sub(b0, a0)), x = cross(u, w), sn = len(x), an = Math.atan2(sn, dot(u, w)), R = sn > 1e-5 ? around([0, 0, 0], x, an) : p => p;
    return p => { const v = sub(p, a0), t = dot(v, u); return add(a, R(add(v, mul(u, t * (k - 1))))); };
  };
  const yaw = (c, ang) => p => { const x = p[0] - c[0], z = p[2] - c[2], C = Math.cos(ang), n = Math.sin(ang); return [c[0] + x * C - z * n, p[1], c[2] + x * n + z * C]; };
  const pipe = (...f) => p => f.reduce((q, g) => g ? g(q) : q, p);
  const TOE0 = { pelvis: -6, knee: -3, ankle: 10.6, kneelat: -8, anklelat: 17 };
  const OFFLEG = [[8.7, 89.8, -.85], [9, 71, 39], [9, 41, 62]];      // 側躺時上面那隻腳往前跨，離開照野
  const bend = a => p => { const c = Math.cos(a * D), n = Math.sin(a * D), y = p[1] - 47.9, z = p[2] + 1.3; return [p[0], 47.9 + y * c + z * n - .012 * a, -1.3 - y * -n + z * c - .02 * a]; };   // 屈膝：小腿繞股骨髁中心往後
  const softBend = a => p => { const t = Math.max(0, Math.min(1, (53 - p[1]) / 13)); return bend(a * t * t * (3 - 2 * t))(p); };   // 膝部軟組織平順彎曲
  /* 左側各肢段的轉換函式 */
  function limbs(o, s) {
    const on = !o.side || o.side === s, fwd = o.fwd ?? o.arms === 'hips', pr = (fwd ? 32 : o.arms && o.arms !== 'side' ? 14 : o.near === s ? 13 : 6.5) * D, scap = o.near === s && !fwd ? pipe(yaw([4, 0, 0], pr), yaw([13, 0, -4], -3 * D)) : yaw([4, 0, 0], pr), gh = scap(J0.gh), clav = yaw(J0.sc, pr * .72);
    const hum = around(J0.gh, J0.el, ((on ? o.hum ?? .5 : .5) - .7) * 75 * D * 1), A = ARMS[o.arms] || ARMS.side; let el = add(J0.el, sub(gh, J0.gh)), wr = add(J0.wr, sub(gh, J0.gh));
    if (o.hand && o.hand.side === s) { el = [18, o.hand.w[1] + 1.5, o.hand.w[2] - 25]; wr = [Math.abs(o.hand.w[0]), o.hand.w[1], o.hand.w[2] - 3]; } else if (o.arms && o.arms !== 'side') { el = A[1]; wr = o.wrAt || A[2]; }
    const hu = pipe(hum, seg(J0.gh, J0.el, gh, el)), fo = pipe(p => hum(p), seg(J0.el, hum(J0.wr), el, wr));
    const off = o.lat && !on, L = off ? o.offleg || OFFLEG : LEGS[o.legs] || LEGS.flat, flat = !off && (o.lat || !o.legs || o.legs === 'flat'), rot = ((o.toe ?? 0) + (TOE0[o.detail] ?? 0)) * D * (on || o.detail === 'pelvis' ? 1 : .3), kn = flat ? J0.kn : L[1], an = flat ? J0.an : L[2];
    const wide = o.open && !on ? p => [p[0] + Math.max(0, 88 - p[1]) * .16, p[1], p[2]] : null;
    const fe = pipe(around(J0.hip, J0.kn, rot), flat ? null : seg(J0.hip, J0.kn, J0.hip, kn)), ti = pipe(around(J0.kn, J0.an, rot), flat ? null : seg(J0.kn, J0.an, kn, an), flat && o.kf && on ? bend(o.kf) : null), sb = flat && o.kf && on ? softBend(o.kf) : null, tr = around(J0.kn, J0.an, rot);
    const f = (/^ankle/.test(o.detail) && !o.dors ? 25 : flat ? 12 : 0) * D * (o.dors ? 0 : 1), ft = pipe(p => { const y = p[1] - J0.an[1], z = p[2] - J0.an[2], q = Math.max(0, Math.min(1, (z - 2) / 6)), dx = o.detail === 'ankle' ? -(z - 2) * .24 * q * q * (3 - 2 * q) : 0; return [p[0] + dx, J0.an[1] + y * Math.cos(f) - z * Math.sin(f), J0.an[2] + y * Math.sin(f) + z * Math.cos(f)]; }, ti);
    if (o.shrug) { const up = p => [p[0], p[1] + 3.4, p[2]]; return { scap: pipe(scap, up), clav: pipe(clav, p => [p[0], p[1] + 3.4 * Math.min(1, Math.max(0, (p[0] - 2) / 9)), p[2]]), hum: pipe(hu, up), fore: pipe(fo, up), hnd: pipe(fo, up), fem: fe, tib: ti, foot: ft, sfem: sb ? pipe(fe, sb) : fe, stib: sb ? pipe(tr, sb) : ti, arm: pipe(hu, up) }; }
    return { scap, clav, hum: hu, fore: fo, hnd: fo, fem: pipe(fe, wide), tib: pipe(ti, wide), foot: pipe(ft, wide), sfem: pipe(fe, sb, wide), stib: pipe(sb ? tr : ti, sb, wide), arm: hu };
  }
  function real(B, P, o, h) {
    const { E, cyl, sm, S } = h, br = o.breath ?? .4, put = (k, mu, co, m) => { for (const q of B.G[k] || []) P.push({ t: 'm', soft: k[1] === '_' ? 1 : 0, ...q, mu, co, m }); };
    const rib = p => { const f = (p[2] + 8) / 18; return [p[0] * (1 + .012 * br), p[1] + 1.2 * br * f, p[2] + .5 * br * f]; }, low = p => [p[0], p[1] - 3.2 * br * Math.max(0, Math.min(1, (128 - p[1]) / 14)), p[2]], kd = p => [p[0], p[1] - 2.2 * (br - .2), p[2]], H = p => headTo(p, o);
    const tw = p => { const t = Math.max(0, Math.min(1, (p[1] - 141) / 13)); return t && o.hy ? add(ry(sub(p, [0, 0, -1.6]), o.hy * D * t), [0, 0, -1.6]) : p; };
    put('s_trunk', sm, 0, tw); put('s_head', sm, 0, H);
    put('spine', .085, .34); put('pelv', .075, .42); put('ribs', .08, .36, rib); put('cart', .03, .03, tw);
    put('head', .11, .43, H); put('pet', .3, .5, H); put('teeth', .5, .75, H);
    put('lung' + Math.round(Math.max(0, Math.min(1, br)) * 4), -(.128 + .022 * br)); put('pv', .21, 0, low); put('pvm', .05, 0, low); put('cspi', .13, .48, tw); put('air', -.17); put('bro', -.06); put('aor', .012);
    put('psoas', .014); put('kid', .016, 0, kd); put('spl', .012, 0, kd);
    for (const s of [1, -1]) {
      const k = s > 0 ? 'L' : 'R', T = limbs(o, s), M = f => p => { const q = f([p[0] * s, p[1], p[2]]); return [q[0] * s, q[1], q[2]]; }, own = o.hand && o.hand.side === s;
      put('scap' + k, .07, .42, M(T.scap)); put('clav' + k, .09, .42, M(T.clav)); put('hum' + k, .07, .42, M(T.hum)); put('s_arm' + k, sm, 0, M(T.arm));
      if (own) handReal(s); else { put('fore' + k, .08, .42, M(T.fore)); put('hnd' + k, .09, .42, M(T.fore)); put('s_fore' + k, sm, 0, M(T.fore)); put('s_hnd' + k, sm, 0, M(T.fore)); }
      put('fem' + k, .07, .42, M(T.fem)); put('s_fem' + k, sm, 0, M(T.sfem)); put('tib' + k, .075, .42, M(T.tib)); put('s_tib' + k, sm, 0, M(T.stib)); put('foot' + k, .09, .4, M(T.foot)); put('s_foot' + k, sm, 0, M(T.foot));
    }
    function handReal() {
      const q = p => handAt(o, p), F = B.mk.fingers, rf = sub(q([0, 1, 0]), q([0, 0, 0])), sp = o.hand.spread ? 1.25 : .55; put('hcar', .09, .42, q);
      const cap = (a, b, r0, r1) => { const d = mul(sub(b, a), .5); cyl(q(a), q(b), [(r0 + r1) / 2 * .92, (r0 + r1) / 2], sm, { ...S, ref: rf, g: (r1 - r0) / (r1 + r0) }); E(q(b), [r1, r1, r1], sm, S); };
      F.forEach(([x, y, z, an, l], k) => { const a = an * sp, c = Math.cos(a), n = Math.sin(a), fl = o.hand.fan ? [50, 34, 17, 2][k] * D : 0, fc = Math.cos(fl), fn = Math.sin(fl), m = p => { const py = p[1] * fc - p[2] * fn, pz = p[2] * fc + p[1] * fn; return [x + p[0] * c + pz * n, y + py, z - p[0] * n + pz * c]; }; if (o.hand.fist) {                                // 握拳：三個關節往掌側彎
        const zr = B.G['fg' + k].map(g => { let a = 1e9, b = -1e9; for (let i = 2; i < g.p.length; i += 3) { a = Math.min(a, g.p[i]); b = Math.max(b, g.p[i]); } return [a, b]; }).sort((a, b) => a[0] - b[0]), J = [0, (zr[0][1] + zr[1][0]) / 2, (zr[1][1] + zr[2][0]) / 2], A = [62, 84, 48];
        const cu = p => { let Y = 0, Z = 0, t = 0, i = 0; for (; i < 3; i++) { t += A[i] * D; if (i === 2 || p[2] < J[i + 1]) break; Y -= Math.sin(t) * (J[i + 1] - J[i]); Z += Math.cos(t) * (J[i + 1] - J[i]); } const d = p[2] - J[i]; return [p[0], Y + p[1] * Math.cos(t) - Math.sin(t) * d, Z + p[1] * Math.sin(t) + Math.cos(t) * d]; };
        put('fg' + k, .1, .42, p => q(m(cu(p)))); const g = z => m(cu([0, -.1, z])); cap(g(0), g(J[1] - .01), .95, .88); cap(g(J[1]), g(J[2] - .01), .88, .8); cap(g(J[2]), g(l - .3), .8, .72); return;
      }
      put('fg' + k, .1, .42, p => q(m(p))); cap(m([0, -.1, -1]), m([0, -.1, l * .55]), 1, .88); cap(m([0, -.1, l * .55]), m([0, -.1, l - .3]), .88, .74); });
      cap([2.4, -.2, 2.2], [4.7, -.7, 6.6], 1.55, 1.15); cap([4.7, -.7, 6.6], [6.6, -1.1, 10.8], 1.15, .85);
      const el = (c, r) => E(q(c), r, sm, { ...S, rot: a => sub(q(a), o.hand.w) });
      cyl(q([.1, 0, -26]), q([.1, 0, -8]), [3.4, 4], sm, { ...S, ref: rf, g: -.1 }); cyl(q([.1, 0, -8]), q([.1, 0, -1.5]), [2.45, 3.2], sm, { ...S, ref: rf, g: -.1 });
      el([.05, 0, -1], [2.85, 2.1, 4.5]); el([-.1, 0, 4.4], [4, 1.55, 6.4]); el([-.7, 0, 7.6], [3.95, 1.15, 2.7]); el([1.7, -.5, 3.6], [2.6, 1.6, 3.6]);
    }
    // 咽喉到氣管上段的空氣
    { const a = tw([0, 143, 1.7]), b = tw([0, 148.2, 1.6]), c = tw([0, 153.5, 1.5]); cyl(a, b, [1, .8], -.17); cyl(b, c, [1.1, .6], -.15); }
    // 腹部臟器與腸氣
    const du = (br - .2) * -2.2; let sd = 7; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    E([-6, 109 + du, 1], [7.4, 7.6, 7], .022); E([6, 116.4 - 6.6 * br, 3.6], [3.4, 1.7, 2.8], -.14); E([4.6, 115 - 6.6 * br, 4.4], [2.6, 1.2, 2], -.09);
    [[-9.6, 104], [-9.9, 101], [-9.6, 98], [-9, 95.4], [-7, 108], [-3.6, 106.6], [0, 105.6], [3.6, 106.6], [7.2, 108.6], [10.2, 106], [10.6, 102.4], [10.4, 98.6], [9.4, 95], [5, 91.4], [1.4, 89.8], [2, 99], [-3, 98.4], [4.6, 101.6]].forEach((p, k) => { const n = 2 + (rnd() * 2 | 0); for (let i = 0; i < n; i++) E([p[0] + (rnd() - .5) * 2, p[1] + (rnd() - .5) * 2.2, 3 + rnd() * 3], [.6 + rnd() * 1.1, .45 + rnd() * .8, 1 + rnd() * .6], -.08, { rot: ((q) => a => rz(a, q))(rnd() * 3) }); });
  }

  /* g: {src, p0, du, dv, nx, ny}，皆為身體座標；回傳每個像素的衰減總量 */
  function project(prims, g) {
    const { src, p0, du, dv, nx, ny } = g, N = nx * ny, out = new Float32Array(N);
    const nrm = cross(du, dv), dist = dot(sub(p0, src), nrm), uu = dot(du, du), vv = dot(dv, dv);
    const L0 = new Float32Array(N);
    { const d0 = sub(p0, src); for (let j = 0, k = 0; j < ny; j++) for (let i = 0; i < nx; i++, k++) L0[k] = Math.hypot(d0[0] + du[0] * i + dv[0] * j, d0[1] + du[1] * i + dv[1] * j, d0[2] + du[2] * i + dv[2] * j); }
    const softA = [], softB = []; let D2, C2; const G2 = { nrm, dist, du, dv, uu, vv, p0 };
    let tex = null; const grain = () => { let q = 4321; const t = new Float32Array(N); for (let k = 0; k < N; k++) t[k] = (q = (q * 16807) % 2147483647) / 2147483647 - .5; const a = box(t, nx, ny, 1), b = box(t, nx, ny, 4); for (let k = 0; k < N; k++) t[k] = 1 + .45 * (a[k] - b[k]); return t; };
    const drawMesh = p => {
      D2 = D2 || new Float32Array(N); C2 = C2 || new Int8Array(N); const acc = (q, w, tx) => { const bb = [1e9, -1, 1e9, -1]; if (!rasterize(p.m ? xform(q, p.m) : q, p.f, g, G2, D2, C2, bb)) return; for (let j = bb[2]; j <= bb[3]; j++) { let last = 0; for (let i = bb[0], k = j * nx + i; i <= bb[1]; i++, k++) { const d = D2[k], v = C2[k] ? last : Math.abs(d) < 1e-4 ? 0 : d; last = v; if (v) out[k] += Math.abs(v) * L0[k] * w * (tx ? tx[k] : 1); D2[k] = 0; C2[k] = 0; } } };
      acc(p.p, p.q ? p.co : p.mu); if (p.q) { tex = tex || grain(); acc(p.q, -p.co); acc(p.q, p.mu, tex); }
    };
    const each = (p, cb) => {
      let i0 = 1e9, i1 = -1e9, j0 = 1e9, j1 = -1e9, bad = 0; const G = p.g || 0, wd = 1 + Math.abs(G);
      for (let k = 0; k < 8; k++) {
        const c = add(add(add(p.c, mul(p.ax[0], (k & 1 ? 1 : -1) * wd)), mul(p.ax[1], k & 2 ? 1 : -1)), mul(p.ax[2], (k & 4 ? 1 : -1) * wd)), r = sub(c, src), z = dot(r, nrm);
        if (z / dist < .02) { bad = 1; break; }
        const h = sub(add(src, mul(r, dist / z)), p0), i = dot(h, du) / uu, j = dot(h, dv) / vv;
        i0 = Math.min(i0, i); i1 = Math.max(i1, i); j0 = Math.min(j0, j); j1 = Math.max(j1, j);
      }
      if (bad) { i0 = j0 = 0; i1 = nx; j1 = ny; }
      i0 = Math.max(0, Math.floor(i0)); j0 = Math.max(0, Math.floor(j0)); i1 = Math.min(nx - 1, Math.ceil(i1)); j1 = Math.min(ny - 1, Math.ceil(j1));
      if (i0 > i1 || j0 > j1) return;
      const iv = p.ax.map(a => mul(a, 1 / dot(a, a))), f = v => iv.map(r => dot(r, v)), o = f(sub(src, p.c)), a = f(sub(p0, src)), u = f(du), v = f(dv), e = p.t === 'e';
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const x = a[0] + u[0] * i + v[0] * j, y = a[1] + u[1] * i + v[1] * j, z = a[2] + u[2] * i + v[2] * j;
        const go = r2 => {
          let A, Bq, Cq; if (e) { A = x * x + y * y + z * z; Bq = o[0] * x + o[1] * y + o[2] * z; Cq = o[0] * o[0] + o[1] * o[1] + o[2] * o[2] - r2; }
          else { A = x * x + z * z; Bq = o[0] * x + o[2] * z; Cq = o[0] * o[0] + o[2] * o[2] - r2; }
          if (G) { const w = 1 + G * o[1], g2 = G * G * r2; A -= g2 * y * y; Bq -= r2 * G * y * w; Cq = o[0] * o[0] + o[2] * o[2] - r2 * w * w; if (A <= 0) return 0; }
          const q = Bq * Bq - A * Cq; if (q <= 0) return 0; const s = Math.sqrt(q); t0 = (-Bq - s) / A; t1 = (-Bq + s) / A;
          if (!e) { let a0 = (-1 - o[1]) / y, a1 = (1 - o[1]) / y; if (a0 > a1) { const w = a0; a0 = a1; a1 = w; } if (a0 > t0) t0 = a0; if (a1 < t1) t1 = a1; }
          if (t0 < 0) t0 = 0; if (t1 > 1) t1 = 1; return t1 > t0;
        };
        let t0 = 0, t1 = 0; if (go(1)) { const s0 = t0, s1 = t1; let l = s1 - s0; if (p.hollow && go(p.hollow * p.hollow)) l -= (t1 - t0) * .8; cb(j * nx + i, s0, s1, l); }
      }
    };
    for (const p of prims) {
      if (p.t === 'm' && p.soft) { const a = new Float32Array(N).fill(2), b = new Float32Array(N); if (rasterize(p.m ? xform(p.p, p.m) : p.p, p.f, g, G2, b, null, [1e9, -1, 1e9, -1], a)) { for (let k = 0; k < N; k++) if (b[k] > 1) b[k] = 1; softA.push(a); softB.push(b); } }
      else if (p.t === 'm') drawMesh(p);
      else if (p.soft) { const a = new Float32Array(N).fill(2), b = new Float32Array(N); each(p, (k, x, y) => { a[k] = x; b[k] = y; }); softA.push(a); softB.push(b); }
      else if (p.lung) {
        const cut = p.lung.map(d => { const a = new Float32Array(N).fill(2), b = new Float32Array(N); each(d, (k, x, y) => { a[k] = x; b[k] = y; }); return [a, b]; });
        each(p, (k, x, y) => {                     // 扣掉各段的聯集
          const iv = cut.map(([a, b]) => [Math.max(x, a[k]), Math.min(y, b[k])]).filter(q => q[1] > q[0]).sort((q, w) => q[0] - w[0]); let l = y - x, e = x;
          for (const q of iv) { const f = Math.max(q[0], e); if (q[1] > f) { l -= q[1] - f; e = q[1]; } }
          if (l > 0) out[k] += p.mu * l * L0[k];
        });
      } else each(p, (k, x, y, l) => { out[k] += p.mu * l * L0[k]; });
    }
    const n = softA.length, ia = new Float64Array(n), ib = new Float64Array(n), mu = .19;
    for (let k = 0; k < N; k++) {
      let c = 0;
      for (let s = 0; s < n; s++) { const a = softA[s][k]; if (a < 2) { let q = c++; const b = softB[s][k]; while (q > 0 && ia[q - 1] > a) { ia[q] = ia[q - 1]; ib[q] = ib[q - 1]; q--; } ia[q] = a; ib[q] = b; } }
      let sum = 0, end = -1; for (let s = 0; s < c; s++) { const a = Math.max(ia[s], end); if (ib[s] > a) { sum += ib[s] - a; end = ib[s]; } }
      out[k] = c ? Math.max(.02, out[k] + sum * mu * L0[k]) : Math.max(0, out[k]);
    }
    return out;
  }

  function box(a, w, h, r) {
    const t = new Float32Array(a.length), o = new Float32Array(a.length);
    for (let j = 0; j < h; j++) { let s = 0; const b = j * w; for (let i = -r; i <= r; i++) s += a[b + Math.min(w - 1, Math.max(0, i))]; for (let i = 0; i < w; i++) { t[b + i] = s / (2 * r + 1); s += a[b + Math.min(w - 1, i + r + 1)] - a[b + Math.max(0, i - r)]; } }
    for (let i = 0; i < w; i++) { let s = 0; for (let j = -r; j <= r; j++) s += t[Math.min(h - 1, Math.max(0, j)) * w + i]; for (let j = 0; j < h; j++) { o[j * w + i] = s / (2 * r + 1); s += t[Math.min(h - 1, j + r + 1) * w + i] - t[Math.max(0, j - r) * w + i]; } }
    return o;
  }

  /* 接收器相對劑量：mAs ×(kVp/參考)^4 ×(參考SID/SID)^2；DI = 10·log10(相對劑量) */
  function exposure(e, ref) { const rel = e.mas / ref.mas * Math.pow(e.kvp / ref.kvp, 4) * Math.pow(ref.sid / e.sid, 2); return { rel, DI: 10 * Math.log10(rel) }; }

  /* 線積分轉成顯示灰階；mask 為照野（0 到 1），rel 為相對劑量。
     DR 會自動調整亮度，所以劑量不足表現為雜訊，過量表現為薄的部位飽和。 */
  function develop(att, w, h, mask, pxcm, rel = 1) {
    const sat = rel > 3 ? Math.log(rel / 3) * .9 : 0, v = att.map(x => Math.max(sat, Math.min(x, 9))), bl = box(box(v, w, h, Math.round(2.2 / pxcm)), w, h, Math.round(2.2 / pxcm)), g = new Float32Array(v.length), pick = [];
    for (let k = 0; k < v.length; k++) { g[k] = v[k] - .5 * bl[k]; if (mask[k] > .9 && v[k] > .05 && k % 7 === 0) pick.push(g[k]); }
    pick.sort((a, b) => a - b); const lo = pick[Math.floor(pick.length * .01)] ?? 0, hi = pick[Math.floor(pick.length * .95)] ?? 1, top = Math.max(hi + 1e-3, pick[Math.floor(pick.length * .998)] ?? 1), kn = (top - lo) / ((hi - lo) || 1), out = new Uint8ClampedArray(v.length);
    let sd = 99; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    const f = box(g, w, h, 1);
    for (let k = 0; k < v.length; k++) {
      let x = ((f[k] * .5 + g[k] * .5) - lo) / ((hi - lo) || 1); x = x < 0 ? 0 : kn < 1.15 ? x / kn : x <= 1 ? x * .8 : Math.min(1.08, .8 + .2 * (1 - Math.exp(-2.2 * (x - 1) / (kn - 1))) / .89); if (v[k] <= Math.max(.05, sat)) x = 0;
      x = Math.pow(x, 1.15); out[k] = (8 + 236 * x + (rnd() + rnd() - 1) * Math.min(150, 5.5 * Math.exp(Math.min(v[k], 5) * .22) / Math.sqrt(rel))) * mask[k] + 3;
    }
    return out;
  }
  root.Phantom = { body, limbs, J0, build, mark, handAt, headTo, headRot, SCAP, OML, project, develop, exposure, MARK, ARMS, LEGS, v: { sub, add, mul, dot, cross, norm, len } };
})(typeof window !== 'undefined' ? window : globalThis);
