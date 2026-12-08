const SOURCES = [
  "https://raw.githubusercontent.com/Okira59/Pyhton/main/docs/data/",
  "data/",
];
const $ = id => document.getElementById(id);
const fmt = (n, d = 2) => Number(n).toLocaleString("tr-TR", { minimumFractionDigits: d, maximumFractionDigits: d });
const pct = n => (n >= 0 ? "+" : "") + fmt(n, 2) + "%";
const dt = t => new Date(t * 1000).toLocaleString("tr-TR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
const badge = v => v === 1 ? '<span class="badge buy">AL ▲</span>'
                 : v === -1 ? '<span class="badge sell">SAT ▼</span>'
                 : '<span class="badge neutral">nötr</span>';
const side = d => d === 1 ? '<span class="badge buy">AL</span>' : '<span class="badge sell">SAT</span>';
const tzOffset = -new Date().getTimezoneOffset() * 60;  // grafiği yerel saatte göster

async function load(name) {
  for (const base of SOURCES) {
    try {
      const r = await fetch(base + name + ".json?t=" + Date.now(), { cache: "no-store" });
      if (r.ok) return await r.json();
    } catch (e) { /* sıradaki kaynağı dene */ }
  }
  throw new Error(name + ".json yüklenemedi");
}

function positionHtml(pos, price, tp, sl, pip) {
  if (!pos) return '<div class="muted">Açık işlem yok.</div>';
  const live = pos.dir * (price - pos.entry) / pos.entry * 100;
  const pips = pos.dir * (price - pos.entry) / pip;
  const stopPx = pos.sl !== undefined ? pos.sl : sl ? pos.entry - pos.dir * sl * pip : null;
  const stop = stopPx === null ? "" : `<div><span class="muted small">${pos.trail ? "🔒 İz süren stop" : "Zarar durdur"}</span><b class="${pos.trail ? "green" : "red"}">${fmt(stopPx)}</b></div>`;
  const lx = pos.lx !== undefined && pos.lx !== null ? `<div><span class="muted small">🛡 Zarar koruma (dönerse kapat)</span><b>${fmt(pos.lx)}</b></div>` : "";
  const target = tp ? `<div><span class="muted small">Kâr al</span><b class="green">${fmt(pos.entry + pos.dir * tp * pip)}</b></div>` : "";
  return `<div class="pos">
    <div><span class="muted small">Yön</span><b>${side(pos.dir)}</b></div>
    <div><span class="muted small">Giriş · ${dt(Date.parse(pos.time) / 1000)}</span><b>${fmt(pos.entry)}</b></div>
    ${target}
    ${stop}
    ${lx}
    <div><span class="muted small">Anlık kâr/zarar</span><b class="${live >= 0 ? "green" : "red"}">${pct(live)} (${fmt(pips, 1)} pip)</b></div>
  </div>`;
}

function statsHtml(s) {
  if (!s.closed) return '<span class="muted">Kapanan işlem yok.</span>';
  return `<div><span class="muted small">Kapanan</span><br><b>${s.closed}</b></div>
    <div><span class="muted small">Kârlı</span><br><b class="green">${s.wins}</b></div>
    <div><span class="muted small">Zararlı</span><br><b class="red">${s.losses}</b></div>
    <div><span class="muted small">Başarı</span><br><b>${fmt(s.wins / s.closed * 100, 0)}%</b></div>
    <div><span class="muted small">Toplam</span><br><b class="${s.total_pct >= 0 ? "green" : "red"}">${pct(s.total_pct)}</b></div>`;
}

function historyHtml(history) {
  const rows = history.slice().reverse().map(e => {
    if (e.kind === "SINYAL")
      return `<tr><td>${dt(e.t)}</td><td>${e.dir === 1 ? "🟢" : "🔴"} ${side(e.dir)}</td><td>${fmt(e.price)}</td><td></td></tr>`;
    return `<tr><td>${dt(e.t)}</td><td>${e.pct >= 0 ? "✅" : "❌"} KAPAT</td>
      <td>${fmt(e.entry)} → ${fmt(e.exit)}${e.reason ? `<br><span class="muted small">${e.reason}</span>` : ""}</td>
      <td class="${e.pct >= 0 ? "green" : "red"}"><b>${pct(e.pct)}</b></td></tr>`;
  });
  return "<tr><th>Zaman</th><th>Olay</th><th>Fiyat</th><th>Kâr/Zarar</th></tr>" + rows.join("");
}

function setHeader(x) {
  $("price").textContent = "$" + fmt(x.price);
  $("candle").textContent = x.live ? "canlı · " + new Date().toLocaleTimeString("tr-TR") : "son kapanan " + (x.bar_label || "15dk") + " mum: " + dt(x.close_time);
  const upd = new Date(Date.parse(x.updated));
  $("updated").textContent = upd.toLocaleString("tr-TR") + ` (${Math.round((Date.now() - upd) / 60000)} dk önce)`;
  $("source").textContent = `${x.source || "Bitget"} ${x.symbol}`;
}

let chart, series, priceLines = [], osc;

// Mum grafiği + sinyal okları; sl verilirse açık işlemin giriş/kâr al/zarar durdur çizgileri
function renderChart(x, sl) {
  if (!chart) {
    chart = LightweightCharts.createChart($("chart"), {
      autoSize: true,
      layout: { background: { color: "#0b0e14" }, textColor: "#94a3b8" },
      grid: { vertLines: { color: "#161c28" }, horzLines: { color: "#161c28" } },
      timeScale: { timeVisible: true, secondsVisible: false, borderColor: "#232b3b" },
      rightPriceScale: { borderColor: "#232b3b" },
    });
    series = chart.addCandlestickSeries({
      upColor: "#00e676", downColor: "#ff5252", wickUpColor: "#00e676", wickDownColor: "#ff5252", borderVisible: false,
    });
  }
  const candles = x.candles;
  if (x.osc) renderOsc(x.osc);
  series.setData(candles.map(c => ({ time: c[0] + tzOffset, open: c[1], high: c[2], low: c[3], close: c[4] })));
  const first = candles.length ? candles[0][0] : 0;
  series.setMarkers(x.history.filter(e => e.kind === "SINYAL" && e.t >= first).map(e => ({
    time: e.t - (x.bar_sec || 900) + tzOffset, position: e.dir === 1 ? "belowBar" : "aboveBar",
    color: e.dir === 1 ? "#22c55e" : "#ef4444", shape: e.dir === 1 ? "arrowUp" : "arrowDown",
    text: e.dir === 1 ? "AL" : "SAT" })).sort((a, b) => a.time - b.time));
  priceLines.forEach(l => series.removePriceLine(l));
  priceLines = [];
  const pos = x.position;
  if (pos) {
    const add = (price, color, title) => priceLines.push(series.createPriceLine({ price, color, lineWidth: 1, lineStyle: 2, title }));
    add(pos.entry, "#f5c542", "Giriş");
    if (x.tp_pips) add(pos.entry + pos.dir * x.tp_pips * x.pip_size, "#22c55e", "Kâr al");
    if (pos.sl !== undefined) add(pos.sl, pos.trail ? "#22c55e" : "#ef4444", pos.trail ? "İz süren stop" : "Zarar durdur");
    else if (sl) add(pos.entry - pos.dir * sl * x.pip_size, "#ef4444", "Zarar durdur");
  }
}

// liveFn verilirse fiyat, grafik ve göstergeler LIVE_MS'de bir tarayıcıda canlı hesaplanır
const LIVE_MS = 10000;
function startPage(name, render, liveFn) {
  let x = null, liveData = null;
  const show = () => { setHeader(x); render(x); };
  async function refresh() {
    try {
      x = Object.assign(await load(name), liveData || {});
      show();
      $("error").style.display = "none";
    } catch (e) {
      $("error").textContent = "Veri alınamadı: " + e.message + " — bir sonraki denemede tekrar denenecek.";
      $("error").style.display = "block";
    }
  }
  async function live() {
    if (!x) return;
    try { liveData = Object.assign(await liveFn(x), { live: true }); Object.assign(x, liveData); show(); }
    catch (e) { console.warn("canlı veri alınamadı", e); }
  }
  refresh().then(() => liveFn && live());
  setInterval(refresh, 60000);
  if (liveFn) setInterval(live, LIVE_MS);
}

const chartOpts = extra => Object.assign({
  autoSize: true,
  layout: { background: { color: "#0b0e14" }, textColor: "#94a3b8" },
  grid: { vertLines: { color: "#161c28" }, horzLines: { color: "#161c28" } },
  timeScale: { timeVisible: true, secondsVisible: false, borderColor: "#232b3b" },
  rightPriceScale: { borderColor: "#232b3b", minimumWidth: 70 },
}, extra);

// Fiyat grafiğinin altında StochRSI ve MACD DEMA panelleri (zaman ekseni fiyat grafiğiyle senkron)
function renderOsc(rows) {
  if (!osc) {
    chart.applyOptions({ rightPriceScale: { minimumWidth: 70 } });
    const st = LightweightCharts.createChart($("stoch"), chartOpts());
    const mc = LightweightCharts.createChart($("macd"), chartOpts());
    const line = (c, color) => c.addLineSeries({ color, lineWidth: 1.5, priceLineVisible: false, lastValueVisible: true });
    osc = { st, mc, k: line(st, "#3b82f6"), d: line(st, "#f59e0b"),
            hist: mc.addHistogramSeries({ priceLineVisible: false, lastValueVisible: false }),
            m: line(mc, "#3b82f6"), s: line(mc, "#f59e0b") };
    for (const [v, c] of [[100, "#ef4444"], [0, "#22c55e"]])
      osc.k.createPriceLine({ price: v, color: c, lineWidth: 1, lineStyle: 2, axisLabelVisible: true, title: "" });
    osc.k.applyOptions({ autoscaleInfoProvider: () => ({ priceRange: { minValue: 0, maxValue: 100 } }) });
    const charts = [chart, st, mc];
    let syncing = false;
    charts.forEach(src => src.timeScale().subscribeVisibleLogicalRangeChange(r => {
      if (syncing || !r) return;
      syncing = true;
      charts.forEach(c => c !== src && c.timeScale().setVisibleLogicalRange(r));
      syncing = false;
    }));
  }
  const pts = i => rows.map(r => r[i] === null ? { time: r[0] + tzOffset } : { time: r[0] + tzOffset, value: r[i] });
  osc.k.setData(pts(4));
  osc.d.setData(pts(5));
  osc.m.setData(pts(1));
  osc.s.setData(pts(2));
  osc.hist.setData(rows.map(r => r[3] === null ? { time: r[0] + tzOffset }
    : { time: r[0] + tzOffset, value: r[3], color: r[3] >= 0 ? "rgba(34,197,94,.6)" : "rgba(239,68,68,.6)" }));
}

// ---- canlı göstergeler (Python indicators.py ile aynı formüller) ----
const emaA = (a, p) => { const k = 2 / (p + 1); let prev = null; return a.map(v => prev = prev === null ? v : v * k + prev * (1 - k)); };
const demaA = (a, p) => { const e1 = emaA(a, p), e2 = emaA(e1, p); return e1.map((v, i) => 2 * v - e2[i]); };
const roll = (a, p, fn) => a.map((_, i) => { if (i < p - 1) return null; const w = a.slice(i - p + 1, i + 1); return w.some(v => v === null) ? null : fn(w); });
const mean = w => w.reduce((s, v) => s + v, 0) / w.length;
const std = w => { const m = mean(w); return Math.sqrt(mean(w.map(v => (v - m) ** 2))); };
function rsiA(c, p = 14) {
  const out = [null]; let g = null, l = null;
  for (let i = 1; i < c.length; i++) {
    const d = c[i] - c[i - 1], up = Math.max(d, 0), dn = Math.max(-d, 0);
    g = g === null ? up : g + (up - g) / p; l = l === null ? dn : l + (dn - l) / p;
    out.push(l === 0 ? 100 : 100 - 100 / (1 + g / l));
  }
  return out;
}
function bandsA(close, p = 20, n = 2) {
  const mid = roll(close, p, mean), sd = roll(close, p, std);
  return { mid, up: mid.map((m, i) => m === null ? null : m + n * sd[i]), lo: mid.map((m, i) => m === null ? null : m - n * sd[i]) };
}
function stochA(close, r = rsiA(close)) {
  const rmin = roll(r, 14, w => Math.min(...w)), rmax = roll(r, 14, w => Math.max(...w));
  const st = r.map((v, i) => rmin[i] === null ? null : (v - rmin[i]) / (rmax[i] - rmin[i]) * 100);
  const k = roll(st, 3, mean);
  return { k, d: roll(k, 3, mean) };
}
// TradingView "MACD DEMA": hızlı/yavaş ortalamalar ve sinyal çizgisi EMA yerine DEMA
function macdDemaA(close) {
  const f = demaA(close, 12), sl = demaA(close, 26), m = f.map((v, i) => v - sl[i]), s = demaA(m, 9);
  return { m, s, h: m.map((v, i) => v - s[i]) };
}
const stochBuy = k => k !== null && Math.round(k * 100) / 100 <= 0;     // %K tam 0,00
const stochSell = k => k !== null && Math.round(k * 100) / 100 >= 100;  // %K tam 100,00
const dirOfBools = (b, s) => (b ? 1 : 0) - (s ? 1 : 0);

// rows: [zaman(sn), açılış, yüksek, düşük, kapanış, hacim]
function resampleRows(rows, minutes, origin = "start_day") {
  const sec = minutes * 60, g = new Map();
  for (const x of rows) {
    const day = x[0] - x[0] % 86400, t = origin === "epoch" ? x[0] - x[0] % sec : day + Math.floor((x[0] - day) / sec) * sec;
    const b = g.get(t);
    if (!b) g.set(t, [t, x[1], x[2], x[3], x[4], x[5] || 0]);
    else { b[2] = Math.max(b[2], x[2]); b[3] = Math.min(b[3], x[3]); b[4] = x[4]; b[5] += x[5] || 0; }
  }
  return [...g.values()];
}
const toRows = data => {
  const m = new Map();
  for (const x of data) m.set(Math.floor(x[0] / 1000), [Math.floor(x[0] / 1000), +x[1], +x[2], +x[3], +x[4], +(x[5] || 0)]);
  return [...m.values()].sort((a, b) => a[0] - b[0]);
};
async function tradfiRows(symbol, step) {
  const r = await fetch(`https://www.bitget.com/v1/kline/getMoreKlineDataV2?symbolId=${symbol}&kLineStep=${step}&kLineType=5&endTime=${Date.now() + 3600000}`, { cache: "no-store" });
  const j = await r.json();
  if (j.code !== "00000" || !j.data || !j.data.length) throw new Error(`${symbol} ${step} canlı mum verisi yok`);
  return toRows(j.data).map(x => (x[5] = 0, x));
}
async function bitgetRows(symbol, gran, limit = 1000) {
  const r = await fetch(`https://api.bitget.com/api/v2/mix/market/candles?symbol=${symbol}&productType=USDT-FUTURES&granularity=${gran}&limit=${limit}`, { cache: "no-store" });
  const j = await r.json();
  if (!j.data || !j.data.length) throw new Error(symbol + " için mum verisi yok");
  return toRows(j.data);
}
// grafik altı paneller: [zaman, MACD DEMA, sinyal, histogram, %K, %D]
function oscRows(rows) {
  const close = rows.map(x => x[4]), M = macdDemaA(close), S = stochA(close);
  const num = (v, n) => v === null || isNaN(v) ? null : +v.toFixed(n);
  return rows.map((x, i) => [x[0], num(M.m[i], 3), num(M.s[i], 3), num(M.h[i], 3), num(S.k[i], 2), num(S.d[i], 2)]).slice(-200);
}

// ---- Performans paneli (Futures NEBULA görünümü) ----
// Perf.render(el, [{t, dir, v, entry, exit, reason}], {unit: "pip" | "$"})  ·  t = kapanış zamanı (sn), v = sonuç
const Perf = (() => {
  const W0 = 640, H0 = 280, PL = 58, PR = 14, PT = 14, PB = 28, state = {};
  const trDay = t => new Date((t + 3 * 3600) * 1000);
  const dm = d => `${String(d.getUTCDate()).padStart(2, "0")}.${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
  const dmy = d => dm(d) + "." + d.getUTCFullYear();
  const dayKey = t => { const d = trDay(t); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()); };
  const cl = v => v > 0 ? "green" : v < 0 ? "red" : "";
  const pfOf = (w, l) => l ? w / Math.abs(l) : (w > 0 ? Infinity : 0);
  const pfTxt = pf => pf === Infinity ? "∞" : fmt(pf, 2);
  const pfHtml = (w, l) => { const pf = pfOf(w, l); return `<b class="${pf >= 1 ? "green" : "red"}">${pfTxt(pf)}</b>`; };
  const sideP = d => d === 1 ? '<span class="pill pill-long">AL</span>' : '<span class="pill pill-short">SAT</span>';
  const mk = u => {
    const d = u === "$" ? 2 : 1;
    const m = (v, dd = d) => u === "$" ? `${v >= 0 ? "+" : "-"}$${fmt(Math.abs(v), dd)}` : `${v >= 0 ? "+" : "-"}${fmt(Math.abs(v), dd)} pip`;
    const ax = v => u === "$" ? `${v >= 0 ? "" : "-"}$${fmt(Math.abs(v), 0)}` : fmt(v, 0);
    return { m, ax };
  };
  const section = (title, meta, body, extra = "") => `<div class="card"${extra}><div class="sec-head"><div class="sec-title">${title}</div>${meta}</div>${body}</div>`;
  function skeleton(id, u) {
    const q = n => `${id}-${n}`;
    return `<div class="perf">
      <div class="kpi-grid" id="${q("kpi")}"></div>
      ${section("📈 Kazanç Grafikleri", `<div class="controls">
          <div class="btn-group">${[[0, "Tümü"], [1, "Sadece AL"], [-1, "Sadece SAT"]].map(([v, l]) => `<button class="btn${v ? "" : " active"}" data-pdir="${v}">${l}</button>`).join("")}</div>
          <div class="btn-group">${[[7, "7G"], [30, "30G"], [90, "90G"], [0, "Tümü"]].map(([v, l]) => `<button class="btn${v ? "" : " active"}" data-prange="${v}">${l}</button>`).join("")}</div></div>`,
        `<div class="chart-stats" id="${q("cs")}"></div>
        <div class="charts-grid">
          <div class="chart-box"><div class="chart-hdr"><span>💰 Kümülatif Kazanç Eğrisi (${u})</span><small id="${q("eqs")}"></small></div><div class="chart-svg-wrap" id="${q("eq")}"></div><div class="chart-tip" id="${q("eqt")}"></div></div>
          <div class="chart-box"><div class="chart-hdr"><span>📊 Günlük Net Kazanç / Kayıp (${u})</span><small id="${q("bars")}"></small></div><div class="chart-svg-wrap" id="${q("bar")}"></div><div class="chart-tip" id="${q("bart")}"></div></div>
        </div><div class="chart-note" id="${q("note")}"></div>`)}
      ${section("📅 Haftalık Kâr / Zarar", `<div class="sec-meta">hafta pazartesi–pazar (TR saati)</div>`, `<div class="table-wrap mid"><table id="${q("wk")}"></table></div>`)}
      ${section("⚖️ Kâr − Zarar = Kazanç", `<div class="sec-meta" id="${q("pln")}"></div>`, `<div class="pl-big" id="${q("pl")}"></div>`)}
      <div class="split">
        ${section("✅ Kârlı İşlemler", `<div class="sec-meta" id="${q("wt")}"></div>`, `<div class="table-wrap mid"><table id="${q("wins")}"></table></div>`)}
        ${section("❌ Zararlı İşlemler", `<div class="sec-meta" id="${q("lt")}"></div>`, `<div class="table-wrap mid"><table id="${q("losses")}"></table></div>`)}
      </div></div>`;
  }
  function maxDD(list) {
    let cum = 0, peak = 0, dd = 0;
    for (const e of list) { cum += e.v; peak = Math.max(peak, cum); dd = Math.max(dd, peak - cum); }
    return { dd, peak };
  }
  function kpis(id, list, f) {
    const n = list.length, wins = list.filter(e => e.v > 0), losses = list.filter(e => e.v <= 0);
    const W = wins.reduce((t, e) => t + e.v, 0), L = losses.reduce((t, e) => t + e.v, 0), N = W + L, pf = pfOf(W, L);
    const { dd, peak } = maxDD(list), longs = list.filter(e => e.dir === 1), shorts = list.filter(e => e.dir === -1);
    const wr = a => a.length ? a.filter(e => e.v > 0).length / a.length * 100 : 0;
    const aw = wins.length ? W / wins.length : 0, al = losses.length ? L / losses.length : 0;
    const first = n ? dm(trDay(list[0].t)) : "–", now = Date.now() / 1000, wk = list.filter(e => e.t > now - 7 * 86400);
    const wkN = wk.reduce((t, e) => t + e.v, 0);
    const best = n ? Math.max(...list.map(e => e.v)) : 0, worst = n ? Math.min(...list.map(e => e.v)) : 0;
    const k = (lbl, val, sub, c = "") => `<div class="kpi"><div class="kpi-lbl">${lbl}</div><div class="kpi-val ${c}">${val}</div><div class="kpi-sub">${sub}</div></div>`;
    $(id + "-kpi").innerHTML =
      k("Net Kazanç", f.m(N), `${n} kapanan işlem`, cl(N)) +
      k("Toplam İşlem", fmt(n, 0), `${first} tarihinden beri`, "neu") +
      k("Kazanma Oranı", "%" + fmt(n ? wins.length / n * 100 : 0, 1), `✅ ${wins.length} | ❌ ${losses.length}`, wins.length * 2 >= n && n ? "green" : "red") +
      k("Kâr Faktörü (PF)", pfTxt(pf), `${f.m(W, 0)} / ${f.m(L, 0)} · 1'in üstü kârlı`, pf >= 1 ? "green" : "red") +
      k("Maks. Düşüş (DD)", f.m(-dd), `Zirve kazanç: ${f.m(peak)}`, "red") +
      k("Ort. Kâr / Zarar", `<span class="green">${f.m(aw)}</span>/<span class="red">${f.m(al)}</span>`, `Beklenti: ${f.m(n ? N / n : 0)}/işlem`) +
      k("AL / SAT", `${longs.length} / ${shorts.length}`, `AL: %${fmt(wr(longs), 0)} | SAT: %${fmt(wr(shorts), 0)} kazanma`, "neu") +
      k("Son 7 Gün", f.m(wkN), `${wk.length} işlem · en iyi ${f.m(best)} · en kötü ${f.m(worst)}`, cl(wkN));
  }
  const niceTicks = (lo, hi, n = 5) => Array.from({ length: n }, (_, i) => lo + (hi - lo) * i / (n - 1));
  function xLabels(arr, xOf) {
    const step = Math.max(1, Math.ceil(arr.length / 7));
    return arr.map((d, i) => (i % step === 0 || i === arr.length - 1) && (i === arr.length - 1 || arr.length - 1 - i >= step / 2)
      ? `<text x="${xOf(i)}" y="${H0 - 8}" fill="#94a3b8" font-size="11" text-anchor="middle" font-family="ui-monospace,monospace">${dm(new Date(d.k))}</text>` : "").join("");
  }
  const yAxis = (lo, hi, yOf, ax, dash) => niceTicks(lo, hi).map(v => `<line x1="${PL}" x2="${W0 - PR}" y1="${yOf(v)}" y2="${yOf(v)}" stroke="#1c2331" ${dash ? 'stroke-dasharray="3 4"' : ""}/>
      <text x="${PL - 6}" y="${yOf(v) + 4}" fill="#94a3b8" font-size="11" text-anchor="end" font-family="ui-monospace,monospace">${ax(v)}</text>`).join("");
  function hoverable(wrap, tip, arr, xOf, html) {
    const svg = wrap.querySelector("svg"), cur = svg.querySelector(".cur");
    const move = ev => {
      const r = svg.getBoundingClientRect(), p = ev.touches ? ev.touches[0] : ev, vx = (p.clientX - r.left) / r.width * W0;
      let i = 0, best = Infinity; arr.forEach((_, j) => { const d = Math.abs(xOf(j) - vx); if (d < best) { best = d; i = j; } });
      cur.setAttribute("x1", xOf(i)); cur.setAttribute("x2", xOf(i)); cur.style.display = "";
      tip.innerHTML = html(arr[i]); tip.classList.add("show");
      tip.style.left = (xOf(i) / W0 * r.width > r.width / 2 ? 12 : r.width - tip.offsetWidth) + "px";
    };
    const out = () => { tip.classList.remove("show"); cur.style.display = "none"; };
    svg.onmousemove = move; svg.ontouchstart = move; svg.ontouchmove = move; svg.onmouseleave = out; svg.ontouchend = () => setTimeout(out, 1500);
  }
  function charts(id, s, f) {
    const now = Date.now() / 1000, from = s.range ? dayKey(now) - (s.range - 1) * 864e5 : -Infinity;
    const list = s.list.filter(e => (!s.dir || e.dir === s.dir) && dayKey(e.t) >= from), days = new Map();
    for (const e of list) { const k = dayKey(e.t), d = days.get(k) || { k, net: 0, n: 0, w: 0 }; d.net += e.v; d.n++; if (e.v > 0) d.w++; days.set(k, d); }
    const arr = [...days.values()].sort((a, b) => a.k - b.k);
    let cum = 0; for (const d of arr) d.cum = cum += d.net;
    const eqW = $(id + "-eq"), barW = $(id + "-bar");
    const net = list.reduce((t, e) => t + e.v, 0), wd = arr.filter(d => d.net > 0).length, ld = arr.length - wd;
    const best = arr.length ? Math.max(...arr.map(d => d.net)) : 0, worst = arr.length ? Math.min(...arr.map(d => d.net)) : 0;
    const avg = arr.length ? net / arr.length : 0, lbl = s.range ? s.range + "G" : arr.length + "G";
    const cs = (l, v) => `<div class="cstat"><div class="cstat-l">${l}</div><div class="cstat-v">${v}</div></div>`;
    $(id + "-cs").innerHTML = cs(`Dönem Net Kâr (${lbl})`, `<span class="${cl(net)}">${f.m(net)}</span>`) +
      cs("Ort. Günlük Kazanç", `<span class="${cl(avg)}">${f.m(avg)}/gün</span>`) +
      cs("Kârlı / Zararlı Gün", `<span class="green">${wd}</span> / <span class="red">${ld}</span> <span class="muted small">(%${fmt(arr.length ? wd / arr.length * 100 : 0, 1)})</span>`) +
      cs("En İyi / En Kötü Gün", `<span class="green">${f.m(best)}</span> / <span class="red">${f.m(worst)}</span>`);
    if (!arr.length) { eqW.innerHTML = barW.innerHTML = '<div class="empty-msg">Bu aralıkta kapanan işlem yok.</div>'; $(id + "-eqs").textContent = $(id + "-bars").textContent = $(id + "-note").textContent = ""; return; }
    $(id + "-eqs").textContent = `${dm(new Date(arr[0].k))} → ${dm(new Date(arr[arr.length - 1].k))}`;
    $(id + "-bars").textContent = `Ort: ${f.m(avg)}/gün`;
    $(id + "-note").textContent = `ⓘ ${arr.length} günlük ${list.length} kapanan işlem üzerinden hesaplandı (TR günü). Detay için grafikte bir güne dokun veya üzerine gel.`;
    const pts = [{ k: arr[0].k - 864e5, cum: 0, net: 0, n: 0, start: true }, ...arr];
    let lo = Math.min(0, ...pts.map(d => d.cum)), hi = Math.max(0, ...pts.map(d => d.cum)); if (hi - lo < 1) hi = lo + 1;
    const pad = (hi - lo) * .06; lo -= pad; hi += pad;
    const xOf = i => PL + (W0 - PL - PR) * (pts.length === 1 ? .5 : i / (pts.length - 1)), yOf = v => PT + (H0 - PT - PB) * (1 - (v - lo) / (hi - lo));
    const col = net >= 0 ? "#00e676" : "#ff5252", line = pts.map((d, i) => `${i ? "L" : "M"}${xOf(i).toFixed(1)},${yOf(d.cum).toFixed(1)}`).join("");
    eqW.innerHTML = `<svg viewBox="0 0 ${W0} ${H0}"><defs><linearGradient id="${id}-g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${col}" stop-opacity=".45"/><stop offset="1" stop-color="${col}" stop-opacity="0"/></linearGradient></defs>
      ${yAxis(lo, hi, yOf, f.ax)}<line x1="${PL}" x2="${W0 - PR}" y1="${yOf(0)}" y2="${yOf(0)}" stroke="#334155" stroke-dasharray="4 4"/>
      <path d="${line}L${xOf(pts.length - 1)},${yOf(lo)}L${xOf(0)},${yOf(lo)}Z" fill="url(#${id}-g)"/>
      <path d="${line}" fill="none" stroke="${col}" stroke-width="2.2" stroke-linejoin="round"/>
      <circle cx="${xOf(pts.length - 1)}" cy="${yOf(pts[pts.length - 1].cum)}" r="4" fill="${col}"/>
      ${xLabels(pts, xOf)}<line class="cur" y1="${PT}" y2="${H0 - PB}" stroke="#38bdf8" stroke-dasharray="3 3" style="display:none"/></svg>`;
    hoverable(eqW, $(id + "-eqt"), pts, xOf, d => d.start ? "Başlangıç: 0" : `<b>${dmy(new Date(d.k))}</b><br>Kümülatif: <b class="${cl(d.cum)}">${f.m(d.cum)}</b><br>Gün: <span class="${cl(d.net)}">${f.m(d.net)}</span> · ${d.n} işlem`);
    let blo = Math.min(0, worst), bhi = Math.max(0, best); if (bhi - blo < 1) bhi = blo + 1;
    const bp = (bhi - blo) * .06; blo -= bp; bhi += bp;
    const bx = i => PL + (W0 - PL - PR) * (i + .5) / arr.length, by = v => PT + (H0 - PT - PB) * (1 - (v - blo) / (bhi - blo));
    const bw = Math.max(1.5, Math.min(18, (W0 - PL - PR) / arr.length * .7));
    barW.innerHTML = `<svg viewBox="0 0 ${W0} ${H0}">${yAxis(blo, bhi, by, f.ax, true)}
      <line x1="${PL}" x2="${W0 - PR}" y1="${by(0)}" y2="${by(0)}" stroke="#475569"/>
      <line x1="${PL}" x2="${W0 - PR}" y1="${by(avg)}" y2="${by(avg)}" stroke="#fbbf24" stroke-dasharray="5 4" stroke-width="1.2"/>
      ${arr.map((d, i) => `<rect x="${(bx(i) - bw / 2).toFixed(1)}" y="${Math.min(by(0), by(d.net)).toFixed(1)}" width="${bw.toFixed(1)}" height="${Math.max(1, Math.abs(by(d.net) - by(0))).toFixed(1)}" rx="1.5" fill="${d.net >= 0 ? "#00e676" : "#ff5252"}"/>`).join("")}
      ${xLabels(arr, bx)}<line class="cur" y1="${PT}" y2="${H0 - PB}" stroke="#38bdf8" stroke-dasharray="3 3" style="display:none"/></svg>`;
    hoverable(barW, $(id + "-bart"), arr, bx, d => `<b>${dmy(new Date(d.k))}</b><br>Net: <b class="${cl(d.net)}">${f.m(d.net)}</b><br>${d.n} işlem · ✅ ${d.w} / ❌ ${d.n - d.w}<br>Kümülatif: ${f.m(d.cum)}`);
  }
  function tables(id, list, f) {
    const wins = list.filter(e => e.v > 0), losses = list.filter(e => e.v <= 0);
    const sum = a => a.reduce((t, e) => t + e.v, 0), W = sum(wins), L = sum(losses), N = W + L;
    $(id + "-pln").textContent = list.length ? `${dm(trDay(list[0].t))} tarihinden bu yana ${list.length} kapanan işlem` : "";
    $(id + "-pl").innerHTML = list.length
      ? `<span class="green">${f.m(W)}</span> <span class="muted small">(${wins.length} kârlı)</span> − <span class="red">${f.m(Math.abs(L)).slice(1)}</span> <span class="muted small">(${losses.length} zararlı)</span> = <span class="${cl(N)}">${f.m(N)}</span><div class="small" style="margin-top:6px;font-family:Inter,system-ui,sans-serif;font-weight:500">Profit factor (kâr ÷ zarar): ${pfHtml(W, L)} <span class="muted">· 1'in üstü kârlı, altı zararlı</span></div>`
      : '<span class="muted small">Henüz kapanan işlem yok.</span>';
    $(id + "-wt").innerHTML = `<strong class="green">${wins.length} işlem · toplam ${f.m(W)}</strong>`;
    $(id + "-lt").innerHTML = `<strong class="red">${losses.length} işlem · toplam ${f.m(L)}</strong>`;
    const rows = a => `<tr><th>Kapanış</th><th>Yön</th><th>Giriş → Çıkış</th><th>Kâr/Zarar</th></tr>` + (a.length
      ? a.slice().reverse().map(e => `<tr><td>${dt(e.t)}</td><td>${sideP(e.dir)}</td>
          <td>${e.entry !== undefined ? `${fmt(e.entry)} → ${fmt(e.exit)}` : ""}<span class="sub2">${e.reason || ""}</span></td>
          <td class="${cl(e.v)}"><b>${f.m(e.v)}</b>${e.sub ? `<span class="sub2">${e.sub}</span>` : ""}</td></tr>`).join("")
      : '<tr><td colspan="4" class="txt empty-msg">İşlem yok.</td></tr>');
    $(id + "-wins").innerHTML = rows(wins); $(id + "-losses").innerHTML = rows(losses);
    const weeks = {};
    for (const e of list) {
      const d = trDay(e.t), mon = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - (d.getUTCDay() + 6) % 7);
      const w = weeks[mon] || (weeks[mon] = { n: 0, nw: 0, w: 0, l: 0 });
      w.n++; if (e.v > 0) { w.nw++; w.w += e.v; } else w.l += e.v;
    }
    const keys = Object.keys(weeks).map(Number).sort((a, b) => b - a), mx = Math.max(1, ...keys.map(k => Math.abs(weeks[k].w + weeks[k].l)));
    const thisWeek = (() => { const d = trDay(Date.now() / 1000); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - (d.getUTCDay() + 6) % 7); })();
    $(id + "-wk").innerHTML = "<tr><th>Hafta</th><th>İşlem</th><th>Kâr</th><th>Zarar</th><th>Net</th><th>Profit factor</th></tr>" + (keys.length ? keys.map(k => {
      const w = weeks[k], net = w.w + w.l, cur = k === thisWeek;
      return `<tr${cur ? ' class="hl"' : ""}><td>${dm(new Date(k))}–${dm(new Date(k + 6 * 864e5))}${cur ? ' <span class="pill pill-live">BU HAFTA</span>' : ""}</td>
        <td>${w.n} <span class="muted">(${w.nw}✅ / ${w.n - w.nw}❌)</span></td><td class="green">${f.m(w.w)}</td><td class="red">${f.m(w.l)}</td>
        <td><div class="bar-cell"><div class="mini-bar-bg"><div class="mini-bar-fill" style="width:${Math.abs(net) / mx * 100}%;background:${net >= 0 ? "var(--green)" : "var(--red)"}"></div></div><b class="${cl(net)}">${f.m(net)}</b></div></td><td>${pfHtml(w.w, w.l)}</td></tr>`;
    }).join("") : '<tr><td colspan="6" class="txt empty-msg">Henüz kapanan işlem yok.</td></tr>');
  }
  function render(el, trades, o = {}) {
    if (!el) return;
    const id = el.id, u = o.unit || "pip", f = mk(u);
    const list = trades.filter(e => e && isFinite(e.v) && isFinite(e.t)).sort((a, b) => a.t - b.t);
    const last = list[list.length - 1], sig = [u, list.length, last && last.t, last && last.v].join(":");
    let s = state[id];
    if (!s || s.u !== u) {
      s = state[id] = { dir: 0, range: 0, u };
      el.innerHTML = skeleton(id, u);
      el.onclick = ev => {
        const b = ev.target.closest("[data-pdir],[data-prange]"); if (!b) return;
        const key = b.dataset.pdir !== undefined ? "pdir" : "prange";
        s[key === "pdir" ? "dir" : "range"] = Number(b.dataset[key]);
        b.parentElement.querySelectorAll(".btn").forEach(x => x.classList.toggle("active", x === b));
        charts(id, s, f);
      };
    }
    s.list = list;
    if (s.sig === sig) return;
    s.sig = sig;
    kpis(id, list, f); charts(id, s, f); tables(id, list, f);
  }
  return { render };
})();
