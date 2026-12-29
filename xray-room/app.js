{
const $ = i => document.getElementById(i), P = window.Phantom, V = P.v, D = Math.PI / 180;
const IRX = -154, TB = 5.5;                         // 立架影像板平面；床面到片匣的距離
const IR = 43;                                     // 影像板固定 43×43，影像範圍由照野決定

/* 各項檢查。標準取自「一般X光攝影擺位教材（初稿）」，需科內核對 */
const GLS = { item: 'glasses', itemZh: '眼鏡', itemRe: /眼鏡|假牙|髮夾|飾品|金屬|耳環/ }, NCK = { item: 'necklace', itemZh: '項鍊', itemRe: /項鍊|飾品|金屬|首飾|脖子|換.{0,4}衣/ };
const SYM = '頭部左右接近對稱，光看影像分不出來。要回頭核對病人的擺位方向，和系統裡的影像方向設定。';
const HND = { item: 'watch', itemZh: '手錶和戒指', itemRe: /手錶|戒指|手環|飾品|金屬/, st: 'table', face: ['sit'], posQ: '請坐在床邊，{側}手放到床上', hand: 1, top: 1, sid: [100, 5], ang: [0, 0] };
const CASES = [
  { id: 'chest', name: 'Chest PA', proj: 'PA', posQ: '請站到架子前，面向板子，胸口貼上去', armQ: '雙手往前伸，握住板子後面的握把', breathQ: '吸一大口氣，憋住', itemRe: /項鍊|飾品|金屬|首飾|脖子|換.{0,4}衣/, part: 'Chest', zh: '立位', ref: { kvp: 120, mas: 2, sid: 180 }, who: '陳志明', sex: '男', dob: [1981, 3, 14], item: 'necklace', itemZh: '項鍊', lay: '胸部', side: 1, clue: '心尖、主動脈弓和胃泡都在病人左側，右側橫膈通常比較高。', ask: /胸|肺/,
    st: 'wall', face: ['front'], arms: ['grip', 'hips'], chin: 1, breath: ['in'], breathZh: '深吸氣後閉氣',
    cr: 'T7', crZh: 'T7（約肩胛骨下角）', sid: [180, 8], ang: [0, 0], need: ['apexL', 'apexR', 'cpL', 'cpR'], needZh: '肺尖到兩側肋膈角' },
  { id: 'kub', name: 'KUB', proj: 'AP', posQ: '請躺到床上，臉朝上', armQ: '手放在身體兩側', breathQ: '吸氣，吐氣，憋住不要呼吸', itemRe: /皮帶|口袋|鑰匙|金屬|換.{0,4}(衣|褲)|脫.{0,3}褲/, part: 'Abdomen', zh: '仰臥', ref: { kvp: 80, mas: 20, sid: 100 }, who: '林美玲', sex: '女', dob: [1994, 7, 22], f: 1, lay: '肚子', side: 1, clue: '肝臟在病人右側，胃泡在左側，右腎通常比左腎低。', ask: /肚|腹|腰|腎|KUB/i, item: 'belt', itemZh: '皮帶與口袋裡的鑰匙',
    st: 'table', face: ['sup'], arms: ['side'], breath: ['out'], breathZh: '吐氣後閉氣',
    cr: 'crest', crZh: '髂嵴高度、身體正中', sid: [100, 5], ang: [0, 0], fmax: [38, 43], fTxt: '左右縮到約 35 cm，貼近身體寬度就好。', need: ['kidL', 'kidR', 'symph'], needZh: '兩側腎臟到恥骨聯合' },
  { id: 'cspine', name: 'C-spine AP axial', proj: 'AP', posQ: '請背對板子站好', armQ: '手放在身體兩側', breathQ: '閉氣，不要吞口水', itemRe: /項鍊|飾品|金屬|首飾|脖子|換.{0,4}衣/, part: 'C-spine', zh: '立位，背對板子', ref: { kvp: 75, mas: 8, sid: 100 }, who: '張文雄', sex: '男', dob: [1968, 5, 9], item: 'necklace', itemZh: '項鍊', lay: '脖子', side: 0, clue: 'C-spine AP 左右幾乎對稱，光看影像分不出來。要回頭核對病人的擺位方向，和系統裡的影像方向設定。', ask: /脖|頸/,
    st: 'wall', face: ['back'], arms: ['side'], chin: 1, breath: ['in', 'out', 'hold'], breathZh: '閉氣、不吞口水',
    cr: 'C4', crZh: 'C4（約甲狀軟骨）', sid: [100, 5], ang: [15, 20], fmax: [26, 32], fTxt: '縮到約 24 × 30 cm，減少甲狀腺和周圍組織的劑量。', need: ['C3', 'T2'], needZh: 'C3 到 T2' },
  { id: 'skap', name: 'Skull AP', part: 'Skull', zh: '立位，背對板子', proj: 'AP', head: 'ap', detail: 'skull', ref: { kvp: 78, mas: 20, sid: 100 }, who: '黃俊傑', sex: '男', dob: [1997, 2, 18], ...GLS, lay: '頭部', side: 0, clue: SYM, ask: /頭|腦/,
    st: 'wall', face: ['back'], posQ: '請背對板子站好', breath: ['in', 'out', 'hold'], breathZh: '閉氣、不要動', breathQ: '閉氣，不要動',
    cr: 'nasion', crZh: 'nasion（鼻根）', sid: [100, 5], ang: [0, 0], fmax: [32, 39], fTxt: '縮到約 28 × 35 cm，四周留一點皮膚邊就好。', need: ['vtx', 'menton', 'latL', 'latR'], needZh: '頭頂到下巴、兩側 parietal bone' },
  { id: 'sklat', name: 'Skull lateral', part: 'Skull', zh: '立位', proj: 'lateral', after: ['skap'], sided: 1, fix: 1, any: 1, head: 'lat', detail: 'skull', ref: { kvp: 75, mas: 12.5, sid: 100 }, who: '黃俊傑', sex: '男', dob: [1997, 2, 18], ...GLS, lay: '頭部', ask: /頭|腦/,
    st: 'wall', face: ['front'], posQ: '身體面向板子，臉轉過去，{側}側的臉貼著板子', breath: ['in', 'out', 'hold'], breathZh: '閉氣、不要動', breathQ: '閉氣，不要動',
    cr: 'latC', crZh: 'EAM 上方約 5 cm', sid: [100, 5], ang: [0, 0], fmax: [33, 31], fTxt: '縮到約 30 × 24 cm，四周留一點皮膚邊就好。', need: ['vtx', 'fore', 'occP', 'base'], needZh: '整個 cranium，前額到枕骨、頭頂到 skull base' },
  { id: 'shap', name: 'Shoulder AP', part: 'Shoulder', zh: '立位', proj: 'AP', sided: 1, detail: 'shoulder', ref: { kvp: 70, mas: 10, sid: 100 }, who: '吳承翰', sex: '男', dob: [2002, 8, 30], ...NCK, lay: '肩膀', ask: /肩/,
    st: 'wall', face: ['back'], posQ: '請背靠著板子站好', breath: ['in', 'out', 'hold'], breathZh: '閉氣', breathQ: '閉氣，不要動',
    cr: 'gh', crZh: 'coracoid process 下約 2.5 cm', sid: [100, 5], ang: [0, 0], fmax: [32, 32], fTxt: '縮到約 24 × 30 cm。', need: ['gh', 'acro', 'clavMid', 'humProx'], needZh: 'acromion、clavicle 外側三分之二和 proximal humerus' },
  { id: 'shy', name: 'Scapular Y view', part: 'Shoulder', zh: '立位', proj: 'PA', sided: 1, detail: 'shoulder', ref: { kvp: 75, mas: 16, sid: 100 }, who: '吳承翰', sex: '男', dob: [2002, 8, 30], ...NCK, lay: '肩膀', ask: /肩/,
    st: 'wall', face: ['front'], posQ: '請面向板子，{側}肩靠著板子，身體斜 50 度', after: ['shap'], obl: [47, 5, 13], breath: ['in', 'out', 'hold'], breathZh: '閉氣', breathQ: '閉氣，不要動',
    cr: 'gh', crZh: 'scapulohumeral joint', sid: [100, 5], ang: [0, 0], fmax: [28, 34], fTxt: '縮到約 20 × 28 cm。', need: ['gh', 'acro', 'scapInf'], needZh: 'acromion 到 scapula 下角' },
  { id: 'abdst', name: 'Abdomen AP standing（含 diaphragm）', part: 'Abdomen', zh: '立位', proj: 'AP', ref: { kvp: 80, mas: 25, sid: 100 }, who: '李國華', sex: '男', dob: [1963, 1, 25], item: 'belt', itemZh: '皮帶與口袋裡的鑰匙', itemRe: /皮帶|口袋|鑰匙|金屬|換.{0,4}(衣|褲)|脫.{0,3}褲/, lay: '肚子', side: 1, clue: '肝臟在病人右側，胃泡在左側。', ask: /肚|腹/,
    st: 'wall', face: ['back'], posQ: '請背靠著板子站好', arms: ['side'], armQ: '手放在身體兩側', breath: ['out'], breathZh: '吐氣後閉氣', breathQ: '吸氣，吐氣，憋住不要呼吸',
    cr: 'abd', crZh: 'iliac crest 上約 5 cm、身體正中', sid: [100, 5], ang: [0, 0], need: ['diaL', 'diaR'], needZh: '兩側 diaphragm（才看得到 free air）' },
  { id: 'pelvis', name: 'Pelvis AP', part: 'Pelvis', zh: '仰臥', proj: 'AP', detail: 'pelvis', ref: { kvp: 80, mas: 16, sid: 100 }, who: '王秀英', sex: '女', dob: [1956, 10, 3], item: 'belt', itemZh: '皮帶與口袋裡的鑰匙', itemRe: /皮帶|口袋|鑰匙|金屬|換.{0,4}(衣|褲)|脫.{0,3}褲/, lay: '骨盆', side: 0, clue: 'Pelvis 左右接近對稱，不能只看影像判斷。要回頭核對病人的擺位方向和系統設定。', ask: /骨盆|髖|屁股/,
    st: 'table', face: ['sup'], posQ: '請躺到床上，臉朝上', toe: [15, 20, 5], toeQ: '兩隻腳往內轉 15 度', toeLo: '股骨頸會縮短，lesser trochanter 會明顯露在內側。', toeHi: '內轉過多。', breath: ['in', 'out', 'hold'], breathZh: '閉氣', breathQ: '閉氣，不要動',
    cr: 'pelvis', crZh: 'ASIS 與 symphysis pubis 的中間', sid: [100, 5], ang: [0, 0], need: ['ilL', 'ilR', 'troL', 'troR'], needZh: '兩側 iliac crest 到 lesser trochanter 下方' },
  { id: 'hand', name: 'Hand PA', part: 'Hand', zh: '坐姿', proj: 'PA', sided: 1, ...HND, ref: { kvp: 55, mas: 2, sid: 100 }, who: '周雅婷', sex: '女', dob: [1979, 6, 11], lay: '手', ask: /手/,
    cr: 'mcp3', crZh: '第三 MCP joint', fmax: [32, 28], fTxt: '縮到比手大一點就好。', need: ['tip3', 'wristB'], needZh: '指尖到 wrist' },
  { id: 'wrist', name: 'Wrist PA', part: 'Wrist', zh: '坐姿', proj: 'PA', sided: 1, ...HND, ref: { kvp: 58, mas: 2.5, sid: 100 }, who: '許家豪', sex: '男', dob: [2007, 4, 5], lay: '手腕', ask: /手|腕/,
    cr: 'carp', crZh: 'midcarpal（腕骨中央）', fmax: [24, 24], fTxt: '縮到約 15 × 15 cm。', need: ['mcD', 'radD'], needZh: 'metacarpal 近端到 distal radius、ulna' },
  { id: 'knee', name: 'Knee AP', part: 'Knee', zh: '仰臥', proj: 'AP', sided: 1, detail: 'knee', ref: { kvp: 65, mas: 5, sid: 100 }, who: '鄭明德', sex: '男', dob: [1960, 9, 17], lay: '膝蓋', ask: /膝|腳|腿/,
    st: 'table', face: ['sup'], posQ: '請躺到床上，臉朝上，腳伸直', toe: [2, 8, 4], toeQ: '{側}腳往內轉 5 度', toeLo: '腿還在外轉，patella 沒有在正中間，fibular head 會和 tibia 重疊太多。', toeHi: '內轉過多，patella 會偏內側。',
    cr: 'knee', crZh: 'knee joint（patella 下緣下約 1 cm）', sid: [100, 5], ang: [-5, 5], fmax: [26, 36], fTxt: '縮到約 18 × 28 cm。', need: ['femD', 'tibP'], needZh: 'distal femur 到 proximal tibia、fibula' },
  { id: 'ankle', name: 'Ankle AP mortise', part: 'Ankle', zh: '坐在床上或仰臥', proj: 'AP', sided: 1, detail: 'ankle', ref: { kvp: 60, mas: 3.2, sid: 100 }, who: '蔡佳穎', sex: '女', dob: [2004, 11, 28], lay: '腳踝', ask: /踝|腳/,
    st: 'table', face: ['sup', 'long'], posQ: '請坐到床上，腳伸直', top: 1, toe: [15, 20, 5], toeQ: '{側}腳連小腿往內轉 15 度', toeLo: 'Fibula 會和 talus 重疊，mortise 打不開。', toeHi: '內轉過多。', dors: 1,
    cr: 'ankle', crZh: '兩側 malleoli 的中間', sid: [100, 5], ang: [0, 0], fmax: [24, 30], fTxt: '縮到約 15 × 22 cm。', need: ['tibD', 'calc'], needZh: 'distal tibia、fibula 到 talus' }
];
{ const m = CASES.find(c => c.id === 'ankle'); CASES.push({ ...m, id: 'ankap', name: 'Ankle AP', toe: [2, 8, 4], toeQ: '{側}腳連小腿往內轉 5 度', toeLo: '腳還在外轉，medial malleolus 和 talus 會重疊。', toeHi: '轉太多會變成 mortise view，這張單要的是 AP。' }); }
/* 側面：和正面是同一位病人，沿用病史與隨身物品 */
const pair = (id, x) => { const b = CASES.find(c => c.id === id); CASES.push({ ...b, proj: 'lateral', after: [id], toe: undefined, hr: undefined, ...x }); };
const ROLL = { roll: 1, face: ['lat'], sided: 1, posQ: '請往{側}邊側躺，{側}腳在下面' };
pair('cspine', { id: 'cslat', name: 'C-spine lateral', detail: 'cslat', zh: '立位，側面靠板', sided: 1, fix: 1, any: 1, st: 'wall', face: ['left', 'right'], posQ: '請側站，{側}肩靠著板子', arms: undefined, shr: 1, ref: { kvp: 75, mas: 10, sid: 180 }, breath: ['out'], breathZh: '吐氣後閉氣，肩膀才會下降', breathQ: '吸氣，吐氣，憋住不要動',
  sid: [180, 8], ang: [0, 0], fmax: [28, 34], fTxt: '縮到約 24 × 30 cm。', need: ['C1', 'T1'], needZh: 'C1 到 C7，最好看得到 T1' });
pair('hand', { id: 'handobl', name: 'Hand PA oblique', proj: 'PA oblique', hr: 45, ref: { kvp: 55, mas: 2.5, sid: 100 } });
pair('wrist', { id: 'wristlat', name: 'Wrist lateral', hr: 90, ref: { kvp: 60, mas: 3.2, sid: 100 } });
pair('knee', { id: 'kneelat', name: 'Knee lateral', detail: 'kneelat', zh: '側躺，患側在下', ...ROLL, kf: [20, 30, 10], ref: { kvp: 65, mas: 4, sid: 100 }, crZh: 'medial epicondyle 下方約 2.5 cm', ang: [5, 10], angWhy: '抵銷 medial condyle 的放大，讓兩側 femoral condyles 重疊', fmax: [28, 36], fTxt: '縮到約 20 × 26 cm。' });
pair('ankle', { id: 'anklelat', after: ['ankap', 'ankle'], name: 'Ankle lateral', detail: 'anklelat', zh: '坐在床上腳往外轉，或側躺', ...ROLL, face: ['lat', 'long'], posQ: '請坐到床上，{側}腳往外轉，腳踝外側貼著床面', ref: { kvp: 58, mas: 2.5, sid: 100 }, cr: 'mal', crZh: 'medial malleolus', fmax: [28, 30], fTxt: '縮到約 22 × 24 cm，包含 calcaneus。' });
/* 模擬考試：七個部位各抽一題，同一題的兩張由同一位病人接著照 */
const SET = [['Skull', [['skap', 'sklat']]], ['C-spine', [['cspine', 'cslat']]], ['Shoulder', [['shap', 'shy']]], ['Chest', [['chest']]], ['Abdomen', [['kub'], ['abdst']]], ['Pelvis', [['pelvis']]], ['Extremity', [['hand', 'handobl'], ['wrist', 'wristlat'], ['knee', 'kneelat'], ['ankap', 'anklelat'], ['ankle', 'anklelat']]]];
const ORDER = [...new Set(SET.flatMap(g => g[1].flat()))].map(id => CASES.findIndex(c => c.id === id));
const idx = id => CASES.findIndex(c => c.id === id);
/* 劑量預設鍵：和控制台一樣按部位選，不用自己調 kVp、mAs */
const PRE = { skull: ['Skull', 78, 20], cspine: ['C-spine', 75, 8], shoulder: ['Shoulder', 70, 10], chest: ['Chest', 120, 2], abd: ['KUB／Abdomen', 80, 20], pelvis: ['Pelvis', 80, 16], ext: ['四肢', 60, 3.2] };
const preOf = c => ({ Skull: 'skull', 'C-spine': 'cspine', Shoulder: 'shoulder', Chest: 'chest', Abdomen: 'abd', Pelvis: 'pelvis' })[c.part] || 'ext';
function usePre(k) { const c = C(), ok = k === preOf(c); S.pre = k; S.kvp = ok ? c.ref.kvp : PRE[k][1]; S.mi = MAS.indexOf(ok ? c.ref.mas : PRE[k][2]); }
/* 情境題：右位心與體內植入物。know 是病人自己知不知道 */
const TRAPS = { chest: ['dextro', 'pacer'], kub: ['screw'], abdst: ['screw'], pelvis: ['hip'] };
const TRAP = {
  dextro: { n: '右位心', yes: '知道，醫生說過我的心臟長在右邊。', no: '我不知道耶，沒有人跟我說過。', doc: '有，這位病人病歷上記載右位心，內臟左右相反。影像方向沒有問題。', old: '一年前的 Chest PA 也是心尖和胃泡在病人右側，R 標在同一邊。', why: 'R 標對了，是病人的內臟左右相反，不能把標示改掉。' },
  pacer: { n: '心臟節律器', yes: '有，我左胸裝過心臟節律器。', no: '我以前好像開過刀，但是不知道裝了什麼。', doc: '有，病歷記載裝過心臟節律器，可以上傳。', old: '半年前的 Chest PA 就看得到左胸的節律器和導線。', why: '節律器在體內拿不下來，不是沒取下的異物，也不用因此重照。' },
  hip: { n: '人工髖關節', yes: '有，我右邊換過人工髖關節。', no: '我以前跌倒開過刀，不知道裡面放了什麼。', doc: '有，病歷記載右側換過人工髖關節，可以上傳。', old: '去年的 Pelvis AP 就看得到右側人工髖關節。', why: '人工關節在體內拿不下來，不是沒取下的異物，也不用因此重照。' },
  screw: { n: '腰椎骨釘', yes: '有，我腰椎開過刀，有打骨釘。', no: '我背後開過刀，但是不知道裡面有放東西。', doc: '有，病歷記載做過腰椎內固定手術，可以上傳。', old: '去年的 KUB 就看得到腰椎骨釘。', why: '骨釘在體內拿不下來，不是沒取下的異物，也不用因此重照。' } };
const trapOf = n => { const id = CASES[n].id, T = TRAPS[id]; return !T || (X ? X.tq !== id : Math.random() >= .3) ? '' : T[Math.floor(Math.random() * T.length)]; };
const MAS = [.5, .63, .8, 1, 1.25, 1.6, 2, 2.5, 3.2, 4, 5, 6.3, 8, 10, 12.5, 16, 20, 25, 32, 40, 50, 63, 80, 100];
const PARK = { wall: { x: 30, y: 140, z: 0 }, table: { x: 95, y: 170, z: 0 } };
const fresh = n => {
  const r = (a, b) => Math.round(a + Math.random() * (b - a));
  const c = CASES[n], sg = Math.random() < .5 ? 1 : -1;
  return { n, v: 10, pre: '', trap: trapOf(n), know: Math.random() < .5 ? 1 : 0, asked: 0, src: 0, ded: {}, nod: 0, hb: 0, hd: c.head ? (r(0, 1) ? 1 : -1) * r(5, 9) : 0, ht: c.head ? (r(0, 1) ? 1 : -1) * r(4, 7) : 0, step: 1, idLate: 0, shots: 0, extra: 0, redo: 0, redoSaid: 0, strap: 0, side: c.sided && !c.fix ? sg : 1, dn: 0, out: 0, fist: 0, ask: 0, kf: 0, shr: c.shr ? 1 : 0, near: 0, obl: 0, toe: c.toe ? r(-20, -12) : 0, dors: 0, hum: 0, hs: 0, hrot: c.hr === 45 ? 15 : 45, spread: 0, top: 0, cz: 0, scale: (/kub|abdst/.test(c.id) ? r(92, 98) : r(94, 104)) / 100, fld: 0, idN: 0, idB: 0, part: 0, partLate: 0, preg: 0, fwd: 0, ph: '', hold: 0, early: 0, sw: 0, item: c.item ? 1 : 0, where: 'away', yaw: r(0, 1) ? 9 : -9, off: r(0, 1) ? 4 : -4,
    arms: 'side', chin: c.head ? r(8, 13) : 0, legs: 'flat', base: 0, ang: 0, x: 150, y: 185, z: r(3, 8), w: 20, h: 20, kvp: 65, mi: 10,
    th: 68, tx: 0, tz: 0, tray: 125, wh: 105 };
};
let X = null, S = fresh(0), tab = 'eq', view = 'all', vis = { ray: 1, mark: 0 };
const C = () => CASES[S.n], LR = s => s > 0 ? '左' : '右', sq = t => t && t.replaceAll('{側}', LR(S.side)), cname = (c = C(), s = S) => (c.sided && !c.fix ? (s.side > 0 ? 'Left ' : 'Right ') : '') + c.name, clay = () => (C().sided && !C().fix ? LR(S.side) : '') + C().lay;
/* 病人都是虛構的；檢查單和病人說的內容用同一份資料 */
const dobTxt = c => `民國 ${c.dob[0] - 1911} 年 ${c.dob[1]} 月 ${c.dob[2]} 日`, female = c => c.sex === '女';
const ageOf = c => { const n = new Date(), [y, m, d] = c.dob; return n.getFullYear() - y - (n.getMonth() + 1 < m || n.getMonth() + 1 === m && n.getDate() < d ? 1 : 0); };
const how = c => c.st === 'wall' ? '站著照' : c.hand ? '坐著照' : c.part === 'Ankle' ? '坐在床上或躺著照' : c.face[0] === 'lat' ? '躺著照（側躺）' : '躺著照';
const at = () => S.where === 'away' ? null : S.where[0] === 'w' ? 'wall' : 'table';

/* ---------- 幾何：影像與評分都用這一組 ---------- */
const irOf = s => s.base ? { c: [IRX, s.wh, 0], u: [0, 0, -1], v: [0, 1, 0], n: [1, 0, 0] } : { c: s.top ? [s.tray, s.th + .8, s.cz] : [s.tray, s.th - TB, 0], u: [0, 0, -1], v: [-1, 0, 0], n: [0, 1, 0] };
const tubeOf = s => { const t = (s.base + s.ang) * D; return { o: [s.x, s.y, s.z], d: [-Math.sin(t), -Math.cos(t), 0], up: [-Math.cos(t), Math.sin(t), 0], side: [0, 0, 1] }; };
const hit = (o, d, ir) => { const k = V.dot(V.sub(ir.c, o), ir.n) / V.dot(d, ir.n); return k > 0 && isFinite(k) ? { k, p: V.add(o, V.mul(d, k)) } : null; };
/* 病人身體座標的三個軸與原點（室內座標） */
function poseOf(s) {
  const wh = s.where, k = s.scale; let y, z, o;
  if (wh[0] === 'w') {
    const f = { 'w-front': [-1, 0, 0], 'w-back': [1, 0, 0], 'w-left': [0, 0, -1], 'w-right': [0, 0, 1] }[wh]; y = [0, 1, 0]; z = f;
    o = [IRX + 4 + (/left|right/.test(wh) ? 21 : 12 + 7 * Math.abs(Math.sin(s.yaw * D)) * (s.near ? 1 : 0)) * k, 0, s.off];
  } else if (wh === 'away') { y = [0, 1, 0]; z = [.3, 0, .95]; o = [-62, 0, -62]; }
  else if (wh === 't-sit') { return { x: [-1, 0, 0], y: [0, 1, 0], z: [0, 0, -1], o: [120 + s.tx, -44 * k, 62 + s.tz], k }; }
  else if (wh === 't-lat') return { x: [0, -s.dn, 0], y: [-1, 0, 0], z: [0, 0, -s.dn], o: [18 + s.tx + 171 * k, s.th + 15.5 * k, s.tz + s.off], k };
  else { y = [-1, 0, 0]; z = [0, wh === 't-pro' ? -1 : 1, 0]; o = [18 + s.tx + 171 * k, s.th + 11.3 * k, s.tz + s.off]; }
  const c = Math.cos(s.yaw * D), n = Math.sin(s.yaw * D), x0 = V.cross(y, z); z = V.norm(V.add(V.mul(z, c), V.mul(x0, n))); const x = V.cross(y, z);
  return { x, y, z, o, k };
}
/* 坐在床上腳伸直：腿的位置和仰臥相同，只有畫面上的上半身坐起來 */
const poseVis = s => { const p = poseOf(s); return s.where === 't-long' ? { ...p, y: [0, 1, 0], z: [1, 0, 0], o: [p.o[0] - 89 * p.k, p.o[1] - 89 * p.k, p.o[2]] } : p; };
const toRoom = (p, b) => V.add(p.o, V.mul(V.add(V.add(V.mul(p.x, b[0]), V.mul(p.y, b[1])), V.mul(p.z, b[2])), p.k));
const toBody = (p, r) => { const d = V.sub(r, p.o); return [V.dot(d, p.x) / p.k, V.dot(d, p.y) / p.k, V.dot(d, p.z) / p.k]; };
const dirBody = (p, d) => [V.dot(d, p.x) / p.k, V.dot(d, p.y) / p.k, V.dot(d, p.z) / p.k];

/* 坐姿時手放在床面上的位置（身體座標） */
function handOpt(s) { if (s.where !== 't-sit' || !s.hs) return undefined; const k = s.scale, lift = 1.5 + (s.top ? 1.4 : .4) + 3.4 * Math.sin(s.hrot * D) + (s.fist && s.hrot < 30 ? .6 : 0); return { side: s.hs, rot: s.hrot, spread: s.spread, fan: s.spread && s.hrot > 60 ? 1 : 0, fist: s.fist ? 1 : 0, w: [s.hs * 14, (s.th + lift) / k + 44, 54 / k] }; }
const bopt = (s, b) => { const c = CASES[s.n]; return { breath: b ?? .4, chin: s.chin, hy: s.hb + s.hd, ht: s.ht, arms: s.arms, fwd: !!s.fwd, legs: s.legs, side: s.where === 't-lat' ? s.dn : s.side, lat: s.where === 't-lat' ? 1 : 0, kf: s.where === 't-lat' ? s.kf : 0, shrug: s.shr, near: s.near, detail: c.detail, toe: s.out ? s.toe - 90 : s.toe, open: s.out, dors: s.dors, hum: s.hum, hand: handOpt(s), imp: s.trap, ...(c.item ? { [c.item]: s.item } : {}) }; };

/* ---------- 3D X 光室 ---------- */
const T = THREE, R = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: false }), sc = new T.Scene(), cam = new T.PerspectiveCamera(38, 1, 2, 2000);
R.shadowMap.enabled = true; R.setPixelRatio(Math.min(2, devicePixelRatio)); $('room').prepend(R.domElement); $('load').remove(); R.domElement.setAttribute('aria-label', '3D X 光室，可拖曳旋轉視角');
sc.background = new T.Color('#cfe0d8');
const M = (c, o = {}) => new T.MeshStandardMaterial({ color: c, roughness: .75, ...o });
const mWhite = M('#f3f5f2'), mGrey = M('#a9b5b2'), mDark = M('#2c4744'), mAcc = M('#ff7a5c'), mSkin = M('#dba585'), mGown = M('#7fb3cf'), mHair = M('#2f2622'), mPanel = M('#38504d'), mPad = M('#48706b');
const mesh = (g, m, x, y, z, par = sc) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; par.add(o); return o; };
const bx = (w, h, d, m, x, y, z, par) => mesh(new T.BoxGeometry(w, h, d), m, x, y, z, par);
sc.add(new T.HemisphereLight('#ffffff', '#8fb0a5', 1.7)); const sun = new T.DirectionalLight('#fff6e6', 1.25); sun.position.set(160, 330, 220); sc.add(sun);
bx(480, 2, 340, M('#7fa79b'), 45, -1, -10).castShadow = false;
bx(480, 270, 4, M('#dbe8e1'), 45, 135, -172).castShadow = false; bx(4, 270, 340, M('#cddfd6'), -192, 135, -10).castShadow = false;
bx(480, 12, 5, M('#5b8b7f'), 45, 6, -170).castShadow = false;
bx(90, 66, 2, M('#8fc4d0', { roughness: .2 }), 205, 145, -169); bx(98, 74, 1, mGrey, 205, 145, -170);
// 立式攝影架
bx(12, 210, 16, mGrey, -180, 105, 0); bx(44, 4, 60, mDark, -170, 2, 0);
const STY = -21, wallB = new T.Group(); sc.add(wallB); bx(16, 54, 54, mWhite, -160.5, 0, 0, wallB); bx(1, 47, 47, mPanel, -152, 0, 0, wallB); bx(.4, 47, .7, mWhite, -151.4, 0, 0, wallB); bx(.4, .7, 47, mWhite, -151.4, 0, 0, wallB);
for (const s of [1, -1]) { for (const y of [-1, -19]) { bx(6, 2, 2, mGrey, -171, y, s * 24, wallB); bx(2, 2, 8, mGrey, -173, y, s * 28, wallB); } mesh(new T.CylinderGeometry(1.6, 1.6, 20, 16), mAcc, -173, -10, s * 32, wallB); bx(3, 6, 2, mDark, -156, STY, s * 28, wallB); }
// 床台：床面浮動，片匣托盤在床面下沿長軸移動
const base = new T.Group(), topG = new T.Group(), trayG = new T.Group(); sc.add(base, topG, trayG);
bx(120, 40, 46, mWhite, 110, 20, 0); const col = bx(100, 40, 40, mGrey, 110, 40, 0);
bx(214, 3, 74, mWhite, 110, -1.5, 0, topG); bx(200, .6, 56, mPad, 110, .1, 0, topG); bx(200, .3, .5, mWhite, 110, .45, 0, topG);
bx(56, 3, 54, mDark, 0, -TB - 2, 0, trayG); bx(4, 2, 26, mGrey, 0, -TB - 1.4, 40, trayG); bx(12, 3, 9, mAcc, 0, -TB - 1, 56, trayG); bx(.7, .3, 9, mWhite, 0, -TB + .6, 56, trayG); bx(.7, 3, .3, mWhite, 0, -TB - 1, 60.6, trayG);   // 托盤把手，白線是片匣中心
const slab = bx(43, 1.4, 43, mDark, 0, 0, 0); slab.userData.drag = 'cas'; const stool = new T.Group(); sc.add(stool); mesh(new T.CylinderGeometry(17, 17, 4, 28), mPad, 120, 32, 62, stool); mesh(new T.CylinderGeometry(3, 12, 30, 20), mGrey, 120, 15, 62, stool);
bx(.5, .1, 42, mWhite, 0, .75, 0, slab); bx(42, .1, .5, mWhite, 0, .75, 0, slab);
for (const k of [1, -1]) { bx(.4, .7, 3.2, mAcc, -152.4, 0, k * 25.3, wallB); bx(.4, 3.2, .7, mAcc, -152.4, k * 25.3, 0, wallB); }   // 立架外框的中心刻度
/* 管球的紅色定位線：落在托盤把手或立架外框上，用來對片匣中心 */
const mLas = new T.MeshBasicMaterial({ color: '#ff2a1a' }), las = [0, 1, 2].map(() => { const m = bx(1, 1, 1, mLas, 0, 0, 0); m.castShadow = m.receiveShadow = false; return m; });
function placeLaser(a, tb) {
  const put = (i, x, y, z, w, h, d) => { las[i].visible = true; las[i].position.set(x, y, z); las[i].scale.set(w, h, d); }; las.forEach(m => { m.visible = false; });
  if (S.base) { if (tb.d[0] > -.2) return; const y = tb.o[1] + tb.d[1] / tb.d[0] * (-151.3 - tb.o[0]); if (Math.abs(y - a.wh) < 27) put(0, -151.2, y, 0, .3, .4, 54); return; }
  if (S.top || tb.d[1] > -.2) return; const at = y => tb.o[0] + tb.d[0] / tb.d[1] * (y - tb.o[1]), x = at(a.th), q = at(a.th - TB);
  if (x > a.tx + 3 && x < a.tx + 217) { put(0, x, a.th + .5, a.tz, .4, .2, 74); put(1, x, a.th - 1.5, a.tz + 37.1, .4, 3, .2); }
  if (Math.abs(q - a.tray) < 6) put(2, q, a.th - TB + .7, 56, .4, .3, 9.2);
}
const casM = new T.MeshBasicMaterial({ color: '#ff7a5c', transparent: true, opacity: .45, depthTest: false }), cas = mesh(new T.PlaneGeometry(1, 1), casM, 0, 0, 0); cas.castShadow = false; cas.renderOrder = 5;
const casE = new T.LineSegments(new T.EdgesGeometry(new T.PlaneGeometry(1, 1)), new T.LineBasicMaterial({ color: '#c93c1c', depthTest: false })); casE.renderOrder = 6; cas.add(casE);
const casX = new T.Group(), mX = new T.MeshBasicMaterial({ color: '#ffffff', depthTest: false, transparent: true }); cas.add(casX); for (const [w, h] of [[1, .012], [.012, 1]]) { const m = mesh(new T.PlaneGeometry(w, h), mX, 0, 0, 0, casX); m.castShadow = false; m.renderOrder = 7; } { const m = mesh(new T.RingGeometry(.05, .062, 40), mX, 0, 0, 0, casX); m.castShadow = false; m.renderOrder = 7; }   // 片匣中心十字線
// 管球
const grp = (par = sc) => { const g = new T.Group(); par.add(g); return g; }, cy = (r, h, m, x, y, z, par, n = 28) => mesh(new T.CylinderGeometry(r, r, h, n), m, x, y, z, par);
const mShell = M('#f6f8f5', { roughness: .32 }), mTrim = M('#c3cdca', { roughness: .4, metalness: .25 }), mSteel = M('#8f9d9a', { roughness: .3, metalness: .6 }), mBlack = M('#1c2827', { roughness: .5 }), mLed = M('#4fd39a', { emissive: '#1f9a64' }), mCable = M('#2a3836', { roughness: .9 });
function outline(pts) { const sh = new T.Shape(), n = pts.length; pts.forEach((p, i) => { const a = pts[(i + n - 1) % n], b = pts[(i + 1) % n], to = (q, r) => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]), k = Math.min(r, l / 2) / l; return [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k]; }, u = to(a, p[2]), v = to(b, p[2]); i ? sh.lineTo(...u) : sh.moveTo(...u); sh.quadraticCurveTo(p[0], p[1], ...v); }); sh.closePath(); return sh; }
const rect = (w, h, r) => outline([[-w / 2, -h / 2, r], [w / 2, -h / 2, r], [w / 2, h / 2, r], [-w / 2, h / 2, r]]);
const ext = (sh, d, bev, m, x, y, z, par) => { const g = new T.ExtrudeGeometry(sh, { depth: d - 2 * bev, bevelEnabled: bev > 0, bevelSize: bev, bevelThickness: bev, bevelOffset: -bev, bevelSegments: 4, curveSegments: 8 }); g.translate(0, 0, bev - d / 2); return mesh(g, m, x, y, z, par); };
const rb = (w, h, d, r, m, x, y, z, par) => ext(rect(w, h, r * 1.6), d, r, m, x, y, z, par);
const along = (o, ax) => { if (ax === 'x') o.rotation.y = Math.PI / 2; else if (ax === 'y') o.rotation.x = -Math.PI / 2; return o; };
const pipe = (pts, r, m, par, seg = 40, closed = false) => mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p)), closed, 'catmullrom', .35), seg, r, 10, closed), m, 0, 0, 0, par);
const pic = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; };
// 管球頭：原點是焦點，-Y 是射束方向，+Z 朝操作者
const head = grp(), dial = grp(head);
{
  ext(outline([[-20, -1, 6], [-13, -2.5, 4], [13, -2.5, 4], [20, -1, 6], [20, 17, 9], [-20, 17, 9]]), 21, 3.2, mShell, 0, 0, 0, head);
  for (const k of [1, -1]) { const x = (r, h, m, d) => { const c = cy(r, h, m, k * d, 8, 0, head); c.rotation.z = Math.PI / 2; }; x(7.4, 2, mPanel, 20.2); x(6.4, 3, mTrim, 21.6); x(2.6, 1, mPanel, 23.4); }
  bx(40.2, .5, 21.2, mTrim, 0, 2.2, 0, head).scale.set(.985, 1, .985); for (let i = 0; i < 6; i++) bx(1, .4, 9, mPanel, -7.5 + i * 3, 17, 0, head);
  dial.position.set(0, 8.6, 10.6); const t = pic(256, 256, (g, w) => { const c = w / 2; g.fillStyle = '#1c2827'; g.beginPath(); g.arc(c, c, c, 0, 7); g.fill(); g.translate(c, c); g.textAlign = 'center'; for (let a = -90; a <= 90; a += 5) { g.save(); g.rotate(a * D); g.fillStyle = a % 45 ? '#9fc4ba' : '#fff'; g.fillRect(-1.5, 88, 3, a % 15 ? 14 : 24); if (a % 45 === 0) { g.font = '700 26px Arial'; g.translate(0, 70); g.rotate(-a * D); g.fillText(Math.abs(a), 0, 9); } g.restore(); } });
  mesh(new T.CircleGeometry(6.8, 40), new T.MeshStandardMaterial({ map: t, roughness: .4 }), 0, 0, .1, dial); mesh(new T.TorusGeometry(6.9, .55, 8, 40), mTrim, 0, 0, 0, dial); dial.nd = grp(dial); bx(.5, 6, .3, mAcc, 0, -2.6, .5, dial.nd); const q = cy(.9, .8, mAcc, 0, 0, .5, dial.nd); q.rotation.x = Math.PI / 2;
  const co = grp(head); head.co = co; along(ext(rect(12, 12, 2), 3, .4, mPanel, 0, -3.6, 0, co), 'y'); along(ext(rect(19, 18, 2.6), 8.4, 1, mShell, 0, -8.8, 0, co), 'y'); along(ext(rect(17.6, 16.6, 1.6), 1.3, .3, mPanel, 0, -13.4, 0, co), 'y'); const wn = mesh(new T.PlaneGeometry(11, 11), M('#ffe9a8', { emissive: '#5a4a12', roughness: .2 }), 0, -14.1, 0, co); wn.rotation.x = Math.PI / 2; head.wn = wn;
  rb(16, 6.4, .8, .3, mTrim, 0, -8.8, 9.1, co); for (const k of [1, -1]) { const a = cy(1.9, 2.4, mBlack, k * 5, -8.8, 10.4, co); a.rotation.x = Math.PI / 2; bx(.4, 1.8, .3, mShell, k * 5, -8.2, 11.7, co); } const b = cy(1.1, .8, mAcc, 0, -8.8, 9.8, co); b.rotation.x = Math.PI / 2;   // 兩個照野旋鈕與光照野鈕
  for (const k of [1, -1]) { bx(3.4, 2.6, 6, mShell, k * 17, 1, 8, head); pipe([[k * 17, 1.6, 12], [k * 17.6, 1.8, 17], [k * 18, -.6, 19], [k * 18, -10, 19], [k * 17.6, -12.6, 17], [k * 17, -12.4, 13], [k * 17, -10, 11.4], [k * 17, -1, 11.4]], 1.25, mShell, head, 60, true); for (const y of [-3.4, -7]) { const g = cy(.75, .5, mLed, k * 18, y, 20.2, head); g.rotation.x = Math.PI / 2; } }
}
{ ext(rect(17, 15, 4), 6, 1.4, mShell, 0, 8, -12.5, head); }
// 落地立柱：沿地面與天花板軌道前後移動，橫臂伸縮
const COLZ = -66, mast = grp(), carr = grp(), arm = grp(); mast.position.z = carr.position.z = COLZ;
bx(440, 2.4, 9, mTrim, 45, 1.2, COLZ); bx(440, .8, 2, mBlack, 45, 2.6, COLZ); bx(440, 5, 7, mGrey, 45, 262, COLZ).castShadow = false;
rb(46, 9, 24, 2.5, mShell, 0, 7.5, 0, mast); for (const k of [1, -1]) { const w = cy(3, 3, mBlack, k * 15, 4, 12.6, mast); w.rotation.x = Math.PI / 2; }
along(ext(rect(17, 15, 2.6), 236, .4, mShell, 0, 129, 0, mast), 'y'); bx(5.6, 226, .5, mBlack, 0, 128, 7.6, mast); for (const k of [1, -1]) bx(1, 226, .9, mSteel, k * 3.6, 128, 7.8, mast); rb(26, 7, 20, 2, mTrim, 0, 250, 0, mast); bx(8, 10, 8, mGrey, 0, 256, 0, mast);
along(ext(rect(25, 23, 4), 26, 1.6, mShell, 0, 0, 0, carr), 'y'); along(ext(rect(25.6, 23.6, 4), 2, .4, mAcc, 0, -7, 0, carr), 'y'); for (const k of [1, -1]) { const w = cy(4, 3, mBlack, k * 13.6, 2, 0, carr); w.rotation.z = Math.PI / 2; const q = cy(2.6, 1, mTrim, k * 15.4, 2, 0, carr); q.rotation.z = Math.PI / 2; }
const arm1 = ext(rect(12, 11, 3), 1, 0, mShell, 0, 0, 0, arm), arm2 = ext(rect(9, 8, 2.4), 1, 0, mTrim, 0, 0, 0, arm), pivot = grp(arm); { const a = cy(7.6, 4, mPanel, 0, 0, 0, pivot); a.rotation.x = Math.PI / 2; const b = cy(8, 1, mAcc, 0, 0, -1.4, pivot); b.rotation.x = Math.PI / 2; }
let hv = grp(), hvK = '';
function placeTube(a, t) {   // a：目前位置，t：管球轉角
  mast.position.x = carr.position.x = arm.position.x = a.x; carr.position.y = arm.position.y = a.y + 8 * Math.cos(t); const ex = a.x + 8 * Math.sin(t), z0 = COLZ + 10, z1 = a.z - 17; carr.position.x = mast.position.x = arm.position.x = ex; const L = z1 - z0;
  arm1.scale.z = Math.max(1, L * .55); arm1.position.z = z0 + L * .275; arm2.scale.z = Math.max(1, L); arm2.position.z = z0 + L / 2; pivot.position.z = z1; dial.nd.rotation.z = t;
  const k = [a.x, a.y, a.z, t * 20].map(v => v.toFixed(1)).join(); if (k === hvK) return; hvK = k; hv.children.forEach(m => m.geometry.dispose()); sc.remove(hv); hv = grp();
  const P3 = (x, y, z) => [a.x + x * Math.cos(t) + y * Math.sin(t), a.y - x * Math.sin(t) + y * Math.cos(t), a.z + z], top = Math.min(238, a.y + 42);
  for (const i of [1, -1]) { const p = P3(i * 13, 15, -5), q = P3(i * 14, 21, -12), e = [ex + i * 11, top, COLZ + 4], m = V.add(V.mul(V.add(q, e), .5), [0, -6, 0]); pipe([p, q, m, e, [ex + i * 10.4, Math.max(a.y + 12, top - 14), COLZ]], 1.05, mCable, hv, 36).castShadow = false; }
}
const grip = mesh(new T.BoxGeometry(22, 16, 22), new T.MeshBasicMaterial({ visible: false }), 0, -10, 0, head);   // 準直儀的拖動範圍
head.traverse(o => { o.castShadow = false; });
const cv = document.createElement('canvas'); cv.width = cv.height = 512; const cx = cv.getContext('2d'), ltx = new T.CanvasTexture(cv);
const lamp = new T.SpotLight('#ffe28a', 4.5, 420, 32 * D, 0, 0); lamp.castShadow = true; lamp.shadow.mapSize.set(1024, 1024); lamp.shadow.camera.near = 16; lamp.shadow.bias = -.002; lamp.map = ltx; sc.add(lamp, lamp.target);
function field(w, h, sid) {                          // 光照野：黃光矩形加十字線
  const f = 256 / (Math.tan(32 * D) * sid), a = w / 2 * f, b = h / 2 * f; cx.fillStyle = '#000'; cx.fillRect(0, 0, 512, 512); cx.fillStyle = '#fff'; cx.fillRect(256 - a, 256 - b, 2 * a, 2 * b);
  cx.fillStyle = '#300'; cx.fillRect(256 - a, 254.5, 2 * a, 3); cx.fillRect(254.5, 256 - b, 3, 2 * b); ltx.needsUpdate = true;
}
const line = (c, d) => { const l = new T.Line(new T.BufferGeometry().setFromPoints([new T.Vector3(), new T.Vector3()]), new T.LineBasicMaterial({ color: c, depthTest: d })); l.renderOrder = 9; l.frustumCulled = false; sc.add(l); return l; };
const ray = line('#e0311a', false), hitDot = mesh(new T.SphereGeometry(1.3, 16, 12), new T.MeshBasicMaterial({ color: '#e0311a', depthTest: false }), 0, 0, 0); hitDot.castShadow = false; hitDot.renderOrder = 9;

// 病人：外形用與假體相同的身體座標
const pt = new T.Group(), headG = new T.Group(); pt.matrixAutoUpdate = false; sc.add(pt); headG.position.set(0, 152, -1); pt.add(headG);
/* 病人外形：真實人體表面，依各肢段的權重跟著擺位變形（與成像用同一組關節） */
const SK = (() => {
  const K = window.SKIN, b = atob(K.b), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i);
  const P0 = new Int16Array(u.buffer, 0, K.nv * 3), F = new Uint16Array(u.buffer.slice(K.nv * 6, K.nv * 6 + K.ni * 6)), Wt = new Uint8Array(u.buffer, K.nv * 6 + K.ni * 6), mt = { skin: mSkin, ear: mSkin, cloth: mGown, hair: mHair, hairf: mHair, brow: mHair, lip: M('#b9705f') }, out = [];
  for (const [n, [v0, nv, f0, nf]] of Object.entries(K.g)) {
    const p0 = new Float32Array(nv * 3); for (let i = 0; i < nv * 3; i++) p0[i] = P0[v0 * 3 + i] / 180;
    const g = new T.BufferGeometry(), at = new T.BufferAttribute(p0.slice(), 3); at.setUsage(T.DynamicDrawUsage); g.setAttribute('position', at); g.setIndex(new T.BufferAttribute(F.slice(f0 * 3, (f0 + nf) * 3), 1)); g.computeVertexNormals();
    const m = mesh(g, mt[n], 0, 0, 0, pt); m.frustumCulled = false; out.push({ n, m, p0, pm: p0, w: Wt.subarray(v0 * 6, (v0 + nv) * 6), cur: at.array, to: p0.slice() });
  }
  for (const e of out) e.pf = femme(e);
  return out;
})();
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
let sexNow = -1; const mLip = SK.find(e => e.n === 'lip').m.material;
function setSex(f) { if (f === sexNow) return; sexNow = f; for (const e of SK) { e.p0 = f ? e.pf : e.pm; if (e.n === 'hair') e.m.visible = !f; if (e.n === 'hairf') e.m.visible = !!f; } mLip.color.set(f ? '#c4575a' : '#b9705f'); skKey = ''; }
mGown.side = T.DoubleSide;
const HJ = [0, 3.6, 6.2], HA = [58, 78, 42];
/* 把靜止姿勢的手搬到床面上；握拳時手指往掌側彎 */
function handSkin(o) {
  const H = SKIN.hand; return p => {
    const v = V.sub(p, H.org); let x = V.dot(v, H.r), y = V.dot(v, H.d), z = V.dot(v, H.t);
    { const K = o.hand.fist ? [-.171, 1, .137, -.195] : o.hand.rot > 20 ? [.035, 1.118, .341, .035] : [-.073, 1.116, -.259, .162], w = Math.max(0, Math.min(1, z / 3)), c = Math.cos(K[0] * w), n = Math.sin(K[0] * w), x1 = x * c - z * n, z1 = (x * n + z * c) * (1 + (K[1] - 1) * w); x = x1 + K[2] * w; z = z1; const t = Math.max(0, Math.min(1, (x - 3) / 1.5)) * w; if (t) { const a = K[3] * t, dx = x - 2.4, dz = z - 1.5; x = 2.4 + dx * Math.cos(a) + dz * Math.sin(a); z = 1.5 - dx * Math.sin(a) + dz * Math.cos(a); } }
    const q = z - 8.7;
    if (q > 0 && x < 3.4) { if (o.hand.spread && !o.hand.fan) x += (x - .1) * q * .035; y += q * .1;
      if (o.hand.fist) { let Y = 0, Z = 0, t = 0, i = 0; for (; i < 3; i++) { t += HA[i] * D; if (i === 2 || q < HJ[i + 1]) break; Y -= Math.sin(t) * (HJ[i + 1] - HJ[i]); Z += Math.cos(t) * (HJ[i + 1] - HJ[i]); } const e = q - HJ[i]; const y0 = y; y = Y + y0 * Math.cos(t) - Math.sin(t) * e; z = 8.7 + Z + y0 * Math.sin(t) + Math.cos(t) * e; }
      else if (o.hand.fan) { const a = Math.max(0, Math.min(1, (x + 2.6) / 4.6)) * 48 * D, y0 = y; y = y0 * Math.cos(a) - q * Math.sin(a); z = 8.7 + q * Math.cos(a) + y0 * Math.sin(a); } }
    return P.handAt(o, [x, y, z]); };
}
let skKey = '', skN = 0;
function poseSkin(s, grip) {
  setSex(female(CASES[s.n]) ? 1 : 0);
  const lo = s.where === 't-long', o = { ...bopt(s), legs: lo ? 'long' : s.legs, side: s.where === 't-lat' ? s.dn : s.side, open: 0, offleg: [[8.7, 89.8, -.85], [-6, 74, 37.5], [-9.5, 37, 31]] }; if (grip) o.wrAt = grip;
  const key = JSON.stringify(o); if (key !== skKey) {
    const first = !skKey; skKey = key; skN = first || still ? 1 : 16; const T0 = [p => p, p => P.headTo(p, o)];
    for (const sd of [1, -1]) { const L = P.limbs(o, sd), M1 = f => p => { const q = f([p[0] * sd, p[1], p[2]]); return [q[0] * sd, q[1], q[2]]; }, own = o.hand && o.hand.side === sd, hs = own ? handSkin(o) : 0; T0.push(M1(L.hum), M1(L.fore), own ? p => hs([p[0] * sd, p[1], p[2]]) : M1(L.hnd), M1(L.sfem), M1(L.stib), M1(L.foot)); }
    for (const e of SK) for (let i = 0, n = e.p0.length / 3; i < n; i++) { const p = [e.p0[i * 3], e.p0[i * 3 + 1], e.p0[i * 3 + 2]]; let x = 0, y = 0, z = 0; for (let j = 0; j < 3; j++) { const w = e.w[i * 6 + 3 + j] / 255; if (w > .004) { const q = T0[e.w[i * 6 + j]](p); x += q[0] * w; y += q[1] * w; z += q[2] * w; } } e.to[i * 3] = x; e.to[i * 3 + 1] = y; e.to[i * 3 + 2] = z; }
  }
  if (skN) { const k = 1 / Math.min(skN, 5); skN--; for (const e of SK) { const a = e.cur, b = e.to, f = skN ? k : 1; for (let i = 0; i < a.length; i++) a[i] += (b[i] - a[i]) * f; e.m.geometry.attributes.position.needsUpdate = true; e.m.geometry.computeVertexNormals(); e.m.geometry.boundingSphere = null; e.m.geometry.boundingBox = null; } }
}
const palm = new T.Group(); palm.matrixAutoUpdate = false; pt.add(palm);
const glass = new T.Group(); headG.add(glass); for (const q of [1, -1]) { mesh(new T.TorusGeometry(2.3, .22, 8, 24), mDark, q * 3.1, 3.9, 12.4, glass).rotation.y = q * .18; bx(.3, .3, 11, mDark, q * 6.6, 4.6, 6.8, glass).rotation.y = q * -.16; } bx(1.8, .3, .3, mDark, 0, 4.5, 12.8, glass);
for (const q of [1, -1]) { const w = mesh(new T.SphereGeometry(1, 20, 14), M('#f4efe8', { roughness: .3 }), q * 3.05, 3.15, 9.95, headG); w.scale.set(1.25, .42, .75); const i = mesh(new T.SphereGeometry(1, 20, 14), M('#33221a', { roughness: .2 }), q * 3, 3.15, 10.4, headG); i.scale.set(.46, .42, .4); const l = mesh(new T.TorusGeometry(1.3, .13, 6, 20, Math.PI), mHair, q * 3.05, 3.2, 10.35, headG); l.scale.y = .42; for (const o of [w, i, l]) o.castShadow = false; }
const watch = mesh(new T.CylinderGeometry(3.4, 3.4, 1.6, 24), mDark, 0, 0, -4.6, palm); watch.rotation.x = Math.PI / 2; const tgt = mesh(new T.SphereGeometry(1.4, 16, 12), new T.MeshBasicMaterial({ color: '#0e3330', depthTest: false }), 0, 0, 0, pt); tgt.renderOrder = 11; tgt.castShadow = false;
const neckl = mesh(new T.TorusGeometry(9.6, .42, 8, 40), M('#d9a520', { metalness: .6, roughness: .3 }), 0, 141, 2.2, pt); neckl.rotation.x = -46 * D; neckl.scale.set(.88, 1.22, 1); const pend = mesh(new T.SphereGeometry(1.1, 12, 10), neckl.material, 0, 132.6, 11.8, pt);
const belt = new T.Group(); pt.add(belt); { const b = mesh(new T.CylinderGeometry(18.4, 18.6, 3.4, 40, 1, true), M('#5a3a26', { side: T.DoubleSide }), 0, 97, 0, belt); b.scale.set(1.06, 1, .82); b.position.z = .6; bx(5, 3.8, 1, neckl.material, 0, 97, 16, belt); bx(3, 5, .8, neckl.material, 10.5, 91, 14.2, belt); }
// 體表標記
const mkG = new T.Group(); pt.add(mkG);
for (const [n, y, z] of [['T7', P.MARK.T7[1], 0], ['Iliac crest', 102, 0], ['Symphysis', 88.3, 4], ['C4', P.MARK.C4[1], -1]]) {
  const c = document.createElement('canvas'); c.width = 160; c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#143f3b'; g.fillRect(0, 0, 160, 64); g.fillStyle = '#fff'; g.font = (n.length > 9 ? '700 24px' : n.length > 3 ? '700 29px' : '700 40px') + ' "Noto Sans TC","Microsoft JhengHei",sans-serif'; g.textAlign = 'center'; g.fillText(n, 80, 47);
  const sp = new T.Sprite(new T.SpriteMaterial({ map: new T.CanvasTexture(c), depthTest: false })); sp.scale.set(12, 4.8, 1); sp.position.set(-30, y, z); sp.renderOrder = 12; mkG.add(sp);
  const l = new T.Line(new T.BufferGeometry().setFromPoints([new T.Vector3(-24, y, z), new T.Vector3(24, y, z)]), new T.LineBasicMaterial({ color: '#0e3330', depthTest: false })); l.renderOrder = 11; mkG.add(l);
}

/* 畫面用的數值會平順追上設定值 */
const A = {}, KEYS = ['base', 'ang', 'x', 'y', 'z', 'w', 'h', 'th', 'tx', 'tz', 'tray', 'wh', 'cz']; let J = null, Q = null, snap = 1; const still = matchMedia('(prefers-reduced-motion:reduce)').matches;
const lerp3 = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
const VIEWS = { all: ['全景', '看整間 X 光室'], pt: ['病人', '靠近看病人的姿勢'], side: ['側面', '從旁邊看高度和角度'], beam: ['管球視角', '從管球看出去，用來對中心'] }, orb = { th: .62, ph: 1.2, r: 540, c: [10, 95, 0] }, orbT = { ...orb };
function setView(v) {
  view = v; const wall = at() ? at() === 'wall' : S.base === 90;
  const o = { all: { th: .62, ph: 1.18, r: 540, c: [10, 95, 0] }, pt: C().head && wall ? { th: .8, ph: 1.3, r: 150, c: [-138, 155 * S.scale, 0] } : wall ? { th: .95, ph: 1.25, r: 270, c: [-120, 120, 0] } : { th: .5, ph: .85, r: 270, c: S.where === 't-sit' ? [120, 85, 25] : /knee|ankle/.test(C().detail) ? [140, 80, 0] : C().detail === 'skull' ? [45, 80, 0] : [90, 80, 0] }, side: wall ? { th: 0, ph: 1.5, r: 430, c: [-60, 115, 0] } : { th: 0, ph: 1.45, r: 380, c: [105, 95, 0] }, beam: {} }[v];
  Object.assign(orbT, o); drawTop();
}
function frame() {
  const k = snap || still ? 1 : drag ? .6 : .14; snap = 0;
  for (const n of KEYS) A[n] = (A[n] ?? S[n]) + (S[n] - (A[n] ?? S[n])) * k;
  const s = { ...S, ...A }, tb = tubeOf(s), ir = irOf(S), irA = irOf({ ...s, base: S.base });
  wallB.position.y = A.wh; topG.position.set(A.tx, A.th, A.tz); trayG.position.set(A.tray, A.th, 0); col.scale.y = (A.th - 30) / 40; col.position.y = 20 + (A.th - 30) / 2 + 5;
  head.position.set(...V.sub(tb.o, V.mul(tb.d, 0))); head.rotation.z = -(A.base + A.ang) * D; placeTube(A, (A.base + A.ang) * D); hv.visible = carr.visible = arm.visible = mast.visible = view !== 'beam';
  const h = hit(tb.o, tb.d, irA), sid = h ? h.k : 150; lamp.position.set(...tb.o); lamp.target.position.set(...V.add(tb.o, V.mul(tb.d, 100)));
  lamp.shadow.camera.up.set(...tb.up); field(A.w, A.h, Math.min(sid, 400));
  placeLaser(A, tb); hitDot.material.color.set(h && Math.hypot(...V.sub(h.p, irA.c)) <= 1 ? '#19a463' : '#e0311a');   // 對準片匣中心時紅點變綠
  slab.visible = !!S.top; slab.position.set(A.tray, A.th + .7, A.cz); trayG.visible = !S.top; stool.visible = S.where === 't-sit'; stool.position.set(A.tx, 0, A.tz);
  cas.scale.set(IR, IR, 1); cas.position.set(...irA.c); cas.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(new T.Vector3(...irA.u), new T.Vector3(...irA.v), new T.Vector3(...V.cross(irA.u, irA.v))));
  ray.visible = hitDot.visible = !X && !!vis.ray && !!h && view !== 'beam'; cas.visible = !X && !!vis.ray; if (h) { ray.geometry.setFromPoints([new T.Vector3(...tb.o), new T.Vector3(...h.p)]); hitDot.position.set(...h.p); }
  // 病人
  const ps = poseOf(s), pv = poseVis(s), q = new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(new T.Vector3(...pv.x), new T.Vector3(...pv.y), new T.Vector3(...pv.z))), o = new T.Vector3(...pv.o);
  if (!Q) Q = { q, o }; else { Q.q.slerp(q, k * .7); Q.o.lerp(o, k * .7); } pt.matrix.compose(Q.o, Q.q, new T.Vector3(ps.k, ps.k, ps.k)); pt.matrixWorldNeedsUpdate = true;
  const ar = [...P.ARMS[S.arms]]; if (S.arms === 'grip') { const g = toBody(ps, [-173, s.wh - 10, 32]); ar[2] = [Math.abs(g[0]) + .5, Math.max(88, Math.min(150, g[1])) - 1, g[2] - 9]; }
  J = J ? { c: J.c + (S.chin - J.c) * k, y: J.y + (S.hb + S.hd - J.y) * k, t: J.t + (S.ht - J.t) * k } : { c: S.chin, y: S.hb + S.hd, t: S.ht };
  const hd = handOpt(s); palm.visible = !!hd; if (hd) { const f = (...p) => new T.Vector3(...P.handAt({ hand: hd }, p)), z = f(0, 0, 0); palm.matrix.makeBasis(f(1, 0, 0).sub(z), f(0, 1, 0).sub(z), f(0, 0, 1).sub(z)).setPosition(z); }
  headG.rotation.set(-J.c * D, J.y * D, J.t * D, 'YZX');
  drawStrap(s, A.wh); poseSkin(S, S.arms === 'grip' ? ar[2] : 0);
  neckl.visible = pend.visible = !!S.item && C().item === 'necklace'; belt.visible = !!S.item && C().item === 'belt'; mkG.visible = marks(); for (const m of mkG.children) if (m.isSprite) m.position.x = view === 'beam' ? -17 : -30; glass.visible = !!S.item && C().item === 'glasses'; watch.visible = !!S.item && C().item === 'watch'; tgt.visible = marks() && !!at(); if (tgt.visible) tgt.position.set(...toBody(pv, toRoom(ps, P.mark(C().cr, bopt(s)))));
  // 視角
  for (const n of ['th', 'ph', 'r']) orb[n] += (orbT[n] - orb[n]) * k; orb.c = lerp3(orb.c, orbT.c, k);
  const el = $('room'), W = el.clientWidth, Hh = el.clientHeight; if (R.W !== W || R.H !== Hh) { R.setSize(W, Hh, false); R.W = W; R.H = Hh; } cam.aspect = W / Hh;
  if (view === 'beam') { cam.up.set(...tb.up); cam.position.set(...tb.o); cam.lookAt(...V.add(tb.o, V.mul(tb.d, 200))); cam.fov = C().head && S.step > 2 ? 21 : 35; head.visible = false; }
  else { cam.up.set(0, 1, 0); const f = Math.max(1, 1.25 / cam.aspect), r = orb.r * f; cam.position.set(orb.c[0] + r * Math.sin(orb.ph) * Math.sin(orb.th), Math.max(6, orb.c[1] + r * Math.cos(orb.ph)), orb.c[2] + r * Math.sin(orb.ph) * Math.cos(orb.th)); cam.lookAt(...orb.c); cam.fov = 38; head.visible = true; }
  cam.updateProjectionMatrix(); R.render(sc, cam); hud(s, tb);
}
const loop = () => { frame(); if (!window.HOLD) requestAnimationFrame(loop); };

const axOf = n => Object.fromEntries(Object.entries(DRAG[n].ax).filter(([k]) => !lockK(k)));
const dragTxt = n => !locked() || !/tube|mast|aim/.test(n) ? DRAG[n].t : n === 'aim' ? S.base ? '拖動畫面：上下移動管球，左右移動病人' : '拖動畫面：管球沿床的長軸移動' : S.base ? n === 'tube' ? '管球：拖動改變 SID 和高度，左右已鎖定' : '立柱與橫臂：拖動改變 SID，左右已鎖定' : n === 'tube' ? '管球：沿床的長軸和上下拖，橫向已鎖定' : '立柱與橫臂：只能沿床的長軸拖，橫向已鎖定';
/* 防跌固定帶：掛在影像板兩側，沒繫時垂著，繫上時繞過病人背後。布料，影像上看不到 */
const mStrap = M('#2b3f63', { roughness: 1, side: T.DoubleSide }), mVel = M('#e9b949', { roughness: 1, side: T.DoubleSide }), strapG = new T.Group(); sc.add(strapG); let strapKey = '';
function ribbon(pts, w, m) {
  const g = new T.BufferGeometry(), v = [], ix = []; pts.forEach((p, i) => { v.push(p[0], p[1] + w / 2, p[2], p[0], p[1] - w / 2, p[2]); if (i) ix.push(2 * i - 2, 2 * i - 1, 2 * i, 2 * i, 2 * i - 1, 2 * i + 1); });
  g.setAttribute('position', new T.Float32BufferAttribute(v, 3)); g.setIndex(ix); g.computeVertexNormals(); const o = new T.Mesh(g, m); o.castShadow = true; strapG.add(o);
}
function drawStrap(s, y0) {
  const on = s.strap && s.where[0] === 'w', key = [on, y0.toFixed(1), s.where, s.arms, s.off, s.obl, s.scale].join(); if (key === strapKey) return; strapKey = key;
  strapG.children.forEach(o => o.geometry.dispose()); strapG.clear(); const mx = -156, mz = 29.2, my = y0 + STY;
  if (!on) { for (const k of [1, -1]) { const g = new T.Mesh(new T.BoxGeometry(5, 30, .5), mStrap); g.position.set(mx + .5, my - 15, k * (mz + 1)); const h = new T.Mesh(new T.BoxGeometry(5, 9, .6), mVel); h.position.set(mx + .5, my - 25, k * (mz + 1.1)); strapG.add(g, h); } return; }
  const p = poseOf(s), k = s.scale, side = /left|right/.test(s.where), cx = p.o[0], cz = s.off, by = Math.min(my, 112 * k), a = (side ? 14 : s.arms === 'side' ? 30 : 21) * k, b = (side ? 27 : s.near ? 23 : 15.5) * k, P0 = [];
  P0.push([mx, my, -mz]); for (let i = 0; i <= 28; i++) { const t = -Math.PI / 2 + Math.PI * i / 28; P0.push([cx + b * Math.cos(t) ** .8, by, cz + a * Math.sin(t)]); } P0.push([mx, my, mz]);
  ribbon(P0, 5.5, mStrap); ribbon(P0.slice(13, 19).map(q => [q[0] + .4, q[1], q[2]]), 5.5, mVel);
}
/* ---------- 直接拖動機器：把滑鼠位移換算成機器沿各軸的公分數 ---------- */
const DRAG = {
  tube: { t: '管球：左右拖改變前後，上下拖改變高度', ax: { x: [1, 0, 0], y: [0, 1, 0] } }, mast: { t: '立柱與橫臂：在水平面移動管球', ax: { x: [1, 0, 0], z: [0, 0, 1] } }, turn: { t: '準直儀：拖動改變管球角度', ax: { ang: null } },
  wall: { t: '立架：上下拖', ax: { wh: [0, 1, 0] } }, top: { t: '床面：前後左右拖', ax: { tx: [1, 0, 0], tz: [0, 0, 1] } }, base: { t: '床台：上下拖改變高度', ax: { th: [0, 1, 0] } }, tray: { t: '床下片匣：沿床的長軸拖', ax: { tray: [1, 0, 0] } }, cas: { t: '床面上的片匣：前後左右拖', ax: { tray: [1, 0, 0], cz: [0, 0, 1] } },
  aim: { t: '拖動畫面：移動管球對準病人', get ax() { return locked() ? S.base ? { y: [0, -1, 0], off: [0, 0, 1] } : { x: [-1, 0, 0] } : S.base ? { y: [0, -1, 0], z: [0, 0, -1] } : { x: [-1, 0, 0], z: [0, 0, -1] }; } }   // 管球視角：畫面跟著滑鼠走，管球往反方向
};
head.userData.drag = 'tube'; grip.userData.drag = 'turn'; mast.userData.drag = carr.userData.drag = arm.userData.drag = 'mast'; wallB.userData.drag = 'wall'; topG.userData.drag = 'top'; base.userData.drag = 'base'; col.userData.drag = 'base'; trayG.userData.drag = 'tray'; pt.userData.drag = 'top';
const caster = new T.Raycaster(); let drag = null;
const movable = () => S.step === 2 || S.step === 4;
function pick(e) {
  if (e.pointerType === 'touch' && !e.near) { for (const [x, y] of [[0, 0], [14, 0], [-14, 0], [0, 14], [0, -14]]) { const h = pick({ near: 1, clientX: e.clientX + x, clientY: e.clientY + y }); if (h) return h; } return null; }
  if (!movable()) return null; const b = R.domElement.getBoundingClientRect(); caster.setFromCamera(new T.Vector2((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2), cam);
  const on = at() === 'table', bm = view === 'beam', list = bm ? S.base ? [] : [topG] : [wallB, topG, base, col, trayG, head, mast, carr, arm]; if (S.top && !bm) list.push(slab); if (on && S.where !== 't-sit' && !(bm && S.base)) list.push(pt);
  const hits = caster.intersectObjects(list, true).filter(h => h.object.isMesh && (S.top ? !trayG.children.includes(h.object) : 1)); if (!hits.length) return bm ? { n: 'aim', p: (hit(tubeOf(S).o, tubeOf(S).d, irOf(S)) || { p: V.add(tubeOf(S).o, V.mul(tubeOf(S).d, 150)) }).p } : null;
  const nm = o => { while (o && !o.userData.drag) o = o.parent; return o && o.userData.drag; }; let h = hits[0], n = nm(h.object); if (n === 'tube') { const g = hits.find(x => x.object === grip && x.distance - h.distance < 6); if (g) { h = g; n = 'turn'; } }
  return { n, p: h.point.toArray() };
}
const toScr = p => { const v = new T.Vector3(...p).project(cam), b = R.domElement; return [(v.x + 1) / 2 * b.clientWidth, (1 - v.y) / 2 * b.clientHeight]; };
function pull(dx, dy) {
  const ax = axOf(drag.n), k = Object.keys(ax), at0 = toScr(drag.p);
  const px = a => { const q = toScr(V.add(drag.p, a)); return [q[0] - at0[0], q[1] - at0[1]]; };   // 每公分在畫面上的像素
  let mv;
  if (drag.n === 'turn') { const t = (S.base + drag.v.ang) * D, q = px([-10 * Math.cos(t), 10 * Math.sin(t), 0]), l = Math.hypot(...q); mv = [l > 2 ? (dx * q[0] + dy * q[1]) / l / 3 : 0]; }
  else if (k.length === 1) { const q = px(ax[k[0]]), l = q[0] ** 2 + q[1] ** 2; mv = [l > .01 ? (dx * q[0] + dy * q[1]) / l : 0]; }
  else {
    const a = px(ax[k[0]]), b = px(ax[k[1]]), det = a[0] * b[1] - a[1] * b[0], la = Math.hypot(...a), lb = Math.hypot(...b);
    if (Math.abs(det) > .12 * Math.max(la, lb) ** 2) mv = [(dx * b[1] - dy * b[0]) / det, (dy * a[0] - dx * a[1]) / det];
    else mv = la >= lb ? [(dx * a[0] + dy * a[1]) / la ** 2, 0] : [0, (dx * b[0] + dy * b[1]) / lb ** 2];   // 視線幾乎平行時只動看得清楚的那一軸
  }
  k.forEach((n, i) => { const o = drag.v[n]; drag.v[n] = Math.min(SL[n][2], Math.max(SL[n][1], o + mv[i])); if (ax[n] && drag.n !== 'aim') drag.p = V.add(drag.p, V.mul(ax[n], drag.v[n] - o)); let v = drag.v[n]; if ((n === 'z' || n === 'tz' || n === 'cz') && Math.abs(v) < .8) v = 0; const st = n === 'tray' || n === 'z' ? .5 : 1; set(n, Math.round(v / st) * st); });
}
const tipAt = (e, t) => { const p = $('tip'), b = $('room').getBoundingClientRect(); p.textContent = t; p.hidden = !t; p.style.left = Math.min(b.width - 210, Math.max(8, e.clientX - b.left + 16)) + 'px'; p.style.top = Math.max(8, e.clientY - b.top - 44) + 'px'; };
const valTxt = n => { const h = hit(tubeOf(S).o, tubeOf(S).d, irOf(S)), v = Object.keys(axOf(n)).map(k => k === 'ang' ? angT(S.ang) : `${slN(k).replace(/（.*/, '')} ${S[k]} cm`).join('，'); return v + (h && /tube|mast|turn|wall|base|aim/.test(n) ? `，SID ${h.k.toFixed(0)} cm` : ''); };
{ const pts = new Map(); let pd = 0; const c = R.domElement;
  c.onpointerdown = e => { pts.set(e.pointerId, [e.clientX, e.clientY]); c.setPointerCapture(e.pointerId); pd = 0; if (pts.size > 1) { drag = null; return; } const h = pick(e); if (h) { drag = { ...h, v: {} }; for (const k in axOf(h.n)) drag.v[k] = S[k]; c.style.cursor = 'grabbing'; tipAt(e, valTxt(h.n)); } };
  c.onpointermove = e => { const p = pts.get(e.pointerId); if (!p) { if (e.pointerType === 'mouse') { const h = pick(e); c.style.cursor = h ? 'move' : 'grab'; tipAt(e, h ? dragTxt(h.n) : ''); } return; }
    const dx = e.clientX - p[0], dy = e.clientY - p[1]; pts.set(e.pointerId, [e.clientX, e.clientY]); if (drag) { pull(dx, dy); tipAt(e, valTxt(drag.n)); return; } if (view === 'beam') return;
    if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pd) orbT.r = Math.min(700, Math.max(120, orbT.r * pd / d)); pd = d; } else { orbT.th -= dx * .007; orbT.ph = Math.min(1.56, Math.max(.12, orbT.ph - dy * .006)); } };
  c.onpointerup = c.onpointercancel = e => { pts.delete(e.pointerId); pd = 0; drag = null; c.style.cursor = 'grab'; $('tip').hidden = true; }; c.onpointerleave = () => { if (!drag) $('tip').hidden = true; };
  c.addEventListener('wheel', e => { e.preventDefault(); orbT.r = Math.min(700, Math.max(120, orbT.r * (1 + e.deltaY * .001))); }, { passive: false }); }

/* ---------- 對病人說話：打字輸入，依關鍵詞判讀 ---------- */
let sayT, log = [], busy = 0; const say = t => { $('say').textContent = t; clearTimeout(sayT); sayT = setTimeout(() => $('say').textContent = '', 6000); };
const cnum = q => { if (/^\d/.test(q)) return +q; const m = q.match(/^([一二兩三四五六七八九])?(十)?([一二三四五六七八九])?$/); return m ? m[2] ? (m[1] ? NUM[m[1]] : 1) * 10 + (m[3] ? NUM[m[3]] : 0) : NUM[m[1] || m[3]] || 0 : 0; };
const NUM = { 半: .5, 一: 1, 二: 2, 兩: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 十: 10 };
function hear(raw) {
  const t = raw.replace(/[\s，,。.、；;！!？?～~]+/g, ' ').replace(/妳|您/g, '你').replace(/憋著/g, '憋住'), has = r => r.test(t), out = [], put = x => out.push(x), male = !female(C());
  // 身分與安全
  const nm = has(/姓名|名字|全名|叫什麼|叫甚麼|貴姓|大名|哪位/), bd = has(/生日|出生|幾年次/);
  // 學生自己唸出姓名或生日、只讓病人點頭，不算核對
  const who = C().who, q = t.match(/你(?:是不是|是|叫|的(?:名字|姓名)(?:是|叫)) ?([^ 你]{1,4}?) ?(先生|小姐|女士|對嗎|對吧|嗎|吧)/), said = t.includes(who) || t.includes(who.slice(1)) || !!q && q[1] === who[0];
  const other = !said && !!q && !/什|甚|誰|哪|來|要|照|病|懷|男|女|不|第|姓|名/.test(q[1]) && (q[1].length > 1 || /先生|小姐|女士/.test(q[2]));
  const num = x => { const d = '零一二三四五六七八九'; if (/^\d+$/.test(x)) return +x; const [a, b] = x.includes('十') ? x.split('十') : ['0', x]; return (x.includes('十') ? (a ? d.indexOf(a) : 1) * 10 : 0) + (b ? d.indexOf(b) : 0); };
  const md = t.match(/([\d一二三四五六七八九十]+) ?月 ?([\d一二三四五六七八九十]+)/), yr = t.match(/([\d一二三四五六七八九十]{2,4}) ?年/), tellN = said || other, tellB = bd && !!(md || yr);
  const badB = tellB && (md && (num(md[1]) !== C().dob[1] || num(md[2]) !== C().dob[2]) || yr && ![C().dob[0], C().dob[0] - 1911].includes(num(yr[1])));
  const okN = nm && !tellN, okB = bd && !tellB; if (okN) S.idN = 1; if (okB) S.idB = 1; S.nod = tellN && !S.idN || tellB && !S.idB ? 1 : 0;
  if (okN || okB) put(okN && okB ? `我叫${who}，生日是${dobTxt(C())}。` : okN ? `我叫${who}。` : `我的生日是${dobTxt(C())}。`);
  else if (tellN || tellB) put(other ? '不是，你叫錯人了。' : badB ? '不對，那不是我的生日。' : '嗯，對。');
  if (has(/身分證|病歷號|健保卡/) && !okN && !okB) put('證件我沒有帶進來，我可以說姓名和生日。');
  // 核對檢查單：問病人今天要照哪裡，或說出部位請病人確認
  const named = /(嗎|對不對|對吧|是不是|沒錯|吧)/.test(t) && /照|拍|檢查/.test(t) && /胸|肺|肚|腹|腰|腎|KUB|脖|頸|手|腳|膝|頭|鼻|臉|肩|骨盆|髖|腕|踝/i.test(t);
  if (named) { S.part = 1; put(C().ask.test(t) ? `對，今天要照${clay()}。` : `不是吧，醫生說要照${clay()}。`); }
  else if (has(/(照|拍|檢查|做).{0,8}(哪|什麼|甚麼|部位)|(哪|什麼|甚麼).{0,4}(部位|檢查)/)) { S.part = 1; put(`醫生說今天要照${clay()}。`); }
  if (has(/哪裡.{0,4}(不舒服|痛|不適)|怎麼了|不舒服|症狀|(為什麼|為甚麼|為何).{0,6}(來|照|拍)|受傷|(?<![會怕防免])跌倒|撞到/)) put('沒有特別說明，就是來照 X 光。');
  if (has(/懷孕|有孕|月經|生理期|懷小孩/)) { S.preg = 1; put(male ? '我是男生。' : ageOf(C()) > 55 ? '我已經停經很久了。' : '沒有懷孕，月經上週剛結束。'); }
  // 移除物品：可以先問有沒有，再請病人拿下
  const yes = S.ask && has(/^ ?(好|對|是|要|嗯|麻煩|請)|拿|脫|摘|取/), qi = has(/(有沒有|有無|是否|有什麼|有甚麼|哪些|有).{0,22}(移除|拿掉|拿下|取下|取出|脫掉|脫下|金屬|飾品|首飾|項鍊|皮帶|口袋|鑰匙|眼鏡|假牙|手錶|戒指|東西|物品)/) && has(/有沒有|有無|是否|嗎|什麼|甚麼|哪些/); S.ask = 0;
  if (qi) { if (!C().item) put('沒有，身上沒有東西要拿。'); else if (!S.item) put('已經都拿下來了。'); else { S.ask = 1; put(`有，我這邊有${C().itemZh}，要拿下來嗎？`); } }
  else if (yes && S.item) { S.item = 0; put(`好，${C().itemZh}拿下來了。`); }
  else if (has(/拿掉|拿下|拿出|取下|取出|脫|卸|摘|換|金屬|飾品|項鍊|皮帶|口袋|鑰匙|眼鏡|假牙|手錶|戒指/) && !has(/換.{0,3}(邊|姿勢|方向)/)) {
    const hit1 = C().itemRe ? has(C().itemRe) || has(/身上|東西|物品/) : 0;
    if (hit1) { put(S.item ? `好，${C().itemZh}拿下來了。` : '已經都拿下來了。'); S.item = 0; } else put(C().item ? '你說的那個我身上沒有。' : '身上沒有東西要拿。');
  }
  // 還沒到擺位：先在旁邊等
  if (S.step < 3 && !(at() && has(/下床|下來|離開|旁邊/))) {
    if (!out.length) { if (has(/躺|坐|站|趴|靠|貼|面(向|對)|背對|手|腳|腿|膝|頭|下巴|臉|肩|身體|吸|吐|憋|閉|轉/)) put('好，我先在旁邊等，設備準備好再叫我過去。'); else if (has(/你好|您好|哈囉|早安|午安|晚安/)) put('你好。'); else if (has(/謝謝|好了|可以了|辛苦|等/)) put('好。'); }
    return out.length ? out.join('') : '不好意思，我聽不太懂，可以再說清楚一點嗎？';
  }
  // 位置
  const wl = C().id === 'cslat', ob = !wl && t.match(/(左|右)(側|邊)?(的)?肩(膀)?.{0,8}(貼|靠|頂|碰|抵)/), dg = t.match(/(\d+|[一二兩三四五六七八九十]+)\s*度/), deg = dg ? cnum(dg[1]) : 0, turn = !has(/腳|腿|膝|躺|頭|下巴|手/) && has(/斜|轉|側/) && deg > 0;
  const setOb = v => { S.obl = Math.max(0, Math.min(75, v)); S.yaw = -S.near * S.obl; };
  const hc = C().head, fs = !ob && hc && (t.match(/(左|右)(側|邊|半)?(的)?(臉|耳朵|耳|臉頰|頭|太陽穴).{0,8}(貼|靠|碰|頂|抵|朝板|對)/) || t.match(/(臉|頭|耳朵).{0,4}(左|右)(側|邊)?.{0,6}(貼|靠|碰|頂|抵)/)?.slice(1)), ft2 = !fs && hc && t.match(/(臉|頭|面).{0,3}(轉|朝|向|往|看).{0,3}(左|右)/), sd1 = fs && (/左/.test(fs[0] || fs[1]) ? 1 : -1);
  const chinOn = !hc && has(/下巴.{0,8}(貼|靠|碰|頂|抵|放在)/), brow = has(/(額頭|鼻子|鼻尖).{0,8}(貼|靠|碰|頂|抵)/) && !has(/鼻(子|尖).{0,4}(不要|不|別|離開)/);
  const lat = !ob && !fs && !ft2 && !has(/躺/) && (has(/左(側|邊|手邊|肩)?(膀)?.{0,5}(貼|靠|頂)|側(站|身|面站)/) || wl && has(/肩(膀)?.{0,5}(貼|靠)著?(板|架|牆)/)) && !has(/右(側|邊|肩)?(膀)?.{0,5}(貼|靠|頂)/), bk = has(/(?<!手)背(部|後|面)?.{0,4}(靠|貼|頂|對)|面(向|對|朝)(著)?我/), ft = ob || (fs && at() !== 'table') || chinOn || brow || has(/(胸|前胸).{0,6}(貼|靠|頂|碰|對(著|準)?.{0,2}板)|(面|臉)(向|對|朝)?.{0,3}(板|牆|立架|架子|機器|攝影架)|抱(住|著)?.{0,3}(板|架|機)/);
  const sit = has(/坐(下|到|在|著|上|這|椅|過|床)|請坐/), bed = !sit && (has(/躺|趴|俯臥|仰臥|上床/) || has(/床上|床台/) && !has(/手|腳|腿|膝/)), stand = has(/(站|走|過來|過去).{0,6}(架|板|牆|前面|這裡|這邊)|站(好|起來)|下床/);
  const off = !sit && !has(/躺|趴/) && (has(/下床/) || !has(/手|肩/) && has(/離開.{0,3}(床|板|架|這)|(先)?(到|去|在|站).{0,3}(旁邊|一旁|外面).{0,4}(等|站|休息|$)|旁邊.{0,3}(等|休息)/) || has(/(?<![拿脫放摘取低垂沉坐躺趴])下來/) && !has(/手|腳|腿|膝|肩|頭|下巴|臉/)) && !has(/站.{0,8}(板|架|牆)/);
  if (off) { if (!at()) put('好，我在旁邊等。'); else { put(at() === 'table' ? '好，我下床到旁邊等。' : '好，我先到旁邊等。'); Object.assign(S, { where: 'away', legs: 'flat', arms: 'side', hs: 0, out: 0, near: 0, obl: 0, fwd: 0, yaw: S.yaw || 6 }); } return out.join(''); }
  const was = S.where, sl1 = has(/側.{0,2}躺|躺.{0,6}側|(左|右)(側|邊|腳|腿).{0,4}(在下|朝下|貼床)/), sd2 = sl1 && t.match(/左|右/);
  const wr = wl && has(/右(側|邊|手邊|肩)?(膀)?.{0,5}(貼|靠|頂)/);
  if (sit && C().part === 'Ankle') { if (was !== 't-long') S.out = 0; S.where = 't-long'; S.legs = 'flat'; put('好，我坐在床上，腳伸直了。'); }
  else if (sit) { S.where = 't-sit'; put('好，我坐在床邊了。'); }
  else if (sl1) { if (sd2) { S.where = 't-lat'; S.dn = sd2[0] === '左' ? 1 : -1; S.toe = (Math.random() < .5 ? -1 : 1) * (6 + Math.floor(Math.random() * 4)); S.kf = 0; S.yaw = 0; put(`往${sd2[0]}側躺好了，上面那隻腳跨到前面。`); } else put('要往哪一邊側躺？'); }
  else if (bed) { if (was === 't-lat' && C().toe) S.toe = -15; S.where = has(/趴|俯臥|(臉|面)朝下/) ? 't-pro' : 't-sup'; put(S.where === 't-pro' ? '好，我趴好了。' : '好，我躺好了。'); }
  else if (wr) { S.where = 'w-right'; put('右邊靠著板子，這樣嗎？'); } else if (lat) { S.where = 'w-left'; put('左邊靠著板子，這樣嗎？'); } else if (bk) { S.where = 'w-back'; put('背靠著板子，這樣嗎？'); } else if (ft) {
    S.where = 'w-front';
    if (ob) { S.near = ob[1] === '左' ? 1 : -1; setOb(turn ? deg : S.obl > 20 ? S.obl : 25 + Math.round(Math.random() * 12)); put(`${ob[1]}肩靠著板子，身體斜斜站著。`); }
    else if (chinOn) { S.chin = has(/鼻(子|尖)?.{0,8}(不要|不|別|離開|公分|空)/) ? 46 + Math.round(Math.random() * 14) : 38 + Math.round(Math.random() * 10); put('下巴貼到板子了。'); } else if (brow) { S.chin = 0; put('額頭和鼻子貼到板子了。'); }
    else fs ? was !== 'w-front' && put('好，我站到板子前面了。') : put( C().oblq || C().obl ? '面向板子了。要正正地站著嗎？' : '胸口貼著板子了。');
  }
  else if (stand) { if (at() !== 'wall') S.where = 'w-back'; put('我站過來了。要面向板子，還是背對板子？'); }
  if (S.strap && S.where !== was) { S.strap = 0; put('（固定帶先解開了）'); }
  if (has(/固定帶|綁帶|束帶|魔鬼氈|安全帶/)) { if (S.where[0] !== 'w') put('我還沒站到架子前面。'); else if (has(/解開|鬆開|拿掉|拆/)) { S.strap = 0; put('固定帶解開了。'); } else { S.strap = 1; put('固定帶繫好了，我站得比較穩。'); } }
  if (S.arms === 'grip' && S.where !== 'w-front') S.arms = 'side';
  if (S.where !== 'w-front' && S.near) { S.near = 0; S.obl = 0; S.yaw = 6; }
  if (was[0] !== S.where[0] || was === 't-sit' || S.where === 't-sit') { S.legs = S.where === 't-sit' ? 'sit' : 'flat'; if (S.where !== 't-sit') S.hs = 0; if (S.where[0] === 't') S.arms = S.arms === 'hips' ? 'side' : S.arms; }
  if (S.where !== 't-long') S.out = 0;
  const turnOut = S.where === 't-long' && C().roll && has(/(腳|腿|踝|外側|小趾|小指).{0,10}(往外|向外|外轉|側面|側放|側過|貼|朝下|倒)/);
  if (turnOut) { S.out = 1; S.toe = (Math.random() < .5 ? -1 : 1) * (5 + Math.floor(Math.random() * 4)); put(`${LR(S.side)}腳往外轉，腳踝外側貼著床了。`); }
  const loc = at(), ask = () => put('請問我要先站到攝影架前，還是躺到床上？');
  // 身體
  if (!ob && turn) { if (S.near) { setOb(deg); put(`身體斜 ${S.obl} 度了。`); } else put('要用哪一邊的肩膀靠板子？'); }
  else if (turnOut) { /* 已處理 */ }
  else if ((S.where === 't-lat' || S.out) && has(/(身體|骨盆|屁股|髖|膝蓋|膝|腿|人).{0,8}(正|直|垂直|側面|歪|斜)|(躺|側|擺|轉)(正|直)|正側/) && !has(/伸直|彎/)) { S.toe = (Math.random() < .5 ? -1 : 1) * (4 + Math.floor(Math.random() * 2)); put('轉成正側面了，這樣嗎？'); }
  else if (!ob && !(hc && !has(/身體|肩膀|(躺|站)(正|直)/)) && has(/(身體|肩膀|骨盆|屁股|人|頭|臉).{0,5}(正|直|歪|斜|轉回|平均)|(站|躺|擺|轉|坐)(正|直)|不要(歪|斜|旋轉)|正中/)) { if (loc) { S.yaw = 0; S.near = 0; S.obl = 0; put('身體轉正了。'); } else ask(); }
  const mvm = !lat && !ob && !sl1 && !(wl && has(/板/)) && t.match(/(左|右)(?!手(?!邊)|腳|腿|膝|肩|踝|腕)(邊|側|手邊)?.{0,5}?(移|挪|過去|公分|一點|一步|靠)/);
  if (mvm) { if (loc) { const n = t.match(/(\d+(?:\.\d+)?|[半一二兩三四五六七八九十])\s*(公分|cm|步)/i), d = n ? NUM[n[1]] ?? +n[1] : 2; mv((mvm[1] === '左' ? 1 : -1) * d); put(`往我的${mvm[1]}邊移了 ${d} 公分。`); } else ask(); }
  const ctr = t.match(/(左|右)?(側|邊)?(的)?肩.{0,10}(中間|中央|正中|對準|對齊)/);
  if (ctr && loc === 'wall') { const g = ctr[1] ? ctr[1] === '左' ? 1 : -1 : S.near || S.side, z = toRoom(poseOf(S), P.mark('gh', { side: g }))[2]; S.off = Math.round(Math.max(-28, Math.min(28, S.off - z + (Math.random() - .5) * 5))); put(`${LR(g)}肩移到板子中間了。`); }
  // 頭與手腳
  const sk = !!hc, jit = (a, b) => (Math.random() < .5 ? -1 : 1) * (a + Math.floor(Math.random() * (b - a + 1)));
  if (fs || ft2) { const g = fs ? sd1 : /左/.test(ft2[3]) ? -1 : 1; if (!loc && !at()) ask(); else { S.yaw = 0; S.hb = -g * 90; S.hd = jit(4, 8); S.ht = jit(4, 7); put(fs ? `${LR(g)}側的臉貼過去了。` : `臉轉向${LR(-g)}邊了。`); } }
  else if (hc && has(/(側臉|臉.{0,3}(側|轉過去)|耳朵.{0,4}(貼|靠))/)) put('要貼哪一邊的臉？');
  else if (hc && has(/(頭|臉).{0,4}(轉回|朝前|向前|往前)/)) { S.hb = 0; S.hd = jit(3, 5); put('臉轉回來了。'); }
  else if (hc && has(/(頭|臉).{0,8}(正|直|歪|斜|平)|不要歪/)) { if (at()) { S.yaw = 0; S.hd = jit(2, 4); S.ht = jit(2, 3); put('頭擺正了，這樣嗎？'); } }
  if (chinOn || brow) { /* 已在位置那一段處理 */ } else if (has(/(下巴|頭|臉).{0,5}(抬|仰|往上|高)|抬(頭|高下巴|下巴)|仰頭/)) { S.chin = sk ? Math.min(35, S.chin + (has(/一點|稍微|再/) ? 5 : 15)) : 14; put('下巴抬高了。'); } else if (has(/(下巴|頭).{0,5}(收|低|放|平|往下)|低頭|收下巴/)) { S.chin = sk ? has(/一點|稍微|再/) ? Math.max(-12, S.chin - 5) : jit(2, 3) : 0; put('下巴收好了。'); }
  const hug = has(/抱(住|著)?.{0,3}(板|架|機)/);
  if (has(/(握|抓|扶|拉)(住|著|緊|好)?.{0,6}(把|扶手|兩側|兩邊|兩旁|旁邊|桿)|把手(?!錶|指|握|放)|握把|手把/) && !has(/握拳|拳頭/)) {
    if (S.where === 'w-front') { S.arms = 'grip'; put('兩手往前，握住板子後面的握把了。'); } else put(loc === 'wall' ? '我這樣站，手握不到板子後面的握把。' : '握把在立架那邊，我現在握不到。');
  } else if (hug || has(/(叉|插|扠|扶).{0,2}腰|手.{0,6}(腰|屁股|臀)/)) { S.arms = 'hips'; if (hug) S.fwd = 1; put(hug ? '我抱住板子了。' : '手背放在腰上了。'); }
  else if (has(/手.{0,6}(舉|頭上|頭頂|抬高)|舉(高|起)?.{0,3}手/)) { S.arms = 'up'; put('手舉起來了。'); } else if (has(/手.{0,8}(兩側|兩旁|旁邊|身側|放下|放鬆|身體)/)) { S.arms = 'side'; put('手放在身體兩邊了。'); }
  // 手臂旋轉、手與下肢
  const out1 = has(/(手掌|掌心|手心).{0,6}(朝|向|往)(前|外)|手臂?.{0,5}(外轉|外旋|往外轉)/), in1 = has(/手背.{0,5}(貼|靠|碰).{0,5}(大腿|身體|臀|髖|屁股)|手臂?.{0,5}(內轉|內旋|往內轉)/);
  if (out1) { S.hum = 1; put(C().hum === 0 ? '（勉強把手轉過來）好痛……' : '手掌朝前了。'); } else if (in1) { S.hum = -1; put('手轉進來了。'); } else if (has(/(手掌|掌心|手心).{0,6}(大腿|身體)|手.{0,4}(不要轉|不用轉|自然)/)) { S.hum = 0; put('手自然放著。'); }
  const hs = t.match(/(左|右)(邊)?(的)?手.{0,12}(放|伸|擺|靠|貼)/), lay1 = has(/手.{0,10}(放|伸|擺|靠).{0,8}(床|桌|板|片匣|上面|台|過來)/);
  if (S.where === 't-sit') {
    if (hs) { S.hs = hs[1] === '左' ? 1 : -1; put(`${hs[1]}手放到床面上了。`); } else if (lay1 && !S.hs) put('要放哪一隻手？');
    const hob = has(/(手|手掌|大?拇指).{0,10}(斜|45|四十五|半側)|(斜|轉|側|抬).{0,6}(45|四十五)|大?拇指.{0,5}(抬高|抬起|翹|離開)/) && !has(/身體|肩/);
    if (hob) { if (S.hs) { S.hrot = Math.min(85, deg || 45) + (Math.random() < .5 ? -1 : 1) * (5 + Math.floor(Math.random() * 4)); put('手斜斜地轉起來了，大拇指那側抬高。'); } else put('要放哪一隻手？'); }
    else if (has(/(手掌|掌心|手心|手).{0,6}(朝下|向下|平放|平貼|攤平|攤開|貼平|放平|貼(著|住|在)?(板|床|片匣|平))/)) { if (S.hs) { S.hrot = 0; put('手掌朝下放平了。'); } else put('要放哪一隻手？'); } else if (has(/手.{0,8}(側放|立起來|側立|立著|側面|側過來|轉側)|(大)?拇指.{0,5}(朝上|向上|在上|朝天)|小指.{0,6}(貼|靠|朝下|在下)/)) { if (S.hs) { S.hrot = 90 + (Math.random() < .5 ? -1 : 1) * (5 + Math.floor(Math.random() * 4)); put('手側立起來了，大拇指朝上。'); } else put('要放哪一隻手？'); }
    if (has(/握拳|握(成|起)?.{0,3}拳|拳頭|手指.{0,5}(握|彎|收|縮|曲)/)) { if (S.hs) { S.fist = 1; S.spread = 0; put('手握拳了。'); } else put('要放哪一隻手？'); }
    else if (has(/手指.{0,8}(張開|分開|打開|伸直|錯開|扇)|扇(子|形)/)) { S.spread = 1; S.fist = 0; put(S.hrot >= 60 ? '手指前後錯開了。' : '手指張開了。'); }
  } else if (lay1 && has(/床|桌|台/)) put('我要先坐下來嗎？');
  const kb = S.where === 't-lat' && has(/(膝|腳|腿).{0,6}(彎|曲|弓)/);
  if (kb) { S.kf = deg ? Math.min(90, Math.round(deg / 5) * 5) : has(/一點|稍微|微/) ? 25 : 45; put(`膝蓋彎 ${S.kf} 度了。`); }
  const legW = S.where !== 't-lat' && !turnOut && !S.out && has(/腳|腿|膝|大拇趾|小腿/);
  if (legW && has(/內轉|往內|向內|內旋|內八|朝內|轉進/)) { if (at() === 'table') { S.toe = deg ? Math.min(35, deg) : has(/一點|稍微/) ? 5 : 11; put(`腳往內轉了${deg ? ` ${S.toe} 度` : ''}。`); } else put('我要先躺下來嗎？'); } else if (legW && has(/外轉|往外|向外|外旋|外八|朝外/)) { S.toe = -(deg || 15); put('腳往外轉了。'); } else if (has(/腳尖.{0,4}(朝上|向上|天花板|朝天)/)) { S.toe = 0; put('腳尖朝上了。'); }
  if (has(/(腳|腳板|腳掌|腳踝|腳背|腳尖).{0,6}(勾|翹|立|垂直|扳)/)) { S.dors = 1; put('腳板勾起來了。'); }
  if (!out1 && !in1 && !ob && !wl && has(/(肩|手肘|手臂).{0,8}(前|內轉)|肩.{0,4}(貼|靠|頂)/)) { S.fwd = 1; put('肩膀往前了。'); } else if (has(/肩.{0,8}(放鬆|往後|往下|下垂|垂下|放下|放低|沉|下壓|不要聳)|不要聳肩|沙袋/)) { S.fwd = 0; S.shr = 0; put('肩膀放鬆往下了。'); }
  if (kb) { /* 側躺已處理 */ } else if (has(/(膝|腳|腿).{0,5}(彎|曲|弓)/)) { if (loc === 'table') { S.legs = 'bent'; put('膝蓋彎起來了。'); } else put('我站著，沒辦法彎膝蓋。'); } else if (has(/(腳|腿|膝).{0,5}(伸直|打直|放平)/)) { S.legs = 'flat'; S.kf = 0; put('腿伸直了。'); }
  // 呼吸：先取最後一次的吸或吐，再看有沒有請病人停住
  const free = has(/(可以|正常|放鬆|自然|恢復).{0,3}(呼吸|吐氣|換氣)/);
  if (free) { S.ph = ''; S.hold = 0; put('呼……好。'); }
  else {
    const b = [...t.matchAll(/(不要|別|先不)?.{0,1}?(吸.{0,5}?氣|吸(飽|滿|到底)|深呼吸|吐.{0,5}?氣|吐(光|完|乾淨)|呼氣)/g)].filter(x => !x[1]).pop(), hd = has(/憋|閉.{0,2}氣|閉住|屏住|停住|停止呼吸|(不要|別|不)(再)?(呼吸|吸氣|吐氣|換氣)/);
    if (b) S.ph = /吸/.test(b[2]) ? 'in' : 'out'; if (hd) S.hold = 1; else if (b) S.hold = 0;
    if (b || hd) put((b ? S.ph === 'in' ? '（吸了一大口氣' : '（把氣吐掉' : '（') + (hd ? (b ? '，' : '') + '閉氣不動）' : '，然後繼續呼吸）'));
  }
  if (has(/吞|口水/)) { S.sw = 1; put('好，我不吞口水。'); }
  if (!out.length && has(/不要動|別動|不動|保持|維持/)) put('好，我不動。'); if (!out.length && has(/你好|您好|哈囉|早安|午安|晚安/)) put('你好。'); if (!out.length && has(/謝謝|好了|可以了|辛苦/)) put('好，謝謝。');
  return out.length ? out.join('') : '不好意思，我聽不太懂，可以再說清楚一點嗎？';
}
/* 流程分六步，順序依科內實務；畫面只說現在在哪一步，該說什麼由學生自己想 */
const STEPS = [, ['確認病人身分', '病人剛走進 X 光室。在下面打字問病人，確認是本人，要照的部位也和檢查單一樣。'], ['調整設備', '病人先在旁邊等。在畫面上直接拖動機器，或用下面的滑桿，把管球左右對到立架中央，並拉遠留空間讓病人站。高度和 SID 等病人站好再微調。'], ['病人擺位', '在下面打字告訴病人要到哪裡、怎麼擺姿勢，病人會照你說的做。'], ['微調對位', ''], ['選劑量與曝光', '你已回到操作室，門已關上。先選劑量，再用對講機跟病人說話，最後按曝光。'], ['檢查影像', '看片並完成 QC，再上傳 PACS。']];
const talk4 = () => S.step === 4 && C().id === 'chest';   // Chest 在微調時還要請病人抬下巴
/* 微調時病人擋住片匣，看不到管球中心有沒有跑掉，所以鎖住管球的左右；高度、SID 和床的長軸方向仍可調。
   片匣放在床面上的四肢檢查看得到片匣的十字，不鎖 */
const seeIR = () => C().st === 'table' && !!S.top;   // 平板實際放在床面上才看得到十字，不看檢查的標準放法
const locked = () => S.step === 4 && !seeIR() && !!at();
/* 四肢末端的標準是平板放床面，但科內可能直接用床下托盤：不扣分，只提醒 */
const TRAYTX = '標準做法是把平板放在床面上，不用鉛柵。放在床下托盤時，X 光會穿過鉛柵，通常需要較高劑量。請依科內規定操作。';
const trayUse = () => !!C().top && !S.top;
const lockK = k => locked() && k === 'z';
const lockTxt = () => S.base ? '管球左右已鎖定，因為病人擋住片匣，看不到中心。左右偏了請移動病人。' : '管球左右已鎖定，因為病人擋住片匣，看不到中心。左右偏了請移動床面。';
const LEAVE = '請先離開，到旁邊等一下';
const offTxt = () => at() === 'table' ? '請病人先下床' : '請病人先到旁邊';
const lies = c => c.st === 'table' && !c.hand && !/^ank/.test(c.id);   // 病人要整個躺到床上的檢查
const fineTxt = () => talk4() ? '先調立架高度、管球高度和 SID。調好後，可以在下面請病人配合調整姿勢，再調整照野。' : S.base ? '拖動機器或用滑桿微調立架高度、管球高度和 SID，再調整照野。' : '先調床台高度，再移動床面讓部位對到中心線，然後把管球降到正確的 SID，最後調整照野。';
/* 不逐步放行，只有照野沒調過不能曝光。來得及補做的都不扣分，下面兩個時間點還沒做好才記下來：
   病人就位時設備還沒調好；曝光時還沒問懷孕、沒核對或沒繫固定帶。身分和檢查單在就位後才核對，另由 idLate、partLate 判斷 */
const MID = 2;   // 設備步驟管球左右的容許誤差（cm），放行後自動歸中
let stuck = 0; const PTS = { bad: 8, fix: 2, redo: 5, miss: 3, small: 1, cap: 5 };
const inFieldOf = (s, tb, h) => p => { const r = V.sub(p, tb.o), z = V.dot(r, tb.d); if (z <= 0 || !h) return -9; return Math.min(s.w / 2 / h.k - Math.abs(V.dot(r, tb.side) / z), s.h / 2 / h.k - Math.abs(V.dot(r, tb.up) / z)) * h.k; };
function lacks(n) {
  const s = S, c = C(), ir = irOf(s), tb = tubeOf(s), h = hit(tb.o, tb.d, ir), wall = c.st === 'wall';
  if (n === 2) {
    if ((s.base === 90) !== wall) return [[0, '管球朝向不對', wall ? '這張檢查在立架，管球要轉向立架。' : '這張檢查在床台，管球要朝下。']];
    const L = []; if (!wall && !/^knee/.test(c.id) && s.top && !c.top) L.push([1, '片匣要放在床下托盤', '部位較厚，需要床下的濾線柵。']);
    // 床台：先對中心、管球拉高留空間，SID 等病人躺好後在微調才調
    if (!wall && h) {
      const far = V.len(V.sub(h.p, ir.c)); if (far > 6) L.push([far > 30 ? 0 : 1, '管球中心還沒對到片匣中心', s.top ? '光照野的十字線對到片匣上的白色十字。' : '管球的紅線對到片匣把手上的白線，管球橫向歸 0。']); else if (!s.top && Math.abs(h.p[2]) > MID) L.push([1, '管球左右沒有對到片匣中央', '管球橫向歸 0。微調時左右會鎖住，要在這裡先對好。']);
      if (lies(c) && h.k < 110) L.push([1, '管球太低，要先拉高', '病人躺上去時頭可能會撞到管球。SID 等微調時再調。']);
      return L;
    }
    // 立架：先把管球拉遠留空間讓病人站，SID 等微調時才調
    if (!h) return [[0, '管球沒有對著片匣', '調整立架或管球的高度，先對到大概的位置。']];
    if (h.k < 110) L.push([1, '管球太近，要先拉遠', '留空間讓病人站，避免撞到。SID 等微調時再調。']);
    if (h && Math.abs(h.p[2]) > MID) L.push([1, '管球左右沒有對到立架中央', '管球橫向歸 0，紅線要對到立架外框的中心刻度。微調時左右會鎖住，要在這裡先對好。']);
    if (h && V.len(V.sub(h.p, ir.c)) > 30) L.push([0, '管球沒有對著片匣', wall ? '調整立架或管球的高度，先對到大概的位置。' : '移動片匣或管球，先對到大概的位置。']);
    return L;
  }
  const L = grade(s, c, ir, tb, h, inFieldOf(s, tb, h), at() === (s.base === 90 ? 'wall' : 'table'), poseOf(s), 1).filter(l => l[4] === n && (l[0] === 0 || l[0] === 1 && (n === 3 || /下巴/.test(l[1]) && !c.head)));
  if (n === 4) L.forEach(l => { if (/^SID/.test(l[1])) l[1] = `SID 還沒調好（目前 ${h.k.toFixed(0)} cm）`; });
  if (n === 4 && !s.fld) return [[0, '照野還沒有調整', '曝光前，請先將照野範圍調整至適當大小。'], ...L.filter(l => !/範圍被切|照野開/.test(l[1]))];
  return L;
}
/* 同一件事在步驟紀錄和最後結果的說法不同，用 fam 歸成同一項，才不會重複扣分 */
const fam = t => /管球朝向/.test(t) ? 'base' : /姓名|生日|身分/.test(t) ? 'id' : /檢查單$|檢查單太晚/.test(t) ? 'part' : /床面上|托盤|片匣位置/.test(t) ? 'tray' : /中心|管球左右|沒有對著片匣/.test(t) ? 'cen' : t.replace(/（.*?）|[\d.°]+/g, '');
function dock(n, L) { for (const [, t] of L) { const k = (n > 5 ? n : '') + fam(t); if (!S.ded[k]) S.ded[k] = [n, n > 5 ? PTS.miss : PTS.small, t]; } }
/* 最後仍沒做好的只算在最後結果；太晚才補做好的才算過程紀錄，合計最多扣 PTS.cap */
function dedOf(all) { const bad = new Set(all.filter(l => l[0] < 2).map(l => fam(l[1]))); let left = PTS.cap; return Object.values(S.ded).filter(d => d[0] > 5 || !bad.has(fam(d[2]))).map(d => { if (d[0] > 5) return d; const v = Math.min(d[1], left); left -= v; return [d[0], v, d[2]]; }); }
/* 呼吸沒配合好而重照：S.redo 1 還沒跟病人說明，2 已說明、還要重新下呼吸指令。只提醒，不另外扣分 */
const AGAIN = /再.{0,3}(照|拍|來|一次|一張)|重(照|拍|來|新)|多(照|拍)|剛(剛|才).{0,8}(動|模糊|清楚)|上一張|模糊|(有|會)動到/, AGAINQ = '可以說：「剛剛呼吸有動到，影像不清楚，要再照一張」';
const redoMsg = () => S.step !== 5 ? '' : !S.redo ? S.early && !S.hold && C().breath ? `<b>病人已經恢復呼吸了</b><ul><li>剛才的閉氣指令已經失效，曝光前要重新說一次${X ? '' : `<small>可以說：「${C().breathQ}」</small>`}</li></ul>` : '' : S.redo === 1 ? `<b>重照前，要先再跟病人說一次</b><ul><li>告訴病人剛才沒有照好，要再照一張${X ? '' : `<small>${AGAINQ}</small>`}</li></ul>` : S.hold ? '' : `<b>已經說明，還要重新下呼吸指令</b><ul><li>上一張的閉氣指令不能沿用${X ? '' : `<small>可以說：「${C().breathQ}」</small>`}</li></ul>`;
/* 病人已就位但設備還沒調好時，隨時可以請病人先離開；固定帶沒繫只提醒，不擋 */
function drawPt() {
  const w = at(), n = S.step, need = w === 'wall' && C().st === 'wall' && !S.strap && (n === 4 || n === 5);
  $('stbox').hidden = !(w === 'wall' && (n === 3 || need)); $('sttx').hidden = !need;
  $('trayn').hidden = !(trayUse() && S.base === 0 && (n === 2 || n === 3)); $('trayn').textContent = TRAYTX;
  $('offbox').hidden = !w || n > 3; $('offbt').textContent = offTxt(); $('ptbar').hidden = $('stbox').hidden && $('offbox').hidden;
  if (n === 2 && w) $('where').textContent = `病人已經${w === 'table' ? '在床上' : '站在立架前'}。設備還要大幅移動時，先請病人${w === 'table' ? '下床' : '到旁邊'}，避免撞到，調好再請病人過來。`;
  if (n > 3 && !w) $('where').textContent = '病人還在旁邊等。按上面的「病人擺位」，請病人就位。';
}
const fldL = l => /^照野還沒有調整/.test(l[1]);
function drawStuck() { if (stuck === 5 && S.step === 5 && !S.pre) { $('must').hidden = false; $('must').innerHTML = '<b>還沒有選擇劑量</b>'; return; } if (redoMsg()) { $('must').hidden = false; $('must').innerHTML = redoMsg(); return; } const L = stuck === 4 && S.step === 4 ? lacks(4).filter(fldL) : []; if (!L.length) stuck = 0; const m = $('must'); m.hidden = !L.length; if (L.length) m.innerHTML = `<b>曝光前還有一件事</b><ul>${L.map(l => `<li>${l[1]}${!X && l[2] ? `<small>${l[2]}</small>` : ''}</li>`).join('')}</ul>`; }
function goStep(n) {
  if (n > 5) return;
  for (let k = S.step; k < n; k++) {
    if (k === 4 && lacks(4).some(fldL)) { if (S.step !== 4) toStep(4); stuck = 4; tab = 'exp'; $('body').scrollTop = 0; return; }
  }
  toStep(n);
}
function toStep(n) {
  stuck = 0; release('我先呼吸一下。'); S.step = n; if (n > 2 && !seeIR() && Math.abs(S.z) <= MID) S.z = 0; if (view !== 'beam') { if (n === 2) setView('all'); else if (n > 2 && at()) setView('pt'); } if (n === 4) { tab = 'fine'; vis.mark = 1; } if (n === 2) tab = 'tube'; drawTop(); $('body').scrollTop = 0; }
/* 閉氣是曝光前最後一步：之後再調整姿勢或設備，或超過 HOLDS 秒，病人就恢復呼吸 */
const HOLDS = 15; let heldAt = 0;
function release(t) { if (S.hold) { S.early = 1; const a = `呼……${t}`; log.push([0, a]); say(`病人：「${a}」`); } S.hold = 0; S.ph = ''; }
const bodyKey = () => JSON.stringify({ ...S, ph: 0, hold: 0, early: 0, sw: 0 });
const fireText = () => { $('fire').textContent = S.step < 5 ? `下一步：${STEPS[S.step + 1][0]}` : S.hold ? `曝光（病人閉氣中，剩 ${Math.max(0, Math.ceil(HOLDS - (Date.now() - heldAt) / 1000))} 秒）` : '曝光'; };
setInterval(() => { if (!S.hold || $('dlg').open || busy) return; if (Date.now() - heldAt > HOLDS * 1000) { release('我憋不住了。'); draw(); } fireText(); }, 250);
function talk(v) {
  const held = S.hold, ph = S.ph, k = bodyKey(), st0 = S.step, id0 = S.idN && S.idB, pt0 = S.part, w0 = S.where; S.hold = 0; const re = S.redo === 1 && AGAIN.test(v), cmd = /吸氣|吸飽|吐氣|憋|閉氣|閉住|屏/.test(v); let a = re && !cmd ? '' : hear(v), rel = 0;
  if (re) { S.redo = 2; a = '好，這次我會照你說的做。' + a; }
  if (S.hold && st0 < 5) { S.hold = 0; S.ph = ''; S.early = 1; a += '（還沒要曝光，病人憋不住，先恢復呼吸了）'; } else if (S.hold) { heldAt = Date.now(); S.early = 0; } else if (held && S.ph === ph && !/呼吸|吸|吐/.test(v)) { if (bodyKey() === k) S.hold = 1; else rel = 1; }
  if (!id0 && S.idN && S.idB && w0 !== 'away') S.idLate = 1; if (!pt0 && S.part && w0 !== 'away') S.partLate = 1;
  if (w0 === 'away' && at()) dock(2, lacks(2));
  if (w0 !== S.where) { if (view !== 'beam') setView(at() ? 'pt' : 'all'); }
  if (rel) { S.early = 1; S.ph = ''; a = '呼……' + a; }
  if (C().any) S.side = C().head ? (S.hb ? -Math.sign(S.hb) : S.side) : S.where === 'w-right' ? -1 : 1;
  log.push([1, v], [0, a]); log = log.slice(-40); say(`病人：「${a}」`); draw(); if (S.step !== 2 && S.step !== 4) $('body').scrollTop = 1e6; }
const ACT = {
  strap: ['繫上防跌固定帶', () => { S.strap = S.strap ? 0 : 1; }, () => !!S.strap],
  top1: ['放在床面上', () => { S.top = 1; }, () => !!S.top], top0: ['放床下托盤（有濾線柵）', () => { S.top = 0; }, () => !S.top],
  b90: ['轉向立架', () => base2(90), () => S.base === 90], b0: ['朝下對床台', () => base2(0), () => S.base === 0],
};
function mv(d) { const g = Math.sign(poseOf(S).x[2]) || 1; S.off = Math.max(-28, Math.min(28, S.off + d * g)); }
function base2(b) { if (S.base === b) return; S.base = b; S.ang = 0; const p = PARK[b ? 'wall' : 'table']; S.x = p.x; S.y = p.y; if (view !== 'beam') setView(view); }
const SL = {
  wh: ['立架高度（影像板中心離地）', 70, 185, 1, 'cm'], th: ['床台高度', 55, 95, 1, 'cm'], tx: ['床面縱向（往腳側為正）', -35, 35, 1, 'cm'], tz: ['床面橫向', -12, 12, 1, 'cm'],
  hd: ['頭部旋轉', -20, 20, 1, '°'], ht: ['頭部側傾', -15, 15, 1, '°'], chin: ['下巴抬收', -15, 35, 1, '°'], obl: ['身體斜角', 0, 75, 1, '°'], hrot: ['手的側轉', 0, 120, 1, '°'], kf: ['膝蓋彎曲', 0, 90, 5, '°'], toe: ['下肢旋轉', -25, 35, 1, '°'], cz: ['片匣橫向', -20, 20, .5, 'cm'],
  off: ['病人左右站位', -28, 28, 1, 'cm'], tray: ['床下片匣位置（往腳側為正）', 25, 185, .5, 'cm'], x: ['', -110, 200, 1, 'cm'], y: ['', 40, 215, 1, 'cm'], z: ['管球橫向（0 為中線）', -35, 35, .5, 'cm'], ang: ['管球角度', -45, 45, 1, '°'], w: ['照野寬', 5, 43, .5, 'cm'], h: ['照野長', 5, 43, .5, 'cm']
};
const angT = v => v ? (v > 0 ? '向頭 ' : '向足 ') + Math.abs(v) + '°' : '0°（垂直）';
const headTxt = k => { const v = S[k]; if (X) return ''; return k === 'hd' ? `臉偏${v > 0 ? '左' : v < 0 ? '右' : ''}${v ? ' ' + Math.abs(v) + '°' : ''}`.replace(/^臉偏$/, '0°') : k === 'ht' ? (v ? `頭頂倒向${v > 0 ? '右' : '左'} ${Math.abs(v)}°` : '0°') : v ? `${v > 0 ? '抬高' : '內收'} ${Math.abs(v)}°` : 'OML 垂直身體長軸'; };
const slN = k => k === 'toe' && S.out ? '小腿前後轉動' : k === 'toe' && S.where === 't-lat' ? '骨盆和腿前後轉動' : k === 'hd' ? '頭部左右旋轉' : k === 'ht' ? '頭部側傾' : k === 'chin' ? '下巴抬高或內收' : k === 'tray' && S.top ? '床面片匣縱向（往腳側為正）' : k === 'obl' ? `身體斜角${S.near ? `（${LR(S.near)}肩靠板）` : ''}` : k === 'x' ? (S.base ? '管球遠近（改變 SID）' : '管球縱向（往腳側為正）') : k === 'y' ? (S.base ? '管球高度' : '管球高度（改變 SID）') : SL[k][0];
const bt = a => `<div class="bt">${a.map(k => `<button data-a="${k}" id="a-${k}">${ACT[k][0]}</button>`).join('')}</div>`;
const sl = a => a.map(k => `<div class="sl"><label for="s-${k}"><span id="n-${k}"></span><output id="o-${k}"></output></label><button data-d="${k}" data-s="-1" aria-label="減少">−</button><input type="range" id="s-${k}" min="${SL[k][1]}" max="${SL[k][2]}" step="${SL[k][3]}"><button data-d="${k}" data-s="1" aria-label="增加">＋</button></div>`).join('');
const TABS = { 2: { tube: '管球', eq: '立架／床台' }, 4: { fine: '微調', exp: '照野', tube: '管球', eq: '立架／床台' } };
$('body').innerHTML = `<div id="must" role="alert" hidden></div><div id="ptbar"><div id="stbox" hidden><p id="sttx">病人還沒繫防跌固定帶，站不穩時可能往後倒。</p>${bt(['strap'])}</div><div id="offbox" hidden><button id="offbt" data-leave="1"></button></div></div><p id="where" class="note"></p><p id="trayn" role="status" hidden></p><div id="tabs" class="tabs" role="group" aria-label="設備"></div>
<section id="t-con"><h2>選擇劑量</h2><div class="pre">${Object.entries(PRE).map(([k, v]) => `<button data-pre="${k}">${v[0]}</button>`).join('')}</div><p class="note" id="prenote"></p></section><section id="t-pt"><div id="log" role="log" aria-label="對話紀錄"></div></section>
<div id="lock" hidden><p id="locktx"></p><button data-st="2">回「調整設備」，或請病人先離開</button></div><section id="t-fine"><div id="fine"></div>${sl(['off'])}<p class="note" id="fnote"></p><div id="hp"><h2>用手協助病人調整</h2>${sl(['hd', 'ht', 'chin', 'obl', 'toe', 'kf', 'hrot'])}</div></section>
<section id="t-tube"><div id="turnto"><h2>管球朝向</h2>${bt(['b90', 'b0'])}</div><h2>位置與角度</h2><div id="h-tube">${sl(['ang', 'x', 'y', 'z'])}</div><p class="note">管球打角度後，中心線落在片匣上的位置會跟著偏移，片匣要跟著調整。SID 沿中心線計算。</p></section>
<section id="t-eq"><h2>立式攝影架</h2><div id="h-wall">${sl(['wh'])}</div><h2>床台</h2><div id="h-table">${sl(['tray', 'cz', 'th', 'tx', 'tz'])}</div><h2>片匣位置</h2>${bt(['top1', 'top0'])}<p class="note">床下片匣裝在床台，移動床面時不會跟著動；放在床面上的片匣會跟著床面走。對中心：床下片匣把手上的白線、立架外框的刻度，都要和管球打出的紅線對齊；放在床面上的片匣，用光照野的十字線對片匣的白色十字。橘色框是片匣的實際位置（考試時不顯示）。</p></section>
<section id="t-exp"><h2>光照野大小（在片匣平面）</h2>${sl(['w', 'h'])}<p class="note">影像範圍就是光照野的範圍，只要照野沒有超出橘色的片匣框。</p></section>`;
/* 微調時把常用的滑桿搬到最前面；只在步驟或朝向改變時搬動，拖曳中不受影響 */
const HOME = { 'h-tube': ['ang', 'x', 'y', 'z'], 'h-wall': ['wh'], 'h-table': ['tray', 'cz', 'th', 'tx', 'tz'] }; let lay = '';
const row = k => $('s-' + k).closest('.sl');
function layout() {
  const c = C(), sh = { off: locked() && S.base === 90, hd: c.head, ht: c.head, chin: c.head, obl: c.obl && S.near, toe: c.toe && /sup|long/.test(S.where) || S.where === 't-lat' || S.out, kf: S.where === 't-lat', hrot: c.hr && S.hs }; for (const x in sh) row(x).hidden = !sh[x]; $('hp').hidden = !at() || !Object.values(sh).some(Boolean); row('cz').hidden = !S.top; for (const x of ['x', 'z']) row(x).hidden = lockK(x); $('turnto').hidden = locked(); $('lock').hidden = !locked() || tab === 'exp'; $('locktx').textContent = locked() ? lockTxt() : '';
  const k = S.step === 4 ? 'f' + S.base : 'home'; if (k === lay) return; lay = k; for (const h in HOME) HOME[h].forEach(x => $(h).append(row(x)));
  if (S.step === 4) (S.base ? ['wh', 'y', 'x'] : ['tx', 'tz']).forEach(x => $('fine').append(row(x)));
  for (const h in HOME) $(h).previousElementSibling.hidden = !$(h).children.length;
  $('fnote').textContent = S.base ? '立架和管球要一起對到同一個高度，再把管球推到正確的 SID。' : S.top ? '床面帶著病人和床面上的片匣移動，管球不動。' : '床面帶著病人移動，管球和床下片匣不動。';
}
let quitting = 0;
function drawMode() {
  const m = $('mode'), k = X ? `x${X.i}${quitting}` : 'p' + S.n; if (m.k === k) return; m.k = k;
  m.innerHTML = X ? `<span>模擬考試 第 ${XG().g + 1}／${SET.length} 題，${SET[XG().g][0]}${XG().n > 1 ? `，第 ${XG().k + 1}／${XG().n} 張` : ''}</span><button data-quit="1">${quitting ? '確定結束？' : '結束考試'}</button>`
    : `<select id="pick" aria-label="練習的檢查">${SET.map(([g, l]) => `<optgroup label="${g}">${[...new Set(l.flat())].map(i => { const n = idx(i); return `<option value="${n}" ${n === S.n ? 'selected' : ''}>練習：${CASES[n].name}</option>`; }).join('')}</optgroup>`).join('')}</select><button data-exam="1">模擬考試 7 題</button>`;
}
/* q 依序列出每一張：g 是第幾題，k 是該題的第幾張，n 是該題共幾張 */
function startExam() { X = { i: 0, res: [], q: SET.flatMap(([, l], g) => { const rn = a => a[Math.floor(Math.random() * a.length)], pt0 = v => CASES[idx(v[0])].part, w = rn([...new Set(l.map(pt0))]), v = rn(l.filter(v => pt0(v) === w)); return v.map((id, k) => ({ id, g, k, n: v.length })); }) }; quitting = 0; const tq = X.q.filter(q => TRAPS[q.id]).map(q => q.id); X.tq = Math.random() < .6 ? tq[Math.floor(Math.random() * tq.length)] : ''; start(idx(X.q[0].id)); }
const XG = () => X.q[X.i], xpos = () => `第 ${XG().g + 1} 題${XG().n > 1 ? `的第 ${XG().k + 1} 張` : ''}`;
/* 同一位病人接著照下一張：身分、檢查單和隨身物品不用重來 */
const nextOf = id => CASES.findIndex(c => (c.after || []).includes(id));
const orderOf = () => { if (X) return X.q.filter(q => q.g === XG().g).map(q => q.id); const c = C(), n = nextOf(c.id); return c.after ? [c.after.includes(S.from) ? S.from : c.after[0], c.id] : n > 0 ? [c.id, CASES[n].id] : [c.id]; };
function carry(n) { const o = S, t = fresh(n); for (const k of ['side', 'scale', 'idN', 'idB', 'part', 'preg', 'item']) t[k] = o[k]; if (CASES[n].fix) t.side = 1; t.step = 2; return t; }
function startNext(n) { const f = C().id; vis.mark = 0; S = carry(n); S.from = f; log = []; tab = 'eq'; Q = null; setView('all'); draw(); }
/* 體表定位線：進入微調自動打開；考試在微調之前不能看 */
const marks = () => !!vis.mark && (!X || S.step > 3);
function drawTop() { $('show').hidden = !!X && S.step < 4;
  $('views').innerHTML = Object.entries(VIEWS).map(([k, v]) => `<button data-v="${k}" aria-pressed="${view === k}">${v[0]}</button>`).join('') + (X ? '' : '<button data-tour="1" id="tourbt">操作教學</button>') + `<p id="vcap">${VIEWS[view][0]}：${VIEWS[view][1]}</p>`;
  $('show').innerHTML = [['ray', '顯示中心線和片匣'], ['mark', '顯示體表定位線']].filter(([k]) => !X || k === 'mark').map(([k, v]) => `<button data-w="${k}" aria-pressed="${!!vis[k]}">${v}</button>`).join('');
}
function draw() {
  const c = C(); $('sheet').innerHTML = `<b>${cname()}</b><p><span class="how">${how(c)}</span>部位 ${c.part}</p>${orderOf().length > 1 ? `<p>這張單照 ${orderOf().map(i => CASES[idx(i)].name).join('、')}</p>` : ''}<p class="pid"><b>${c.who}</b>${c.sex}，${ageOf(c)} 歲<br><span class="dob">生日 ${dobTxt(c)}</span></p>`;
  { const b = document.body.classList; b.toggle('exam', !!X); b.toggle('s2', S.step > 1); b.toggle('talks', !TABS[S.step]); b.toggle('talked', !TABS[S.step] && !!log.length && !(S.step > 3 && !at())); }
  drawMode(); drawStuck(); { const ok = S.step === 1 && !lacks(1).length, n = $('next'); n.hidden = S.step > 4; n.className = ok ? 'ok' : ''; const nod = S.step === 1 && S.nod && !X; n.textContent = nod ? '要請病人自己說出姓名和生日，再和檢查單對照。' : ok ? `確認完成，請按下面的「下一步：${STEPS[2][0]}」` : S.step < 5 ? `做好後，按下面的「下一步：${STEPS[S.step + 1][0]}」` : ''; $('fire').classList.toggle('go', ok); } $('show').hidden = !!X && S.step < 4; const tb = TABS[S.step]; if (tb && !tb[tab]) tab = Object.keys(tb)[0]; layout();
  $('tabs').innerHTML = tb ? Object.entries(tb).map(([k, v]) => `<button data-t="${k}" aria-pressed="${k === tab}">${v}</button>`).join('') : ''; for (const k of ['fine', 'tube', 'eq', 'exp']) $('t-' + k).hidden = !tb || k !== tab;
  $('tabs').hidden = !tb; $('ask').hidden = !!tb && !talk4(); $('t-pt').hidden = !!tb; $('t-con').hidden = S.step !== 5; $('where').textContent = S.step === 2 && C().st === 'table' ? `病人先在旁邊等。在畫面上直接拖動機器，或用下面的滑桿，把管球和片匣的中心對好${lies(C()) ? '，管球拉高，留空間讓病人躺上去' : ''}。` : STEPS[S.step][1] || fineTxt(); drawPt();
  $('steps').innerHTML = STEPS.slice(1).map((x, i) => `<button data-st="${i + 1}" id="st-${i + 1}" ${S.step === i + 1 ? 'aria-current="step"' : ''} class="${i + 1 < S.step ? 'past' : ''}"><i>${i + 1}</i><span>${x[0]}</span></button>`).join('');
  document.querySelectorAll('[data-a]').forEach(b => { const f = ACT[b.dataset.a][2]; if (f) b.setAttribute('aria-pressed', !!f()); });
  document.querySelectorAll('[data-pre]').forEach(b => b.setAttribute('aria-pressed', S.pre === b.dataset.pre)); $('prenote').textContent = S.pre ? `${PRE[S.pre][0]}：${S.kvp} kVp、${MAS[S.mi]} mAs` : '依照射部位選一個，再下呼吸指令。';
  for (const k in SL) { $('s-' + k).value = S[k]; $('n-' + k).textContent = slN(k); $('o-' + k).textContent = /^(hd|ht|chin)$/.test(k) ? headTxt(k) : k === 'toe' && (S.where === 't-lat' || S.out) ? (X ? '' : S.toe ? `${S.toe > 0 ? '往前倒' : '往後仰'} ${Math.abs(S.toe)}°` : '正側面') : k === 'hrot' ? (X ? '' : S.hrot === 0 ? '手掌平放' : S.hrot === 90 ? '正側面' : S.hrot + '°') : k === 'kf' ? S.kf + '°' : k === 'toe' ? (S.toe > 0 ? '內轉 ' : S.toe < 0 ? '外轉 ' : '') + Math.abs(S.toe) + '°' : k === 'obl' ? S.obl + '°' : k === 'ang' ? angT(S.ang) : k === 'mi' ? MAS[S.mi] + ' mAs' : `${S[k]} ${SL[k][4]}`; }
  const t = tubeOf(S), h = hit(t.o, t.d, irOf(S)); $('rs').textContent = h ? h.k.toFixed(0) + ' cm' : '沒有對到'; $('ra').textContent = angT(S.ang); $('rf').textContent = `${S.w} × ${S.h}`; $('log').innerHTML = log.length ? '' : '<p class="note">在下面的欄位對病人說話，病人會照你說的做。忘記的步驟可以隨時退回去補做，來得及就不扣分。</p>'; log.forEach(([me, t]) => $('log').append(Object.assign(document.createElement('p'), { className: me ? 'me' : 'he', textContent: t }))); fireText(); window.claude?.hot?.snapshot?.(() => ({ S, X, tab, vis, log, d: $('cmd').value }));
}
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (b.form?.dataset.qs) return; if (Q1 && $('qtxt')) Q1.txt = $('qtxt').value;
  if (d.skip) { Q1.wait = 0; $('film').replaceChildren(Q1.cv); drawQC(); $('rep').scrollTop = 0; return; } else if (d.ask) { const y = $('rep').scrollTop; qAsk(d.ask); drawQC(); $('rep').scrollTop = y; return; }
  if (d.q) { const y = $('rep').scrollTop; Q1.my[d.q] = d.y; Q1.msg = ''; drawQC(); $('rep').scrollTop = y; return; } else if (d.fix) { const y = $('rep').scrollTop; if (d.fix === 'rec') Q1.rec = 1; else { Q1.side = !Q1.side; paint(Q1); } drawQC(); $('rep').scrollTop = y; return; } else if (d.again) { const o = again; $('dlg').close(); Q1 = o; Q1.msg = ''; $('film').replaceChildren(Q1.cv); drawQC(); $('dlg').showModal(); $('rep').scrollTop = 0; return; } else if (d.end) { endQC(d.end === 'up'); return; } else if (d.tour) { startTour(); return; } else if (d.leave) { talk(LEAVE); return; } else if (d.st) goStep(+d.st); else if (d.t) { tab = d.t; $('body').scrollTop = 0; } else if (d.pre) { release('我先呼吸一下。'); usePre(d.pre); stuck = 0; } else if (d.a) { release('我先呼吸一下。'); ACT[d.a][1](); } else if (d.v) setView(d.v); else if (d.w) { vis[d.w] = !vis[d.w]; drawTop(); } else if (d.d) set(d.d, S[d.d] + d.s * SL[d.d][3]);
  else if (d.exam) { $('dlg').close(); startExam(); return; } else if (d.quit) { if (!quitting) { quitting = 1; drawMode(); return; } X = null; quitting = 0; start(S.n); return; } else if (d.xnext) { $('dlg').close(); xstep(); return; } else if (d.pair) { $('dlg').close(); startNext(+d.pair); return; } else if (d.xend) { $('dlg').close(); X = null; start(0); return; }
  else if (d.next) { $('dlg').close(); start(ORDER[(ORDER.indexOf(S.n) + 1) % ORDER.length]); return; } else if (d.back) { $('dlg').close(); goStep(+d.back); } else if (d.go) { $('dlg').close(); start(+d.go); return; } else return; draw();
});
$('rep').addEventListener('submit', e => { e.preventDefault(); const v = $('qtxt').value.trim(); if (!v || !Q1) return; const w = Q1.wait, y = $('rep').scrollTop; qTalk(v); drawQC(); $('rep').scrollTop = w ? 0 : y; $('qtxt').focus({ preventScroll: true }); fit(); });
function set(k, v) { if (lockK(k)) return; if (k === 'w' || k === 'h') { S.fld = 1; } if (S.hold) release('我先呼吸一下。'); const was = S[k]; S[k] = Math.min(SL[k][2], Math.max(SL[k][1], v));
  if (S.top) { if (k === 'tx') S.tray += S.tx - was; if (k === 'tz') S.cz += S.tz - was; }   // 放在床板上的片匣跟著床板走；床下片匣固定在床台
  if (k === 'obl') S.yaw = -S.near * S.obl; draw(); }
$('mode').addEventListener('change', e => { if (e.target.id === 'pick') start(+e.target.value); });
$('body').addEventListener('input', e => { const k = e.target.id.slice(2); if (SL[k]) set(k, +e.target.value); });
function start(n) { vis.mark = 0; S = fresh(n); log = []; tab = 'eq'; Q = null; setView('all'); draw(); }

/* ---------- 曝光、成像、回饋 ---------- */
function expose() {
  dock(1, lacks(1)); dock(3, lacks(3).filter(l => /固定帶/.test(l[1]))); S.held = S.hold ? 1 : 0; S.freed = 0;
  const s = S, c = C(), ir = irOf(s), tb = tubeOf(s), h = hit(tb.o, tb.d, ir), wallNow = s.base === 90, there = at() === (wallNow ? 'wall' : 'table'), ps = poseOf(s);
  const inField = inFieldOf(s, tb, h);
  const sit = s.where === 't-sit', iv = sit ? [0, 0, -1] : ir.v, flip = !sit && there && V.dot(ps.x, ir.u) < 0 ? -1 : 1, u = sit ? [1, 0, 0] : V.mul(ir.u, flip);; seenU = u;   // 顯示時病人左側在畫面右側
  let bx0 = 1e9, bx1 = -1e9, by0 = 1e9, by1 = -1e9; for (let a = -IR / 2; a <= IR / 2; a += .5) for (let b = -IR / 2; b <= IR / 2; b += .5) if (inField(V.add(V.add(ir.c, V.mul(u, a)), V.mul(iv, b))) > -.5) { bx0 = Math.min(bx0, a); bx1 = Math.max(bx1, a); by0 = Math.min(by0, b); by1 = Math.max(by1, b); }
  if (bx1 < bx0) { bx0 = by0 = -1; bx1 = by1 = 1; } bx0 = Math.max(-IR / 2, bx0 - .6); by0 = Math.max(-IR / 2, by0 - .6); bx1 = Math.min(IR / 2, bx1 + .6); by1 = Math.min(IR / 2, by1 + .6);
  const px = Math.max(.032, Math.max(bx1 - bx0, by1 - by0) / 760), nx = Math.round((bx1 - bx0) / px), ny = Math.round((by1 - by0) / px);   // 只計算照野範圍，小部位的像素更細
  const p0 = V.add(V.add(ir.c, V.mul(u, bx0)), V.mul(iv, by1)), mask = new Float32Array(nx * ny); let lit = 0;
  for (let j = 0, k = 0; j < ny; j++) for (let i = 0; i < nx; i++, k++) { const m = Math.min(1, Math.max(0, inField(V.add(V.add(p0, V.mul(u, i * px)), V.mul(iv, -j * px))) / .25 + .5)); mask[k] = m; lit += m; }
  let cvs = null, lr = null; const seen = lit > 200;
  if (seen) {
    let att = new Float32Array(nx * ny);
    if (there) { const ph = !s.hold && !c.breath ? [.4] : !s.hold ? [0, .25, .5, .75, 1] : [{ in: 1, out: 0 }[s.ph] ?? .4]; const g = { src: toBody(ps, tb.o), p0: toBody(ps, p0), du: dirBody(ps, V.mul(u, px)), dv: dirBody(ps, V.mul(iv, -px)), nx, ny }; if (s.trap === 'dextro') for (const k of ['src', 'p0', 'du', 'dv']) g[k] = [-g[k][0], g[k][1], g[k][2]];   // 右位心：內臟左右相反
      for (const b of ph) { const a = P.project(P.build(bopt(s, b)), g); for (let k = 0; k < att.length; k++) att[k] += a[k] / ph.length; } }
    const g = P.develop(att, nx, ny, mask, px, h ? P.exposure({ kvp: s.kvp, mas: MAS[s.mi], sid: h.k }, c.ref).rel : 1); cvs = document.createElement('canvas'); cvs.width = nx; cvs.height = ny; const x = cvs.getContext('2d'), im = x.createImageData(nx, ny);
    for (let k = 0; k < g.length; k++) { im.data[k * 4] = im.data[k * 4 + 1] = im.data[k * 4 + 2] = g[k]; im.data[k * 4 + 3] = 255; } x.putImageData(im, 0, 0);
  }
  if (cvs) {                                          // 像 DR 一樣把畫面裁到照野
    let i0 = nx, i1 = 0, j0 = ny, j1 = 0; for (let j = 0, k = 0; j < ny; j++) for (let i = 0; i < nx; i++, k++) if (mask[k] > .5) { i0 = Math.min(i0, i); i1 = Math.max(i1, i); j0 = Math.min(j0, j); j1 = Math.max(j1, j); }
    const o = document.createElement('canvas'), w = o.width = i1 - i0 + 1, hh = o.height = j1 - j0 + 1; o.getContext('2d').drawImage(cvs, i0, j0, w, hh, 0, 0, w, hh); cvs = o;
    if (there) lr = autoMark(c);
  }
  S.redo = S.redoSaid = 0; S.shots++; const G = grade(s, c, ir, tb, h, inField, there, ps, seen); S.ph = ''; S.hold = S.early = S.idLate = S.partLate = 0; lr && seen ? openQC(G, cvs, lr) : report(G, cvs, { head: '需要重照', sub: seen ? '射線範圍內沒有病人。' : '片匣沒有收到射線。', H: [], need: 1, done: 0 });
}
function grade(s, c, ir, tb, h, inField, there, ps, seen) {   // 每一項的第五欄是它屬於哪一步
  let sec = 1;
  const L = [], a = (g, t, d = '', key, n = sec) => L.push([g, t, d, key, n]), st = at(), tbl = c.st === 'table', where = st && s.where.split('-')[1];
  const q1 = x => `可以說：「${x}」`;
  a(s.idN && s.idB ? 2 : 0, s.idN && s.idB ? '病人說的姓名和生日與檢查單相同' : s.idN || s.idB ? `只核對了${s.idN ? '姓名' : '生日'}` : '沒有核對病人身分', s.idN && s.idB ? '' : `要請病人自己說出姓名和生日，再逐項對照檢查單。只問「你是某某嗎」不算核對。${q1('請告訴我你的全名和出生年月日')}`);
  if (s.idN && s.idB && s.idLate) L[L.length - 1] = [1, '核對身分太晚', '病人一進 X 光室就要先核對，確認是本人再開始擺位。', undefined, 1];
  a(!s.part ? 0 : s.partLate ? 1 : 2, !s.part ? '沒有核對檢查單' : s.partLate ? '核對檢查單太晚' : '已和病人核對檢查單', !s.part ? `要問病人知不知道今天照哪個部位，再和檢查單比對。${q1('請問今天要照哪個部位？')}` : s.partLate ? '要和身分一起核對，確認部位後再開始擺位。' : '');
  if (c.f) a(s.preg ? 2 : 0, s.preg ? '已詢問懷孕可能' : '沒有詢問懷孕可能', s.preg ? '' : `育齡女性照腹部前要先問。${q1('請問有沒有可能懷孕？')}`);
  sec = 3; if (c.item) a(s.item ? 0 : 2, s.item ? `${c.itemZh}沒有取下` : '金屬物品已取下', s.item ? `金屬會在影像上留下白色假影。${q1({ necklace: '請把項鍊和金屬飾品拿下來', belt: '請拿掉皮帶，口袋的東西也拿出來', glasses: '請把眼鏡和頭上的飾品拿下來', watch: '請把手錶和戒指拿下來' }[c.item])}` : '', 'art');
  const posOK = st === c.st && c.face.includes(where), tubeOK = (s.base === 90) === !tbl; a(posOK ? 2 : 0, posOK ? '病人位置與檢查單相符' : '病人位置與檢查單不符', posOK ? '' : `${c.name} 要${c.zh}。${q1(sq(c.posQ))}`);
  if (!tubeOK) a(0, '管球朝向不對', tbl ? '這張檢查在床台，管球要朝下。' : '這張檢查在立架，管球要轉向立架。');
  L[L.length - 1][3] = posOK && tubeOK ? undefined : 'cov'; if (!posOK || !tubeOK || !there) { L.part = 1; if (!posOK || !there) L.forEach(l => { if (/位置與檢查單不符/.test(l[1])) l[3] = 'cov'; }); return L; }
  if (c.hand) {
    if (!s.hs) { a(0, '手沒有放到床面上', q1(sq(c.posQ)), 'cov'); L.part = 1; return L; }
    if (s.hs !== s.side) a(0, '照錯邊了', `檢查單是${LR(s.side)}側，照成${LR(s.hs)}側了。`, 'cov');
    if (c.hr) {
      const d = Math.abs(s.hrot - c.hr), g = d <= 3 ? 2 : d <= 7 ? 1 : 0; a(g, g === 2 ? (c.hr === 45 ? '手有斜 45°' : '手有擺成正側面') : c.hr === 45 ? `手的斜角不對（目前約 ${s.hrot}°）` : s.hrot < 60 ? '手沒有側立' : `手沒有擺成正側面（差約 ${d}°）`, g === 2 ? '' : c.hr === 45 ? `應該斜 45°。${s.hrot > 45 ? '轉太多，第三到第五 metacarpals 會重疊太多。' : '轉得不夠，影像會接近 PA。'}${q1('大拇指那側抬高，手斜 45 度')}` : `Distal radius 和 ulna 沒有重疊。${s.hrot < 60 ? q1('手側立起來，大拇指朝上') : '微調時用手輕扶，讓手背垂直床面。'}`, 'rot', d <= 20 ? 4 : 3);
    } else a(s.hrot === 0 ? 2 : 0, s.hrot === 0 ? '手掌有平放' : '手掌沒有平放', s.hrot === 0 ? '' : `手是斜的，metacarpals 會互相重疊。${q1('手掌朝下平放')}`, 'rot');
    if (c.id === 'wrist') a(s.fist ? 2 : 1, s.fist ? '有握拳，手腕貼近片匣' : '沒有請病人握拳', s.fist ? '' : `手指彎起來，carpals 才會貼近片匣，減少放大。${q1('手握拳，手腕貼著床台')}`);
    if (/^hand/.test(c.id)) a(s.spread ? 2 : 1, s.spread ? '手指有張開' : '手指沒有張開', s.spread ? '' : `手指的軟組織會重疊。${q1('手指張開')}`);
  } else if (c.obl) {
    const ok = s.near === s.side, df = Math.abs(s.obl - c.obl[0]), g = !ok ? 0 : df <= c.obl[1] ? 2 : df <= c.obl[2] ? 1 : 0;
    a(g, !s.near ? '身體沒有斜' : !ok ? '靠板的肩膀不對' : g === 2 ? `身體斜角適當（${s.obl}°）` : `身體斜角不對（目前 ${s.obl}°）`, g === 2 ? '' : !s.near || !ok ? `患側肩膀要靠著板子。${q1(sq(c.posQ))}` : `應該斜 45–60°，讓 scapular body 垂直影像板。這位病人約 ${Math.round(c.obl[0])}°，實際以觸摸 scapula 邊緣為準。${s.obl < c.obl[0] ? 'Scapula 和肋骨重疊，Y 字沒有打開。' : '斜太多了。'}`, 'rot', ok && df <= 25 ? 4 : 3);
  } else if (c.roll) {
    const d = Math.abs(s.toe), g = d <= 3 ? 2 : d <= 7 ? 1 : 0; if (where === 'lat' && s.dn !== s.side) a(0, '貼床的側別不對', `檢查單是${LR(s.side)}側，要往${LR(s.side)}側躺。${q1(sq(c.posQ))}`, 'cov');
    if (where === 'long' && !s.out) a(0, '腳沒有轉成側面', q1(sq('{側}腳往外轉，腳踝外側貼著床面')), 'rot'); else a(g, g === 2 ? '腿有擺成正側面' : `腿沒有擺成正側面（${s.toe > 0 ? '往前倒' : '往後仰'} ${d}°）`, g === 2 ? '' : `${c.id === 'kneelat' ? '兩側 femoral condyles 後緣前後錯開，沒有重疊。讓 patella 垂直床面' : 'Fibula 沒有疊在 tibia 後半部，talar dome 也會錯開。讓腳掌和小腿平行床面'}，微調時再用手輕扶調整。`, 'rot', d <= 15 ? 4 : 3);
    if (c.kf) { const f = s.kf < c.kf[0] ? c.kf[0] - s.kf : Math.max(0, s.kf - c.kf[1]), g = !f ? 2 : f <= c.kf[2] ? 1 : 0; a(g, !f ? `膝蓋彎曲適當（${s.kf}°）` : `膝蓋彎曲不對（目前 ${s.kf}°）`, !f ? '' : `應該彎 20–30°，patellofemoral joint 才會打開。${q1('膝蓋彎 25 度')}`, 'rot', f <= 15 ? 4 : 3); }
  } else if (!c.head && Math.abs(s.yaw) > 2) a(0, '身體有旋轉', c.id === 'cslat' ? `兩側 articular pillars 沒有重疊。${q1('身體站直，不要歪')}` : `影像上兩側不對稱。${q1('身體轉正，不要歪')}`, 'rot');
  if (c.arms) { const armOK = c.arms.includes(s.arms); a(armOK ? 2 : 1, armOK ? '手臂姿勢正確' : '手臂姿勢要調整', armOK ? '' : `${q1(c.armQ)}${c.id === 'chest' ? '手背叉腰也可以。' : ''}`); }
  if (!tbl) a(s.strap ? 2 : 1, s.strap ? '有繫防跌固定帶' : '防跌固定帶沒有繫上', s.strap ? '' : '站著照的病人可能站不穩或往後倒，擺好姿勢後先繫上固定帶，再離開病人身邊。');
  if (c.shr) a(s.shr ? 0 : 2, s.shr ? '肩膀沒有放低' : '肩膀有放低', s.shr ? `肩膀蓋住 C6、C7。${q1('肩膀放鬆往下')}` : '', 'cov');
  if (c.hum === 0) a(s.hum ? 0 : 2, s.hum ? '轉動了外傷病人的手臂' : '沒有轉動患側手臂', s.hum ? '懷疑脫臼或骨折時，手臂要維持原來的姿勢。' : '');
  if (c.id === 'chest') a(s.fwd ? 2 : 1, s.fwd ? '肩膀有往前' : '沒有請病人把肩膀往前', s.fwd ? '' : `肩胛骨會疊在肺野上。${q1('肩膀往前貼')}`);
  if (c.chin) a(s.chin >= 10 ? 2 : 1, s.chin >= 10 ? '下巴有抬高' : '沒有請病人抬高下巴', s.chin >= 10 ? '' : `${c.id === 'chest' ? '立架調好高度後，下巴可能蓋到肺尖。' : '下頜會蓋到上段頸椎。'}${q1('下巴抬高')}`, undefined, c.id === 'chest' ? 4 : 3);
  if (c.toe) {
    const [lo, hi, t] = c.toe, g = s.toe >= lo && s.toe <= hi ? 2 : s.toe >= lo - t && s.toe <= hi + t ? 1 : 0, now = s.toe > 0 ? `內轉 ${s.toe}°` : s.toe < 0 ? `外轉 ${-s.toe}°` : '沒有旋轉';
    a(g, g === 2 ? `下肢內轉適當（${s.toe}°）` : `下肢旋轉不對（目前${now}）`, g === 2 ? (c.id === 'pelvis' ? '股骨頸平行影像板，lesser trochanter 藏在骨幹後面。' : '') : `應該內轉約 ${c.id === 'knee' ? '3–5' : c.id === 'ankap' ? '5' : `${lo}–${hi}`}°。${s.toe < lo ? c.toeLo : c.toeHi}${q1(sq(c.toeQ))}`, 'rot', Math.max(lo - s.toe, s.toe - hi) <= 12 ? 4 : 3);
  }
  if (c.dors) a(s.dors ? 2 : 1, s.dors ? '腳板有勾起來' : '腳板沒有勾起來', s.dors ? '' : `Talus 會和跟骨重疊較多。${q1('腳板勾起來')}`);
  if (c.st === 'table') { const w = !!c.top, free = /^knee/.test(c.id); if (w && !s.top) a(2, '片匣放在床下托盤，不扣分', TRAYTX, undefined, 2); else if (!free) a(!!s.top === w ? 2 : 1, !!s.top === w ? '片匣位置適當' : '片匣應放床下托盤', !!s.top === w ? '' : '部位較厚，需要床下的濾線柵減少散射。', undefined, 2); }
  sec = 5; if (c.breath) { const phOK = c.breath.includes(s.ph || 'hold'), ex = q1(c.breathQ);
  a(phOK && s.hold ? 2 : 0, phOK && s.hold ? '呼吸指令正確' : !s.hold && s.early ? '閉氣指令下得太早' : !s.hold && !s.ph ? '沒有下呼吸指令' : !s.hold ? '沒有請病人閉氣' : '呼吸指令不對', phOK && s.hold ? '' : s.early && !s.hold ? `病人在曝光前已經恢復呼吸，影像會模糊。擺位、微調和曝光條件都完成後，按曝光前最後才說。${ex}` : `應該${c.breathZh}。${s.hold ? '' : '沒有閉氣，影像會模糊。'}${ex}`, 'bre'); }
  if (c.id === 'cspine') a(s.sw ? 2 : 1, s.sw ? '有提醒不要吞口水' : '沒有提醒不要吞口水', s.sw ? '' : q1('先不要吞口水'));
  sec = 4; if (!h) { a(0, '中心線沒有對到片匣', '', 'cov'); L.part = 1; return L; }
  if (c.head) {                                      // 頭部：用中心線在頭部三個軸上的分量判斷有沒有擺正
    const o = { chin: s.chin, hy: s.hb + s.hd, ht: s.ht }, d = V.norm(dirBody(ps, tb.d)), as = v => Math.asin(Math.max(-1, Math.min(1, V.dot(d, P.headRot(v, o))))) / D, gr = (v, x, y) => Math.abs(v) <= x ? 2 : Math.abs(v) <= y ? 1 : 0, n = v => Math.abs(Math.round(v)), tune = '微調時可以從管球視角看光照野的十字線，再用手輕扶頭部調整。';
    if (c.head === 'ap') {
      const rt = as([1, 0, 0]), om = as([0, 1, 0]), g1 = gr(rt, 2.5, 6), g2 = gr(s.ht, 3, 7), g3 = gr(om, 3.5, 8);
      a(g1, g1 === 2 ? '頭部沒有旋轉' : `頭部有旋轉（約 ${n(rt)}°）`, g1 === 2 ? '' : `Midsagittal plane 沒有垂直影像板，兩側 orbit 外緣到顱骨外緣的距離會不一樣。${tune}`, 'rot');
      a(g2, g2 === 2 ? '頭部沒有側傾' : `頭部有側傾（約 ${n(s.ht)}°）`, g2 === 2 ? '' : `Midsagittal plane 要和影像板長軸平行，兩側 orbit 才會一樣高。${tune}`, 'rot');
      a(g3, g3 === 2 ? 'OML 垂直影像板' : `OML 沒有垂直影像板（差約 ${n(om)}°）`, g3 === 2 ? '' : `${s.chin > 0 ? `下巴抬太高，petrous ridge 會往 orbit 下方移。${q1('下巴收一點')}` : '下巴收太多，petrous ridge 會往 orbit 上方移，下巴要抬一點。'}`, 'ang');
    } else if (!s.hb) a(0, '頭沒有轉成側面', q1(sq('臉轉過去，{側}側的臉貼著板子')), 'cov', 3);
    else {
      if (s.hb !== -s.side * 90) a(0, '貼板的側別不對', `檢查單是${LR(s.side)}側，要讓${LR(s.side)}側的臉貼著板子。`, 'cov', 3);
      const rt = as([0, 0, 1]), tl = as([0, 1, 0]), g1 = gr(rt, 2.5, 6), g2 = gr(tl, 2.5, 6), g3 = Math.abs(s.chin) <= 5 ? 2 : 1;
      a(g1, g1 === 2 ? '頭部沒有旋轉' : `頭部有旋轉（約 ${n(rt)}°）`, g1 === 2 ? '' : `兩側 mandibular ramus 和 orbital roof 會前後錯開，沒有重疊。${tune}`, 'rot');
      a(g2, g2 === 2 ? '頭部沒有側傾' : `頭部有側傾（約 ${n(tl)}°）`, g2 === 2 ? '' : `Interpupillary line 沒有垂直影像板，兩側 orbital roof 會上下錯開。${tune}`, 'rot');
      a(g3, g3 === 2 ? '下巴高度適當' : s.chin > 0 ? '下巴抬太高' : '下巴收太多', g3 === 2 ? '' : 'IOML 要和影像板的短軸平行。', 'ang');
    }
  }
  const angOK = !c.ang || s.ang >= c.ang[0] && s.ang <= c.ang[1]; if (c.ang) a(angOK ? 2 : 0, angOK ? `管球角度正確（${angT(s.ang)}）` : `管球角度不對（目前${angT(s.ang)}）`, angOK ? '' : c.ang[0] > 0 ? `應該向頭 ${c.ang[0]}–${c.ang[1]}°，${c.angWhy || '讓椎間隙打開'}。` : '這張檢查的中心線要垂直片匣。', 'ang');
  const sd = Math.abs(h.k - c.sid[0]); a(sd <= c.sid[1] ? 2 : 0, `SID ${h.k.toFixed(0)} cm`, sd <= c.sid[1] ? '' : `建議 ${c.sid[0]} cm，誤差 ${c.sid[1]} cm 內。${h.k < c.sid[0] ? '太近，放大率會變大。' : '太遠，劑量會不足。'}`);
  const { DI } = P.exposure({ kvp: s.kvp, mas: MAS[s.mi], sid: h.k }, c.ref), dk = Math.abs(s.kvp - c.ref.kvp) <= 10, pk = s.pre === preOf(c), dg = Math.abs(DI) <= 1 ? 2 : DI < -3 || DI > 6 ? 0 : 1;   // 過量但未飽和不必重照，與 Portable 一致
  a(dg === 2 && !(dk && pk) ? 1 : dg, `${pk ? '' : `劑量選成 ${PRE[s.pre]?.[0]}，`}DI ${DI > .05 ? '+' : ''}${(Math.round(DI * 10) / 10 || 0).toFixed(1)}（${s.kvp} kVp，${MAS[s.mi]} mAs）`, dg === 2 && dk && pk ? '' : `${pk ? '' : `這張要選 ${PRE[preOf(c)][0]}。`}${DI < -1 ? '劑量偏低，影像雜訊變多。' : DI > 1 ? '劑量偏高，DR 影像看起來正常，但病人多受了劑量。' : dk ? '' : 'kVp 與參考值差距較大，會改變對比。'}教學參考 ${c.ref.kvp} kVp、${c.ref.mas} mAs、SID ${c.ref.sid} cm。`, 'exp', 5);
  // 中心線與目標點：在通過目標點、平行片匣的平面上量
  const bo = bopt(s, c.breath && s.ph === 'in' ? 1 : c.breath && s.ph === 'out' ? 0 : .4), tg = toRoom(ps, P.mark(c.cr, bo)), q = V.add(tb.o, V.mul(tb.d, V.dot(V.sub(tg, tb.o), ir.n) / V.dot(tb.d, ir.n))), e = V.sub(q, tg), ev = V.dot(e, ir.v), sd9 = s.where === 't-lat' || c.id === 'cslat', eu = V.dot(e, sd9 ? ps.z : ps.x);
  const say1 = (n, a, b) => Math.abs(n) >= 1 ? `偏病人${n > 0 ? a : b} ${Math.abs(n).toFixed(0)} cm` : '', w1 = [say1(ev, '頭側', '腳側'), sd9 ? say1(eu, '前側', '後側') : say1(eu, '左側', '右側')].filter(Boolean).join('，'), er = Math.hypot(ev, eu);
  a(er <= 2.5 ? 2 : er <= 5 ? 1 : 0, er <= 2.5 ? '中心線對準定位點' : '中心線沒有對準定位點', er <= 2.5 ? '' : `應對 ${c.crZh}，${c.hand ? `目前偏了 ${er.toFixed(0)} cm` : `目前${w1}`}。`);
  if (c.sided && !c.hand && !c.head && !sd9) { const ot = toRoom(ps, P.mark(c.cr, { ...bo, side: -s.side })); if (V.len(V.sub(V.sub(q, ot), V.mul(tb.d, V.dot(V.sub(q, ot), tb.d)))) < er - 2) a(0, '照錯邊了', `檢查單是${LR(s.side)}側，中心線對到${LR(-s.side)}側了。`, 'cov'); }
  const f = V.sub(h.p, ir.c), fv = V.dot(f, ir.v), fu = V.dot(f, ir.u), fr = Math.hypot(fv, fu), w2 = [Math.abs(fv) >= 1 ? `${S.base ? (fv > 0 ? '上方' : '下方') : fv > 0 ? '頭側' : '腳側'} ${Math.abs(fv).toFixed(0)} cm` : '', Math.abs(fu) >= 1 ? `橫向 ${Math.abs(fu).toFixed(0)} cm` : ''].filter(Boolean).join('，');
  a(fr <= 2.5 ? 2 : fr <= 5 ? 1 : 0, fr <= 2.5 ? '片匣中心對準中心線' : '片匣沒有對準中心線', fr <= 2.5 ? '' : `中心線落在片匣中心的${w2}。${tbl ? '移動片匣或管球。' : '調整立架或管球高度。'}`);
  const miss = c.need.map(n => { const r = toRoom(ps, P.mark(n, bo)), p = hit(tb.o, V.norm(V.sub(r, tb.o)), ir); if (!p) return 'both'; const g = V.sub(p.p, ir.c); const i = Math.abs(V.dot(g, ir.u)) > IR / 2 || Math.abs(V.dot(g, ir.v)) > IR / 2, f = inField(r) < 0; return i && f ? 'both' : i ? 'ir' : f ? 'f' : ''; }).filter(Boolean);
  const byIR = miss.some(n => n !== 'f'), byF = miss.some(n => n !== 'ir');
  a(miss.length ? 0 : 2, miss.length ? '該照到的範圍被切掉了' : '範圍完整', miss.length ? `要包含${c.needZh}。${byIR ? `有一部分落在片匣外面，要移動片匣去對準部位。` : ''}${byF ? '有一部分被照野切掉，要把照野開大或移動中心線。' : ''}` : '', 'cov');
  const big = c.fmax && (s.w > c.fmax[0] || s.h > c.fmax[1]); a(byF ? 0 : big ? 1 : 2, byF ? '照野開得太小或沒有對準' : big ? '照野開得比需要的大' : '照野大小適當', byF ? '該照到的部位有一部分在照野外面。' : big ? c.fTxt : '');
  L.DI = DI; return L;
}
/* 儀器會自動把影像翻到標準方向並標上左右；約四成標示印錯邊（side），讓學生練習核對 */
function autoMark(c) { const p = Math.random(); return p < .6 || S.trap === 'dextro' ? 'ok' : 'side'; }
const letter = o => C().sided ? (S.side > 0) !== !!o.side ? 'L' : 'R' : 'R';
function paint(o) {
  const w = o.raw.width, h = o.raw.height, x = o.cv.getContext('2d'); o.cv.width = w; o.cv.height = h; x.save(); if (o.flip) { x.translate(w, 0); x.scale(-1, 1); } x.drawImage(o.raw, 0, 0); x.restore();
  x.fillStyle = '#fff'; x.font = '700 34px Arial'; const rt = o.side && !C().sided; x.textAlign = rt ? 'right' : 'left'; x.fillText(letter(o), rt ? w - 12 : 12, 42);
}
/* QC 影像：逐項判讀、修正標示，全部判讀完才能上傳 PACS 或退片重照 */
const QC = { cov: ['Coverage', '該照的範圍都在嗎'], rot: ['Rotation', '身體有沒有轉'], ang: ['Angulation', '管球角度是否適當'], bre: ['Respiration／motion', '呼吸時機、有沒有模糊'], exp: ['Exposure', 'DI 與雜訊'], art: ['Artifact', '有沒有異物'] };
let Q1 = null, again = null, seenU = [0, 0, 1];
const faceRight = () => { const c = C(); if (!c.any) return false; const p = poseOf(S), z = c.head ? P.headRot([0, 0, 1], { hy: S.hb + S.hd }) : [0, 0, 1]; return V.dot(V.add(V.add(V.mul(p.x, z[0]), V.mul(p.y, z[1])), V.mul(p.z, z[2])), seenU) > 0; };
function openQC(L, raw, lr) { S.step = 6; Q1 = { L, raw, lr, flip: faceRight(), side: lr === 'side', log: [], txt: '', wait: S.held ? 1 : 0, cv: document.createElement('canvas'), my: {}, rec: 0, msg: '' }; paint(Q1); $('film').replaceChildren(Q1.wait ? Object.assign(document.createElement('p'), { textContent: '影像處理中' }) : Q1.cv); drawQC(); $('dlg').showModal(); $('rep').focus({ preventScroll: true }); $('rep').scrollTop = 0; draw(); }
const chat = o => `${o.log.length ? `<div class="chat">${o.log.map(([k, t]) => `<p class="${k ? 'me' : 'he'}">${t.replace(/[&<>]/g, x => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[x])}</p>`).join('')}</div>` : ''}<form data-qs="1"><input id="qtxt" aria-label="對病人說" autocomplete="off" placeholder="對病人說…" value="${o.txt.replace(/["&<]/g, '')}"><button>說</button></form>`;
/* 曝光後：先請病人恢復呼吸，之後可以問病人、問醫師或查舊片 */
function qTalk(v) {
  const o = Q1, me = t => o.log.push([1, t]), he = t => o.log.push([0, t]), T = TRAP[S.trap], has = r => r.test(v), rel = has(/呼吸|喘|吸氣|吐氣|換氣|放鬆|休息/) && !has(/不要|別|憋|閉|屏/) || has(/不(用|必|需要).{0,3}(憋|閉)|(憋|閉)氣.{0,4}(結束|完)|別憋/); me(v); o.txt = '';
  if (o.wait) { if (rel) { o.wait = 0; S.freed = 1; he('呼……好，謝謝。'); $('film').replaceChildren(o.cv); } else he('（病人還憋著氣，等你說可以呼吸）'); return; }
  if (AGAIN.test(v) && !/開刀|手術|裝/.test(v)) { S.redoSaid = 1; he('好，這次我會照你說的做。'); return; }
  const heart = has(/心臟|右位|左右相反|內臟|器官/), op = has(/開(過)?刀|手術|植入|裝(過|了|有|什|東)|節律|支架|人工|骨釘|鋼釘|鋼板|關節|金屬|螺絲|體內|身體裡/), gen = has(/知道|特別|異常|以前|之前|病史|醫(生|師)|疾病|不一樣/);
  if (T && (gen || (S.trap === 'dextro' ? heart : op))) { S.asked = 1; he(S.know ? T.yes : T.no); }
  else if (heart) he('我的心臟？沒聽說有什麼不一樣。'); else if (op) he('沒有，我沒有開過刀，身體裡也沒有裝東西。'); else if (gen) he('沒有，沒什麼特別的。'); else if (rel) he('好，謝謝。'); else he('不好意思，我聽不太懂，可以再說清楚一點嗎？');
}
function qAsk(k) { const T = TRAP[S.trap]; if (T) S.src = 1; Q1.log.push([1, k === 'doc' ? '（詢問醫師）' : '（查詢舊片）'], [0, k === 'doc' ? `醫師：「${T ? T.doc : '沒有特別的病史，請依影像判斷。'}」` : `舊片：${T ? T.old : '和這張比對，沒有特別發現。'}`]); }
function drawWait() { const o = Q1; $('rep').innerHTML = `<h2>曝光完成</h2><p class="note">病人還在閉氣，影像正在處理。你要對病人說什麼？</p>${chat(o)}<div class="bt"><button data-skip="1">直接看影像</button></div>`; }
function drawQC() {
  if (Q1.wait) { drawWait(); return; }
  const o = Q1, c = C(), b = (k, v, t) => `<button data-q="${k}" data-y="${v}" aria-pressed="${o.my[k] === v}">${t}</button>`;
  $('rep').innerHTML = `<h2>QC 影像</h2><p class="note">${cname()}，第 ${S.shots} 次曝光。系統已自動翻轉影像並標上 ${C().sided ? '左右' : 'R'}。${o.L.DI === undefined ? '' : `DI ${o.L.DI > .05 ? '+' : ''}${(Math.round(o.L.DI * 10) / 10 || 0).toFixed(1)}。`}逐項判讀後，再決定上傳或重照。</p>
${Object.entries(QC).map(([k, v]) => `<div class="q"><span>${v[0]}<small>${v[1]}</small></span>${b(k, 'ok', '合格') + b(k, 'bad', '不合格')}</div>`).join('')}
<h2 class="sub">Side marker</h2><p class="note">以上傳時的標示評分。</p><div class="bt">${c.sided ? `<button data-fix="side">把標示改成 ${letter({ side: !o.side })}</button>` : '<button data-fix="side">把 R 移到另一側</button>'}<button data-fix="rec">${c.sided ? '查看檢查設定' : '查看投照方向設定'}</button></div>${o.rec ? `<p class="recd">${recText(o)}</p>` : ''}
<h2 class="sub">有疑問時再確認</h2>${chat(o)}<div class="bt"><button data-ask="doc">詢問醫師</button><button data-ask="old">查詢舊片</button></div>
<p class="qmsg" role="alert">${o.msg}</p><div class="bt"><button data-end="up" class="pri">上傳 PACS</button><button data-end="re">不合格，要重照</button></div>`;
}
const proj = () => C().proj;
const recText = o => C().fix ? `病人${LR(S.side)}側貼板，應標 ${S.side > 0 ? 'L' : 'R'}。系統設定的貼板側是${LR(o.lr === 'side' ? -S.side : S.side)}側，影像標示為 ${letter(o)}。` : C().sided ? `檢查單是${LR(S.side)}側（${S.side > 0 ? 'L' : 'R'}），系統帶入的部位是${LR(o.lr === 'side' ? -S.side : S.side)}側，影像標示為 ${letter(o)}。` : `實際擺位 ${proj()}，系統投照方向設定 ${proj()}，兩者相符，影像已自動翻到標準方向。R 的自動標示位置${o.lr === 'side' ? '設在影像右側，和標準的左側不符' : '設在影像左側，符合標準'}。`;
function endQC(up) {
  const o = Q1, n = Object.keys(QC).filter(k => !o.my[k]).length; if (n) { o.msg = `還有 ${n} 項沒有判讀，完成 QC 才能${up ? '上傳' : '決定重照'}。`; const y = $('rep').scrollTop; drawQC(); $('rep').scrollTop = y; return; }
  const c = C(), L = o.L, tru = {}; L.forEach(l => { if (l[3]) tru[l[3]] = Math.min(tru[l[3]] ?? 2, l[0]); });
  const need = Object.values(tru).some(g => g === 0), H = []; let wrong = 0;
  for (const k in QC) { const g = tru[k] ?? (L.part ? 1 : 2), m = o.my[k]; if ((g === 0 && m === 'ok') || (g === 2 && m === 'bad' && !(k === 'art' && S.trap && S.trap !== 'dextro'))) { wrong++; H.push([1, `${QC[k][0]} 判讀錯誤`, g === 0 ? `你判合格，但${L.filter(l => l[3] === k && l[0] === 0).map(l => l[1]).join('、')}。` : '你判不合格，但這一項沒有問題。']); } }
  const fact = c.any ? `病人${LR(S.side)}側貼板，${o.lr === 'ok' ? '標示也正確' : `系統卻標成 ${S.side > 0 ? 'R' : 'L'}`}。` : c.sided ? o.lr === 'ok' ? `檢查單是${LR(S.side)}側，標示也正確。` : `檢查單是${LR(S.side)}側，系統卻標成 ${S.side > 0 ? 'R' : 'L'}。` : { ok: '自動標示是對的。', side: 'R 印到病人左側了。' }[o.lr], clue = c.fix ? `Lateral 標示貼板的那一側，這張是${LR(S.side)}側貼板，所以標 ${S.side > 0 ? 'L' : 'R'}。` : c.sided ? '四肢和肩部只照一側，要拿標示和檢查單、實際照的那一側核對。' : S.trap === 'dextro' ? TRAP.dextro.why : c.clue, rare = c.id === 'chest' && S.trap !== 'dextro' ? '少數病人內臟左右相反，和標示不符時要先核對，不要直接改。' : '';
  const same = !o.side; let head, sub;
  if (S.held) H.push(S.freed ? [2, '曝光後有請病人恢復呼吸'] : [1, '沒有請病人恢復呼吸', '曝光結束要馬上告訴病人可以呼吸。可以說：「好了，可以呼吸了」']);
  if (S.trap) { const T = TRAP[S.trap]; H.push(S.src || S.asked && S.know ? [2, `有確認病人是${T.n}`, T.why] : S.asked ? [1, `病人不知道自己有${T.n}`, `病人說不清楚時，要再詢問醫師或查舊片。${T.why}`] : [1, `沒有確認影像上的${T.n}`, `看到不尋常的地方，先問病人知不知道，不知道就詢問醫師或查舊片。${T.why}`]); }
  if (up) {
    // Side marker 不在 QC 逐項判讀，只看上傳當下標示在不在正確的一側
    if (!same) H.unshift([0, 'Side marker 標錯邊就上傳了', `${o.lr === 'ok' ? `${fact}上傳前卻被改到另一側。` : `${fact}上傳前沒有改過來。`}${clue}${rare}標錯邊，醫師可能看錯側。`]);
    else H.unshift([2, o.lr === 'ok' ? 'Side marker 正確' : 'Side marker 標錯，上傳前已修正', (c.side || c.sided ? fact : '') + clue + rare]);
    if (need) H.unshift([0, '不合格的影像上傳到 PACS 了', '有項目不合格，應該退片重照。']);
    head = need ? '這張不該上傳' : !same ? '已上傳 PACS，但左右標錯了' : '已上傳 PACS'; sub = need || !same ? '上傳後才發現的錯誤，要依科內規定處理。' : wrong ? '決定正確，但有幾項判讀要再練習。' : 'QC 判讀和決定都正確。'; if (S.strap && !need) sub += '先解開固定帶，再請病人離開。';
  } else {
    if (!need) H.unshift([0, '不需要重照', o.lr !== 'ok' ? '左右標錯在系統裡修正就好，重照會讓病人多一次劑量。' : '這張影像可以接受，重照會讓病人多一次劑量。']);
    head = need ? '退片正確，準備重照' : '這張其實可以上傳'; sub = need ? '找出原因，修正後再照一次。' : '';
  }
  if (need && c.breath && (tru.bre === 0 || X)) S.redo = S.redoSaid ? 2 : 1;   // 考試不透露是不是呼吸的問題，有呼吸指令的檢查重照都要說明
  if (X && !up) { S.extra += need ? 0 : 1; Q1 = null; $('dlg').close(); examNote('已退片', '你決定重照。先想清楚原因，再選擇要回到哪一步。', o.cv, 0); return; }
  H.unshift([wrong ? 1 : 2, `QC 判讀 ${Object.keys(QC).length} 項，對 ${Object.keys(QC).length - wrong} 項`]); Q1 = null; $('dlg').close();
  if (X) { if (S.extra) H.push([0, `不需要的重照 ${S.extra} 次`, '影像可以接受卻重照，病人多受了劑量。']); X.res.push(score(L, H)); examNote(`${xpos()}完成`, `影像已上傳 PACS。${XG().k + 1 < XG().n ? '同一位病人還要照下一張，身分和檢查單不用重新核對。' : ''}成績和檢討會在 7 題都做完後一起顯示。`, o.cv, 1); return; } report(L, o.cv, { head, sub, H, need, done: up && !need, again: !need && !up ? o : null, al: '回到 QC 上傳' });
}
$('dlg').addEventListener('cancel', e => e.preventDefault());
const li = A => A.map(l => `<li><b class="${'bwg'[l[0]]}">${['要修正', '可改善', '正確'][l[0]]}</b><div><p>${l[1]}</p>${l[2] ? `<small>${l[2]}</small>` : ''}</div></li>`).join('');
/* 計分：100 分起算，要修正扣 12、可改善扣 4、每重照一次扣 10，最低 0 分 */
function score(L, H) { const all = [...H, ...L], n = g => all.filter(l => l[0] === g).length, ded = dedOf(all), cut = ded.reduce((a, d) => a + d[1], 0); return { name: cname(), g: X ? XG().g : 0, shots: S.shots, ded, bad: all.filter(l => l[0] < 2).sort((a, b) => a[0] - b[0]).map(l => l.slice(0, 3)), pt: Math.max(0, 100 - PTS.bad * n(0) - PTS.fix * n(1) - PTS.redo * (S.shots - 1) - cut) }; }
const dedTxt = w => w.ded.length || w.shots > 1 ? `<h2 class="sub">過程中的扣分（補做得太晚）</h2><ul class="ded">${w.ded.map(d => `<li><span>${STEPS[d[0]][0]}：${d[2]}</span><b>${d[1] ? `−${d[1]}` : '已達上限'}</b></li>`).join('')}${w.shots > 1 ? `<li><span>重照 ${w.shots - 1} 次</span><b>−${PTS.redo * (w.shots - 1)}</b></li>` : ''}</ul>` : '';
const RULE = `每張 100 分起算。最後結果的要修正扣 ${PTS.bad} 分，可改善扣 ${PTS.fix} 分，每重照一次扣 ${PTS.redo} 分。漏掉的步驟，來得及補做就不扣分；設備要在病人就位前調好，太晚才補的每項扣 ${PTS.small} 分，最多 ${PTS.cap} 分。`;
function show(film, html) { $('film').replaceChildren(...film); $('rep').innerHTML = html; if (!$('dlg').open) $('dlg').showModal(); $('rep').focus({ preventScroll: true }); $('rep').scrollTop = 0; $('dlg').scrollTop = 0; draw(); }
const REDO = '<button data-back="3">重新擺位</button><button data-back="4">重新微調</button><button data-back="5">直接重照</button>';
function examNote(head, sub, cv, done) { show(cv ? [cv] : [Object.assign(document.createElement('p'), { textContent: '沒有影像。' })], `<h2>${head}</h2><p class="note">${cname()}，第 ${S.shots} 次曝光。${sub}</p><div class="bt">${done ? `<button data-xnext="1" class="pri">${X.i + 1 >= X.q.length ? '看成績' : XG().k + 1 < XG().n ? '照下一張' : '下一題'}</button>` : REDO}</div>`); }
function xstep() { X.i++; if (X.i >= X.q.length) { finish(); return; } const q = XG(); if (q.k) startNext(idx(q.id)); else start(idx(q.id)); }
function finish() {
  const R1 = SET.map(([name], g) => { const v = X.res.filter(q => q.g === g); return { name, v, pt: Math.round(v.reduce((a, b) => a + b.pt, 0) / v.length) }; }), av = Math.round(R1.reduce((a, b) => a + b.pt, 0) / R1.length); X.i = X.q.length - 1;
  show([Object.assign(document.createElement('p'), { className: 'big', textContent: av }), Object.assign(document.createElement('p'), { textContent: '總平均（滿分 100）' })],
    `<h2>模擬考試結果</h2><p class="note">點開每一題看檢討。</p>${R1.map((q, i) => `<details><summary><span>${i + 1}. ${q.name}</span><b>${q.pt} 分</b></summary>${q.v.map(w => `<h2 class="sub">${w.name}，${w.pt} 分</h2>${w.bad.length ? `<ul>${li(w.bad)}</ul>` : '<p class="note">最後結果全部正確。</p>'}${dedTxt(w)}`).join('')}</details>`).join('')}<p class="note">${RULE}一題有兩張時取平均。配分是暫定的，只供練習參考。</p><div class="bt"><button data-exam="1" class="pri">再考一次</button><button data-xend="1">回到練習</button></div>`);
  X.fin = 1;
}
function report(L, cvs, q) {
  if (X) { examNote('沒有照到病人', q.sub, cvs, 0); return; }
  const c = C(), bad = L.filter(l => l[0] < 2); S.step = 6; if (q.again) dock(6, q.H.filter(l => l[0] === 0)); const w = q.done && score(L, q.H);
  $('film').replaceChildren(...(cvs ? [cvs, Object.assign(document.createElement('p'), { textContent: `照野 ${S.w} × ${S.h} cm` })] : [Object.assign(document.createElement('p'), { textContent: '片匣沒有收到射線，沒有影像。' })]));
  $('rep').innerHTML = `<h2>${q.head}</h2><p class="note">${cname()}，第 ${S.shots} 次曝光。${q.sub}</p>${w ? `<p class="pts"><b>${w.pt}</b> 分</p>${dedTxt(w)}` : ''}${q.H.length ? `<h2 class="sub">QC 與上傳</h2><ul>${li([...q.H].sort((a, b) => a[0] - b[0]))}</ul>` : ''}<h2 class="sub">擺位與操作</h2><ul>${li([...bad, ...L.filter(l => l[0] === 2)])}</ul>${w ? `<p class="note">${RULE}</p>` : ''}<div class="bt">${q.again ? '<button data-again="1" class="pri">' + q.al + '</button>' : q.done ? '' : '<button data-back="3">重新擺位</button><button data-back="4">重新微調</button><button data-back="5">直接重照</button>'}${q.done && nextOf(c.id) > 0 ? `<button data-pair="${nextOf(c.id)}" class="pri">同一位病人，接著照 ${CASES[nextOf(c.id)].name}</button>` : ''}<button data-next="1" class="${q.done && nextOf(c.id) < 0 ? 'pri' : ''}" ${q.again ? 'hidden' : ''}>下一張檢查單</button></div><p class="note">影像由人體模型計算，只供擺位練習，不能用於診斷。人體模型改作自 BodyParts3D，© The Database Center for Life Science，<a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>（經 Human Atlas 整理）。評分標準與曝光參考值都待科內核對。</p>`;
  again = q.again; $('dlg').showModal(); $('rep').focus({ preventScroll: true }); $('rep').scrollTop = 0; $('dlg').scrollTop = 0; draw();
}
$('ask').onsubmit = e => { e.preventDefault(); const v = $('cmd').value.trim(); if (!v) return; $('cmd').value = ''; talk(v); };
$('fire').onclick = () => { if (busy) return; if (S.step < 5) { goStep(S.step + 1); draw(); return; } if (!S.pre) { stuck = 5; $('body').scrollTop = 0; draw(); return; } if (redoMsg()) { $('body').scrollTop = 0; draw(); $('cmd').focus(); return; } busy = 1; $('fire').textContent = '曝光中…'; setTimeout(() => { try { expose(); } finally { busy = 0; fireText(); } }, 60); };

/* ---------- 操作教學 ---------- */
/* 管球角度示意：調整角度時畫出 0° 基準線、目前的中心線，以及往哪邊是向頭、向足 */
let angAt = 0, angWas = 0;
function hud(s, tb) {
  if (S.ang !== angWas) { angWas = S.ang; angAt = Date.now(); }
  const on = view !== 'beam' && !$('dlg').open && (tour && TOUR[tour.i].hud || Date.now() - angAt < 4000 && (S.step === 2 || S.step === 4)), g = $('hud'); g.style.display = on || tour && TOUR[tour.i].spot ? '' : 'none';
  const px = p => { const q = toScr(p); return [q[0].toFixed(1), q[1].toFixed(1)]; };
  let h = '';
  if (on) {
    const L = small() ? 62 : 95, dir = a => { const q = (s.base + a) * D; return [-Math.sin(q), -Math.cos(q), 0]; }, at = (a, l = L) => px(V.add(tb.o, V.mul(dir(a), l))), o = px(tb.o), arc = (a, b, l) => { const n = Math.max(2, Math.ceil(Math.abs(b - a) / 3)); return Array.from({ length: n + 1 }, (_, i) => at(a + (b - a) * i / n, l).join()).join(' '); }, lb = (a, t) => { const q = at(a, L + 8); return `<text x="${q[0]}" y="${q[1]}">${t}</text>`; };
    h = `<polyline class="rng" points="${arc(-35, 35, L)}"/><line class="zero" x1="${o[0]}" y1="${o[1]}" x2="${at(0)[0]}" y2="${at(0)[1]}"/><line class="now" x1="${o[0]}" y1="${o[1]}" x2="${at(s.ang)[0]}" y2="${at(s.ang)[1]}"/><polyline class="now" points="${arc(0, s.ang, L * .55)}"/>${lb(35, '向頭 ＋')}${lb(-35, '向足 −')}`;
  }
  if (tour && TOUR[tour.i].spot) { const q = px(V.add(tb.o, V.mul(tb.d, -6))); h += `<circle class="spot" cx="${q[0]}" cy="${q[1]}" r="46"/>`; }
  if (g.k !== h) { g.k = h; g.innerHTML = h; }
}
/* 每一課：t 標題、d 說明、el 要圈出來的地方、room 是否在 3D 畫面操作、go 開始時的準備、ok 做到了沒有、yes 做到後的說明 */
let tour = null;
const seen = v => { try { if (v) localStorage.setItem('xray-room-tour', '1'); else return !!localStorage.getItem('xray-room-tour'); } catch { return false; } };
const TOUR = [
  { t: '歡迎來到 X 光室', d: '你是放射師。病人拿著檢查單進來，你要調整機器、請病人擺好姿勢，拍出一張合格的 X 光片。第一次玩，先花兩分鐘學操作。' },
  { t: '先看檢查單', d: '這裡寫著要照什麼、站著還是躺著照，還有病人的姓名和生日。', el: '#sheet' },
  { t: '拍一張片子有六步', d: '確認病人身分、調整設備、病人擺位、微調對位、選劑量與曝光、檢查影像。做完一步，就按最下面的「下一步」。忘記什麼，可以點上面的步驟回去補做。', el: '#steps' },
  { t: '換角度看', d: '這四個按鈕換的是你看的位置，機器和病人都不會動。全景看整間，病人看姿勢，側面看高度和角度，管球視角用來對中心。<b>按「管球視角」試試看。</b>', el: '#views', room: 1, go: () => setView('all'), ok: () => view === 'beam', yes: '這就是從管球看出去的畫面，亮的地方是照野。' },
  { t: '轉動和放大畫面', d: '<b>在空白的地方按住拖動，畫面會跟著轉。</b>電腦用滑鼠滾輪放大縮小，手機用兩隻手指。', room: 1, go: () => { setView('all'); tour.o = [orbT.th, orbT.ph, orbT.r]; }, ok: () => tour.o.some((v, i) => Math.abs(v - [orbT.th, orbT.ph, orbT.r][i]) > (i === 2 ? 15 : .08)), yes: '轉亂了沒關係，按「全景」就會回到原位。' },
  { t: '跟病人說話', d: '病人會照你打的字回答和動作，意思對就可以，不用一字不差。<b>輸入「請告訴我你的姓名和生日」，再按「說」。</b>', el: '#ask', go: () => { S.step = 1; log = []; }, ok: () => log.some(l => l[0]), yes: '病人回答了。擺姿勢也是用說的，例如「請面向板子」。' },
  { t: '把管球轉向立架', d: '站著照用立架，躺著照用床台，管球要先轉到對的那一邊。<b>這位病人要站著照，按「轉向立架」。</b>', el: '#a-b90', go: () => { S.step = 2; tab = 'tube'; S.base = 0; setView('all'); }, ok: () => S.base === 90, yes: '管球轉過去了。紅線是中心線，代表 X 光打到哪裡。' },
  { t: '拖動機器', d: '管球、立架和床台都可以直接用拖的。<b>按住黃圈裡的管球，往上下或左右拖。</b>', spot: 1, room: 1, go: () => { S.step = 2; S.base = 90; tab = 'tube'; setView('side'); tour.o = [S.x, S.y, S.z]; }, ok: () => Math.abs(S.x - tour.o[0]) + Math.abs(S.y - tour.o[1]) + Math.abs(S.z - tour.o[2]) > 4, yes: '拖的時候會顯示目前的數值。右邊的滑桿也能調，按＋和－可以一格一格動。', yesM: '拖的時候會顯示目前的數值。下面的滑桿也能調，按＋和－可以一格一格動。' },
  { t: '管球轉角度', d: '有些檢查要讓 X 光斜斜地打。往＋是向頭，往－是向足，0° 是正對片匣。<b>把「管球角度」拉到向頭 15° 左右。</b>', hud: 1, el: () => $('s-ang').closest('.sl'), go: () => { S.step = 2; S.base = 90; S.ang = 0; S.y = S.wh = 128; tab = 'tube'; setView('side'); if (small()) orbT.c = [-20, 88, 0]; }, ok: () => S.ang >= 10, yes: '虛線是 0°，橘線是現在的方向。角度一變，打到的位置也會跑，所以要再調高度對回來。不需要角度的檢查，記得回到 0°。' },
  { t: '調立架和床台', d: '立架高度、床台高度和片匣位置都在另一頁。<b>按「立架／床台」。</b>', el: '#tabs', go: () => { S.step = 2; S.ang = 0; tab = 'tube'; setView('all'); }, ok: () => tab === 'eq', yes: '往下捲可以看到全部的滑桿。' },
  { t: '可以開始了', d: '先從 Chest PA 練習，熟了再做模擬考試。忘記怎麼操作，隨時按畫面上方的「操作教學」再看一次。', el: '#tourbt', room: 1 }
];
function startTour(first) {
  if (X || tour) return; const keep = first ? null : { S, log, tab, vis: { ...vis }, view };
  start(0); tour = { i: 0, keep, done: 0 }; document.body.classList.add('touring'); lesson(0);
}
function endTour(fresh1) {
  const k = tour.keep; tour = null; seen(1); document.body.classList.remove('touring'); document.querySelectorAll('.hl').forEach(e => e.classList.remove('hl')); $('coach').hidden = true;
  if (k && !fresh1) { S = k.S; log = k.log; tab = k.tab; Object.assign(vis, k.vis); Q = null; setView(k.view); draw(); } else start(0);
}
/* 手機：實際看得到的高度要扣掉瀏覽器工具列和鍵盤。iOS 打開鍵盤時版面高度不變，要自己量 */
const small = () => matchMedia('(max-width:860px),(max-height:500px) and (min-width:600px)').matches;
let fullH = 0, fullW = 0;
function fit() {
  const v = window.visualViewport, a = $('app'), h = v ? v.height : innerHeight; if (v && v.scale > 1.01) return;
  const g = $('dlg').style, up = small() && v && h < innerHeight - 60; g.maxHeight = small() ? h - 16 + 'px' : ''; g.margin = up ? `${v.offsetTop + 8}px auto auto` : ''; if (small() && document.activeElement?.id === 'qtxt') document.activeElement.closest('form').scrollIntoView({ block: 'end' });
  if (!small()) { a.style.height = a.style.transform = ''; document.body.classList.remove('kb'); return; }
  if (innerWidth !== fullW) { fullW = innerWidth; fullH = 0; } fullH = Math.max(fullH, h);
  const kb = document.activeElement === $('cmd') && (h < fullH * .78 || h < 420 && innerWidth < 600), was = document.body.classList.contains('kb');
  a.style.height = h + 'px'; a.style.transform = v && v.offsetTop ? `translateY(${v.offsetTop}px)` : ''; document.body.classList.toggle('kb', kb);
  if (kb !== was || kb) toEnd();
}
const toEnd = () => { if (!$('t-pt').hidden) $('body').scrollTop = 1e6; };
for (const t of ['resize', 'scroll']) window.visualViewport?.addEventListener(t, fit); addEventListener('resize', fit); for (const t of ['focus', 'blur']) $('cmd').addEventListener(t, () => setTimeout(fit, 60));
function lesson(i) { tour.i = i; tour.done = 0; $('say').textContent = ''; const l = TOUR[i]; l.go?.(); draw(); $('body').scrollTop = 0; coach(); $('coach').focus({ preventScroll: true }); }
function coach() {
  const l = TOUR[tour.i], n = TOUR.length - 1, last = tour.i === n, el = typeof l.el === 'function' ? l.el() : l.el && document.querySelector(l.el), c = $('coach'), phone = small();
  document.querySelectorAll('.hl').forEach(e => e !== el && e.classList.remove('hl')); if (el && !el.classList.contains('hl')) { el.classList.add('hl'); el.scrollIntoView({ block: 'nearest' }); }
  c.hidden = false; c.className = l.room ? 'low' : '';
  c.innerHTML = `${tour.i ? `<small>${tour.i}／${n}</small>` : ''}<h2>${l.t}</h2><p>${tour.done ? `<b class="yes">做到了！</b>${phone && l.yesM || l.yes}` : l.d}</p><div class="bt">${tour.i === 0 ? '<button data-tnext="1" class="pri">開始教學</button><button data-tend="1">直接練習</button>' : last ? '<button data-tend="1" class="pri">開始練習</button>' + (tour.keep ? '<button data-tend="2">回到剛才的進度</button>' : '') : `<button data-tnext="1" class="${!l.ok || tour.done ? 'pri' : ''}">${!l.ok || tour.done ? '繼續' : '跳過這項'}</button>${tour.i > 1 ? '<button data-tprev="1">上一項</button>' : ''}<button data-tend="2">結束教學</button>`}</div>`;
}
/* 每次畫面更新後檢查這一課做到了沒有 */
setInterval(() => { if (!tour) return; const l = TOUR[tour.i]; if (l.ok && !tour.done && !drag && l.ok()) { tour.done = 1; if (small()) $('cmd').blur(); coach(); } }, 150);
$('coach').addEventListener('click', e => { const d = e.target.closest('button')?.dataset; if (!d || !tour) return; e.stopPropagation(); if (d.tnext) lesson(tour.i + 1); else if (d.tprev) lesson(tour.i - 1); else endTour(d.tend === '1' && tour.i > 0); });
window.SIM = { startTour, endTour, TOUR, get tour() { return tour; }, set, locked, toStep, preOf, usePre, SK, lamp, cam, pt, inFieldOf, slab, goStep, lacks, score, startExam, startNext, idx, orbT, get Q1() { return Q1; }, get X() { return X; }, CASES, bopt, talk, toScr, V, get parts() { return { head, wallB, topG, trayG, mast, grip, col }; }, get S() { return S; }, start, draw, frame, setView, vis, hit, irOf, tubeOf, poseOf, toRoom };
const boot = d => { if (d?.S?.v === 10) { S = { ...fresh(d.S.n), ...d.S }; X = d.X && !d.X.fin ? d.X : null; if (S.step > 5) { S.step = 5; if (X && X.res.length > X.i) { X.i++; if (X.i < X.q.length) S = XG().k ? carry(idx(XG().id)) : fresh(idx(XG().id)); else { X.i--; setTimeout(finish); } } } S.w = Math.min(IR, S.w); S.h = Math.min(IR, S.h); if (S.step > 2 && !seeIR() && Math.abs(S.z) > MID) S.step = 2; tab = d.tab; vis = d.vis; S.hold = 0; S.ph = ''; log = d.log || []; $('cmd').value = d.d || ''; } drawTop(); draw(); fit(); loop(); if (d?.S?.v !== 10 && !seen()) startTour(1); };
window.claude?.hot?.ready ? window.claude.hot.ready(boot) : boot(window.claude?.hot?.data);
}
