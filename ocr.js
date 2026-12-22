"use strict";
/* 瀏覽器本機辨識：前處理 → 找表頭與列 → 逐格辨識。A/B/C 用 Tesseract，「+」用形狀判斷。 */
const OCR = (() => {
  const SUBJ = ["國", "數", "英", "社", "自"];
  const make = (w, h) => { const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
  const ctx = c => c.getContext("2d", { willReadFrequently: true });

  async function loadImage(file) {
    const url = URL.createObjectURL(file);
    try {
      const img = new Image(); img.src = url; await img.decode();
      const long = Math.max(img.naturalWidth, img.naturalHeight);
      const k = Math.min(2600 / long, Math.max(1, 1800 / long));
      const c = make(img.naturalWidth * k, img.naturalHeight * k), x = ctx(c);
      x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
      return c;
    } finally { URL.revokeObjectURL(url); }
  }

  async function openPdf(file) {
    const base = "https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/";
    pdfjsLib.GlobalWorkerOptions.workerSrc = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
    const doc = await pdfjsLib.getDocument({ data: await file.arrayBuffer(), cMapUrl: base + "cmaps/", cMapPacked: true, standardFontDataUrl: base + "standard_fonts/" }).promise;
    const pages = [];
    for (let i = 1; i <= Math.min(doc.numPages, 20); i++) {
      const pg = await doc.getPage(i), v1 = pg.getViewport({ scale: 1 });
      const vp = pg.getViewport({ scale: 2400 / Math.max(v1.width, v1.height) });
      // 有文字層的 PDF 直接讀字，比 OCR 準
      const words = (await pg.getTextContent()).items.filter(t => t.str.trim()).map(t => {
        const [a, b] = vp.convertToViewportPoint(t.transform[4], t.transform[5]);
        const w = t.width * vp.scale, h = (t.height || 10) * vp.scale;
        return { text: t.str, x0: a, x1: a + w, y0: b - h, y1: b };
      });
      pages.push({ words, render: async () => { const c = make(vp.width, vp.height); await pg.render({ canvasContext: ctx(c), viewport: vp }).promise; return c; } });
    }
    pages.cut = doc.numPages > 20;
    return pages;
  }

  /* ---- 影像前處理 ---- */
  function binarize(src) {
    const W = src.width, H = src.height, d = ctx(src).getImageData(0, 0, W, H).data;
    const g = new Uint8Array(W * H), sum = new Float64Array((W + 1) * (H + 1));
    for (let y = 0; y < H; y++) { let row = 0; for (let x = 0; x < W; x++) { const i = (y * W + x) * 4; const v = (d[i] * 3 + d[i + 1] * 6 + d[i + 2]) / 10 | 0; g[y * W + x] = v; row += v; sum[(y + 1) * (W + 1) + x + 1] = sum[y * (W + 1) + x + 1] + row; } }
    const r = Math.max(15, W / 60 | 0), b = new Uint8Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const x0 = Math.max(0, x - r), x1 = Math.min(W, x + r + 1), y0 = Math.max(0, y - r), y1 = Math.min(H, y + r + 1);
      const s = sum[y1 * (W + 1) + x1] - sum[y0 * (W + 1) + x1] - sum[y1 * (W + 1) + x0] + sum[y0 * (W + 1) + x0];
      b[y * W + x] = g[y * W + x] < s / ((x1 - x0) * (y1 - y0)) - 14 ? 1 : 0;
    }
    return { b, W, H };
  }
  function skewAngle({ b, W, H }) {
    const pts = []; for (let y = 0; y < H; y += 3) for (let x = 0; x < W; x += 3) if (b[y * W + x]) pts.push(x, y);
    let best = 0, bestScore = -1;
    for (let deg = -6; deg <= 6; deg += 0.25) {
      const t = Math.tan(deg * Math.PI / 180), bins = new Float64Array(H + W);
      for (let i = 0; i < pts.length; i += 2) bins[Math.round((pts[i + 1] - pts[i] * t + W / 2) / 3)]++;
      let s = 0; for (const v of bins) s += v * v;
      if (s > bestScore) { bestScore = s; best = deg; }
    }
    return best;
  }
  function rotate(c, deg) {
    const out = make(c.width, c.height), x = ctx(out);
    x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height);
    x.translate(c.width / 2, c.height / 2); x.rotate(-deg * Math.PI / 180); x.drawImage(c, -c.width / 2, -c.height / 2);
    return out;
  }
  function removeLines({ b, W, H }) {
    const minH = Math.max(90, W * 0.05 | 0), minV = Math.max(70, H * 0.04 | 0), kill = [];
    for (let y = 0; y < H; y++) for (let x = 0, s = 0; x <= W; x++) if (x === W || !b[y * W + x]) { if (x - s > minH) for (let i = s; i < x; i++) kill.push(y * W + i); s = x + 1; }
    for (let x = 0; x < W; x++) for (let y = 0, s = 0; y <= H; y++) if (y === H || !b[y * W + x]) { if (y - s > minV) for (let i = s; i < y; i++) kill.push(i * W + x); s = y + 1; }
    for (const i of kill) b[i] = 0;
    // 清掉格線殘留的細碎線段
    for (const c of components({ b, W, H }, 0, 0, W, H)) if (c.h <= 3 || c.w <= 3) for (const p of c.px) b[p] = 0;
  }
  function toCanvas({ b, W, H }) {
    const c = make(W, H), x = ctx(c), im = x.createImageData(W, H);
    for (let i = 0; i < W * H; i++) { const v = b[i] ? 0 : 255; im.data.set([v, v, v, 255], i * 4); }
    x.putImageData(im, 0, 0); return c;
  }

  /* ---- 連通區塊與「+」判斷 ---- */
  function components(bin, x0, y0, x1, y1) {
    const { b, W, H } = bin; x0 = Math.max(0, x0 | 0); y0 = Math.max(0, y0 | 0); x1 = Math.min(W, x1 | 0); y1 = Math.min(H, y1 | 0);
    const seen = new Set(), out = [];
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
      const s = y * W + x; if (!b[s] || seen.has(s)) continue;
      const stack = [s], px = []; seen.add(s);
      let a = x, c = x, t = y, d = y;
      while (stack.length) {
        const p = stack.pop(), qx = p % W, qy = p / W | 0; px.push(p);
        a = Math.min(a, qx); c = Math.max(c, qx); t = Math.min(t, qy); d = Math.max(d, qy);
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const nx = qx + dx, ny = qy + dy, n = ny * W + nx;
          if (nx >= x0 && nx < x1 && ny >= y0 && ny < y1 && b[n] && !seen.has(n)) { seen.add(n); stack.push(n); }
        }
      }
      if (px.length > 6) out.push({ x0: a, x1: c + 1, y0: t, y1: d + 1, w: c - a + 1, h: d - t + 1, px });
    }
    return out.sort((p, q) => p.x0 - q.x0);
  }
  function isPlus(c, W) {
    if (c.w / c.h < 0.65 || c.w / c.h > 1.5 || c.w < 6) return false;
    let corner = 0; const rows = new Array(c.h).fill(0), cols = new Array(c.w).fill(0);
    for (const p of c.px) {
      const x = p % W - c.x0, y = (p / W | 0) - c.y0; rows[y]++; cols[x]++;
      if ((x < c.w * 0.25 || x >= c.w * 0.75) && (y < c.h * 0.25 || y >= c.h * 0.75)) corner++;
    }
    const mid = a => Math.max(...a.slice(a.length * 0.3 | 0, Math.ceil(a.length * 0.7)));
    return corner / c.px.length < 0.06 && mid(rows) >= c.w * 0.85 && mid(cols) >= c.h * 0.85;
  }
  function crop(comps, W, height = 48) {
    const x0 = Math.min(...comps.map(c => c.x0)), x1 = Math.max(...comps.map(c => c.x1)), y0 = Math.min(...comps.map(c => c.y0)), y1 = Math.max(...comps.map(c => c.y1));
    const raw = make(x1 - x0, y1 - y0), rx = ctx(raw); rx.fillStyle = "#000";
    for (const c of comps) for (const p of c.px) rx.fillRect(p % W - x0, (p / W | 0) - y0, 1, 1);
    const k = height / raw.height, out = make(raw.width * k + 40, height + 40), o = ctx(out);
    o.fillStyle = "#fff"; o.fillRect(0, 0, out.width, out.height); o.drawImage(raw, 20, 20, raw.width * k, height);
    return out;
  }

  /* ---- Tesseract ---- */
  let workers = null, onLoad = () => {};
  async function getWorkers() {
    if (workers) return workers;
    if (!window.Tesseract) throw new Error("無法下載辨識元件，請檢查網路後重新整理");
    const logger = m => onLoad(m);
    const zh = await Tesseract.createWorker("chi_tra", 1, { logger });
    const en = await Tesseract.createWorker("eng", 1, { logger });
    return (workers = { zh, en });
  }
  async function read(worker, image, psm, white = "") {
    await worker.setParameters({ tessedit_pageseg_mode: String(psm), tessedit_char_whitelist: white });
    return (await worker.recognize(image)).data;
  }

  async function grade(bin, x0, y0, x1, y1) {
    let comps = components(bin, x0, y0, x1, y1);
    if (!comps.length) return { v: "", low: true };
    const tall = Math.max(...comps.map(c => c.h));
    let plus = 0; const rest = [];
    for (const c of comps) {
      if (c.h < tall * 0.85 && isPlus(c, bin.W)) plus++;
      else if (c.w > c.h * 1.5 && c.h < tall * 0.75 && c.h > tall * 0.25) plus += 2; // 兩個 + 黏在一起
      else if (c.h >= tall * 0.55) rest.push(c);
    }
    if (!rest.length) return { v: "", low: true };
    const en = (await getWorkers()).en, img = crop([rest[0]], bin.W);
    let data, letter = "";
    for (const psm of [10, 8, 13]) { // 單一模式讀不到就換一種
      data = await read(en, img, psm, "ABC");
      if ((letter = (data.text.match(/[ABC]/) || [""])[0])) break;
    }
    const v = letter ? letter + "+".repeat(Math.min(plus, 2)) : "";
    const ok = G.includes(v);
    return { v: ok ? v : "", low: !ok || data.confidence < 60 || rest.length > 1 };
  }
  async function textCell(bin, box, kind) {
    const comps = components(bin, ...box).filter(c => c.h > 3);
    if (!comps.length) return { v: "", low: true };
    const w = await getWorkers(), img = crop(comps, bin.W, kind === "name" ? 64 : 48);
    let data = kind === "name" ? await read(w.zh, img, 8) : await read(w.en, img, 7, "0123456789");
    for (const psm of [10, 8, 13]) if (kind !== "name" && !/\d/.test(data.text)) data = await read(w.en, img, psm, "0123456789");
    const v = kind === "name" ? data.text.replace(/[^\u4e00-\u9fff·A-Za-z]/g, "") : data.text.replace(/\D/g, "");
    return { v, low: kind === "name" || !v || data.confidence < 75 };
  }
  const strip = (canvas, y0, y1, x0 = 0, x1 = canvas.width) => {
    const k = Math.min(1, 90 / (y1 - y0)), c = make((x1 - x0) * k, (y1 - y0) * k);
    ctx(c).drawImage(canvas, x0, y0, x1 - x0, y1 - y0, 0, 0, c.width, c.height); return c.toDataURL("image/jpeg", 0.8);
  };
  const thumb = canvas => { const k = Math.min(1, 1400 / canvas.width), c = make(canvas.width * k, canvas.height * k); ctx(c).drawImage(canvas, 0, 0, c.width, c.height); return c.toDataURL("image/jpeg", 0.75); };

  /* ---- 版面分析 ---- */
  function lines(words) {
    const out = [];
    for (const w of [...words].sort((a, b) => a.y0 + a.y1 - b.y0 - b.y1)) {
      const cy = (w.y0 + w.y1) / 2, l = out.find(l => Math.abs(l.cy - cy) < Math.max(l.h, w.y1 - w.y0) * 0.6);
      if (l) { l.words.push(w); l.y0 = Math.min(l.y0, w.y0); l.y1 = Math.max(l.y1, w.y1); }
      else out.push({ cy, h: w.y1 - w.y0, y0: w.y0, y1: w.y1, words: [w] });
    }
    for (const l of out) l.words.sort((a, b) => a.x0 - b.x0);
    return out.sort((a, b) => a.cy - b.cy);
  }
  const chars = line => line.words.flatMap(w => [...w.text].map((ch, i, all) => ({ ch, x: w.x0 + (w.x1 - w.x0) * (i + 0.5) / all.length })));
  /* 找橫式總表的表頭，回傳各欄中心 */
  function header(words) {
    for (const l of lines(words)) {
      const cs = chars(l), at = re => cs.find(c => re.test(c.ch));
      const subj = SUBJ.map(s => at(new RegExp(s)));
      if (subj.filter(Boolean).length < 4 || !subj[0] && !subj[1]) continue;
      // 缺一個科目字時用相鄰欄距推算
      for (let i = 0; i < 5; i++) if (!subj[i]) {
        const known = subj.map((c, j) => c && [j, c.x]).filter(Boolean), [a, z] = [known[0], known[known.length - 1]];
        subj[i] = { x: a[1] + (z[1] - a[1]) / (z[0] - a[0]) * (i - a[0]) };
      }
      const mid = (re, re2) => { const a = at(re); if (!a) return null; const b = cs.find(c => re2.test(c.ch) && c.x > a.x); return b ? (a.x + b.x) / 2 : a.x; };
      const cols = [
        { key: "no", x: mid(/座/, /號/) ?? at(/號/)?.x },
        { key: "name", x: mid(/姓/, /名/) },
        ...subj.map((c, i) => ({ key: i, x: c.x })),
        { key: "w", x: mid(/寫/, /作/) ?? mid(/作/, /文/) },
      ].filter(c => c.x != null).sort((a, b) => a.x - b.x);
      const gap = (subj[4].x - subj[0].x) / 4;
      cols.forEach((c, i) => {
        const p = cols[i - 1], n = cols[i + 1];
        c.x0 = p ? (p.x + c.x) / 2 : c.x - gap * 0.6;
        c.x1 = n ? (n.x + c.x) / 2 : c.x + gap * 0.6;
      });
      return { cols, y1: l.y1, h: l.y1 - l.y0 };
    }
    return null;
  }
  /* 有文字層的 PDF：直接依欄位取字 */
  function fromWords(words) {
    const head = header(words); if (!head) return [];
    return lines(words.filter(w => w.y0 > head.y1 - 2)).map(l => {
      const cell = k => { const c = head.cols.find(c => c.key === k); return c ? l.words.filter(w => (w.x0 + w.x1) / 2 >= c.x0 && (w.x0 + w.x1) / 2 < c.x1).map(w => w.text).join("").replace(/\s/g, "") : ""; };
      const w = cell("w").match(/^([0-6])(級分?)?$/);
      return { no: cell("no"), name: cell("name"), g: [0, 1, 2, 3, 4].map(i => norm(cell(i))), w: w ? +w[1] : null };
    }).filter(r => r.g.filter(v => G.includes(v)).length >= 3);
  }

  /* 用墨水投影找出表頭下方的每一列 */
  function bands(bin, x0, x1, from) {
    const { b, W, H } = bin, out = []; let start = -1, gap = 0;
    x0 = Math.max(0, x0 | 0); x1 = Math.min(W, x1 | 0);
    for (let y = from | 0; y <= H; y++) {
      let n = 0; if (y < H) for (let x = x0; x < x1; x++) n += b[y * W + x];
      if (n > 2) { if (start < 0) start = y; gap = 0; }
      else if (start >= 0 && (++gap > 2 || y === H)) { out.push([start, y - gap + 1]); start = -1; gap = 0; }
    }
    return out;
  }
  async function table(bin, canvas, head, report) {
    const first = head.cols.find(c => c.key === 0), last = head.cols.find(c => c.key === 4);
    const rows = bands(bin, first.x0, last.x1, head.y1 + 2).filter(([a, z]) => z - a > head.h * 0.45 && z - a < head.h * 3);
    const out = [];
    for (let i = 0; i < rows.length; i++) {
      report("辨識第 " + (i + 1) + "/" + rows.length + " 列", 0.35 + 0.65 * i / rows.length);
      const [a, z] = rows[i], y0 = a - 3, y1 = z + 3, r = { no: "", name: "", g: [], w: null, low: { g: [] } };
      for (const c of head.cols) {
        const box = [c.x0 + 3, y0, c.x1 - 3, y1];
        if (typeof c.key === "number") { const res = await grade(bin, ...box); r.g[c.key] = res.v; r.low.g[c.key] = res.low; }
        else if (c.key === "w") { const res = await textCell(bin, box, "num"); r.w = /^[0-6]$/.test(res.v) ? +res.v : null; r.low.w = res.low || r.w === null; }
        else { const res = await textCell(bin, box, c.key === "name" ? "name" : "num"); r[c.key] = res.v; r.low[c.key] = res.low; }
      }
      if (r.g.filter(Boolean).length >= 2) { r.img = strip(canvas, Math.max(0, y0 - 4), Math.min(canvas.height, y1 + 4), Math.max(0, head.cols[0].x0), Math.min(canvas.width, head.cols[head.cols.length - 1].x1)); out.push(r); }
    }
    // 漏讀的座號：前後兩號剛好差 2 時補上，仍標黃供核對
    for (let i = 1; i < out.length - 1; i++) if (!out[i].no && +out[i - 1].no && +out[i + 1].no - +out[i - 1].no === 2) { out[i].no = String(+out[i - 1].no + 1); out[i].low.no = true; }
    return out;
  }
  /* 直式個人成績單：每科一列 */
  async function slip(bin, canvas, words, report) {
    const r = { no: "", name: "", g: ["", "", "", "", ""], w: null, low: { g: [true, true, true, true, true], no: true, name: true, w: true } };
    let found = 0;
    for (const l of lines(words)) {
      const cs = chars(l), text = cs.map(c => c.ch).join("").replace(/\s/g, "");
      const no = text.match(/座號[:：]?(\d{1,3})/), name = text.match(/姓名[:：]?([\u4e00-\u9fff]{2,4}?)(?=座|班|學|$|[^\u4e00-\u9fff])/);
      if (no) r.no = no[1];
      if (name) r.name = name[1];
      const i = SUBJ.findIndex((s, k) => new RegExp("^[^\\u4e00-\\u9fff]*" + ["國文", "數學", "英(語|文)", "社會", "自然"][k]).test(text));
      const writing = /寫作|作文/.test(text);
      if (i < 0 && !writing) continue;
      const label = cs.find(c => /[文學語會然作]/.test(c.ch)); if (!label) continue;
      const y0 = l.y0 - 4, y1 = l.y1 + 4, h = l.y1 - l.y0;
      // 標籤右邊依間距分成幾群，取第一個像等級的
      const groups = [];
      for (const c of components(bin, label.x + h * 0.8, y0, bin.W, y1)) {
        const g = groups[groups.length - 1];
        if (g && c.x0 - g.x1 < h * 0.6) g.x1 = Math.max(g.x1, c.x1); else groups.push({ x0: c.x0, x1: c.x1 });
      }
      for (const g of groups) {
        if (writing) { const res = await textCell(bin, [g.x0, y0, g.x1, y1], "num"); if (/^[0-6]$/.test(res.v)) { r.w = +res.v; r.low.w = res.low; break; } }
        else { const res = await grade(bin, g.x0 - 1, y0, g.x1 + 1, y1); if (res.v) { r.g[i] = res.v; r.low.g[i] = res.low; found++; break; } }
      }
      report("辨識各科", 0.7);
    }
    return found >= 3 ? [r] : [];
  }

  async function recognize(canvas, report) {
    report("整理影像", 0.02);
    await new Promise(r => setTimeout(r, 30));
    const deg = skewAngle(binarize(canvas));
    if (Math.abs(deg) >= 0.25) canvas = rotate(canvas, deg);
    const bin = binarize(canvas); removeLines(bin);
    onLoad = m => { if (m.status !== "recognizing text") report("下載辨識模型（第一次較久）", 0.05 + 0.15 * (m.progress || 0)); };
    const w = await getWorkers();
    report("讀取版面", 0.2);
    const clean = toCanvas(bin);
    let words = [], head = null;
    for (const psm of [6, 11]) {
      const data = await read(w.zh, clean, psm);
      words = (data.words || []).map(x => ({ text: x.text, ...x.bbox }));
      if ((head = header(words))) break;
    }
    return head ? table(bin, canvas, head, report) : slip(bin, canvas, words, report);
  }

  return { loadImage, openPdf, recognize, fromWords, thumb };
})();
