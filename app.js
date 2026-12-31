{
// ───────── 設定(ここだけ直せば全体に反映されます) ─────────
const TITLE = ["直感", "おみくじ"];   // 1つめは左上に小さく色を変えて、2つめは大きく表示
const COUNTER = "";   // 延べ人数の集計は保留中。空のあいだは人数を表示せず、集計の通信もしません
const COUNTER_SPACE = "chokkan-omikuji-2027";      // 集計の名前。変えると0人から数え直しになります
// ─────────────────────────────────────────

const $ = id => document.getElementById(id);
const name = TITLE.join("");
const calm = matchMedia("(prefers-reduced-motion:reduce)").matches;
const wait = ms => new Promise(r => setTimeout(r, ms));
const local = /^(localhost|127\.|\[::1\])/.test(location.host);
const embedded = /claude/.test(location.hostname) || self !== top;  // 試遊用ページの中
const live = location.protocol === "https:" && !local && !embedded;
// 端末の共有画面を使うのはスマホとタブレットだけ(タッチ対応のWindowsでは、Xが選べない共有画面が出るため)
const phone = /Android|iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
// 末尾の ?v=1 は、Xでカードが出ることを確認できたURL。カードの画像や説明を変えたら、まだ使っていない数字(3以上)に変えて、Xの投稿画面で確かめる
const pageUrl = live ? location.origin + location.pathname + "?v=1" : "";
const counting = COUNTER && (live || new URLSearchParams(location.search).has("testcount"));

document.title = name;
$("title").innerHTML = `<span class="sub">${TITLE[0]}</span><span>${TITLE[1]}</span>`;
$("brand").textContent = name;
$("foot").textContent = counting ? "延べ人数の集計: 外部サービスAbacusを使用" : "";
$("snow").innerHTML = Array.from({length: 26}, (_, i) => {
  const s = 4 + i % 4 * 2, d = 9 + i % 7 * 2;
  return `<i class="flake" style="left:${(i * 37) % 100}%;width:${s}px;height:${s}px;opacity:${.5 + i % 3 * .2};animation-duration:${d}s;animation-delay:-${(i * 1.7) % d}s"></i>`;
}).join("");

const kanji = n => {
  const k = "〇一二三四五六七八九", h = n / 100 | 0, t = (n % 100) / 10 | 0, o = n % 10;
  return (h ? (h > 1 ? k[h] : "") + "百" : "") + (t ? (t > 1 ? k[t] : "") + "十" : "") + (o ? k[o] : "");
};

// 直近に出た20件は避けて、同じ結果が続かないようにする
const recent = [];
let now = null, blob = null, turn = 0;
function pick() {
  const pool = RESULTS.filter(r => !recent.includes(r[0]));
  const r = pool[Math.floor(Math.random() * pool.length)];
  recent.push(r[0]);
  if (recent.length > 20) recent.shift();
  return r;
}

async function draw() {
  turn++;
  untie();
  $("draw").disabled = true;
  $("result").hidden = true;
  $("home").hidden = false;
  scrollTo(0, 0);
  $("home").className = "shake";
  await wait(calm ? 900 : 1260);
  $("home").className = "out";
  await wait(calm ? 850 : 650);
  show(pick());
  $("home").className = "";
  $("draw").disabled = false;
}

function show(r) {
  const my = ++turn;
  now = r;
  blob = null;
  $("no").textContent = `第${kanji(r[0])}番`;
  $("word").textContent = r[1];
  $("say").textContent = r[2];
  $("count").textContent = "";
  untie();
  $("home").hidden = true;
  $("result").hidden = false;
  $("result").className = "open";
  const f = document.querySelector(".frame"), room = f.clientHeight - 44;
  $("word").style.fontSize = Math.min(96, room / r[1].length / 1.04) + "px";
  $("word").focus({preventScroll: true});
  makeImage(r).then(b => { if (my === turn) blob = b; }).catch(() => {});
  if (counting) count(r[0]).then(n => {
    if (my !== turn || !n) return;
    const b = document.createElement("b");
    b.textContent = n.toLocaleString("ja-JP");
    $("count").replaceChildren("この結果を引いた人 延べ", b, "人");
  });
}

async function count(id) {
  try {
    const c = new AbortController(), t = setTimeout(() => c.abort(), 6000);
    const res = await fetch(`${COUNTER}/hit/${COUNTER_SPACE}/kuji-${id}`, {signal: c.signal});
    clearTimeout(t);
    const {value} = res.ok ? await res.json() : {};
    return Number.isFinite(value) ? value : 0;
  } catch { return 0; }   // 集計が止まっていても、ゲームはそのまま遊べる
}

function home() {
  turn++;
  untie();
  $("result").hidden = true;
  $("home").hidden = false;
  scrollTo(0, 0);
  $("draw").focus({preventScroll: true});
}

// ───────── 枝に結ぶ: 紙を細長く折り、結び目の形に3回折って、上へ飛ばす ─────────
const place = document.querySelector(".place");
function untie() {
  place.querySelector(".fold")?.remove();
  place.classList.remove("gone", "fading");
  $("tied").textContent = "";
  $("tie").disabled = false;
}
async function tie() {
  const my = turn;
  $("tie").disabled = true;
  if (calm) {
    place.classList.add("fading");
    await wait(450);
  } else try { await foldAndFly(() => my === turn); } catch { }
  if (my !== turn) return;      // 途中で別のボタンが押された
  place.querySelector(".fold")?.remove();
  place.classList.add("gone");
  $("tied").textContent = "枝に結びました";
}
async function foldAndFly(alive) {
  const W = place.clientWidth, fold = document.createElement("div");
  fold.className = "fold";
  fold.setAttribute("aria-hidden", "true");
  // x から幅 w の紙。printed なら結果の文字つき、そうでなければ裏側の白い面
  const piece = (x, w, printed) => {
    const p = document.createElement("div"), front = document.createElement("div"), rear = document.createElement("div");
    p.className = "piece";
    p.style.cssText = `left:${x}px;width:${w}px`;
    front.className = "face" + (printed ? "" : " plain");
    rear.className = "face plain rear";
    if (printed) {
      const c = place.querySelector(".slip").cloneNode(true);
      c.querySelectorAll("[id]").forEach(e => e.removeAttribute("id"));
      c.style.cssText = `width:${W}px;left:${-x}px`;
      front.append(c);
    }
    p.append(front, rear);
    return p;
  };
  let x = 0, w = W;
  for (let i = 0; i < 3; i++) {
    const h = w / 2, left = i === 0;                 // 1回目は左から、あとは右から折る
    const stay = piece(left ? x + h : x, h, i === 0), flap = piece(left ? x : x + h, h, i === 0);
    flap.style.transformOrigin = left ? "100% 50%" : "0 50%";
    fold.replaceChildren(stay, flap);
    if (i === 0) { place.append(fold); place.classList.add("gone"); }
    await flap.animate([{transform: "rotateY(0)"}, {transform: `rotateY(${left ? 180 : -180}deg)`}],
      {duration: 420 - i * 70, easing: "ease-in-out", fill: "forwards"}).finished;
    if (!alive()) return;
    if (left) x += h;
    w = h;
  }
  await knot(fold, x, w, alive);
  if (!alive()) return;
  const up = place.getBoundingClientRect().bottom + 80;
  fold.style.transformOrigin = `${W / 2}px 45%`;
  await fold.animate([
    {transform: "translateY(0) rotate(0)", easing: "ease-out"},
    {transform: "translateY(22px) rotate(-7deg) scale(.92)", offset: .28, easing: "ease-in"},
    {transform: `translate(26px,${-up * .45}px) rotate(9deg) scale(.8)`, offset: .7, easing: "linear"},
    {transform: `translate(-6px,${-up}px) rotate(-4deg) scale(.7)`}
  ], {duration: 1050, fill: "forwards"}).finished;
}

// 細長い紙を、折り目(a→bの線)で3回折る。座標は紙の幅を53とした値
const CREASES = [
  {a: [0, 142], b: [53, 163]},      // 右上へ折り上げる(手前)
  {a: [68, 69], b: [87, 126]},      // 左へ折る(後ろを通す)
  {a: [-8, 56], b: [-23, 109]}      // 右下へ折り返す(帯の下をくぐらせる)
];
async function knot(fold, x, w, alive) {
  const k = w / 53, H = place.clientHeight, L = H / k, ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg"), g = document.createElementNS(ns, "g");
  svg.setAttribute("class", "knot");
  svg.append(g);
  const poly = (pts, fill) => {
    const p = document.createElementNS(ns, "polygon");
    p.setAttribute("points", pts.map(q => q.join()).join(" "));
    p.setAttribute("fill", fill);
    return p;
  };
  const face = ["#fffdf9", "#f3e6d9"];                 // 表と裏
  // 折り目を軸に角度tだけ回した点(tがπで完全に折り返る)
  const turnAt = ([px, py], {a, b}, t) => {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / l, uy = (b[1] - a[1]) / l;
    const along = (px - a[0]) * ux + (py - a[1]) * uy, off = ((py - a[1]) * ux - (px - a[0]) * uy) * Math.cos(t);
    return [a[0] + along * ux - off * uy, a[1] + along * uy + off * ux];
  };
  const place3 = m => g.setAttribute("transform", `translate(${x - 26 * k * m} ${H * .24 * m}) scale(${k})`);
  let tail = [[0, 0], [53, 0], [53, L], [0, L]], near = [0, 1];   // nearは根元側の2点
  const done = [];
  place3(0);
  g.replaceChildren(poly(tail, face[0]));
  fold.replaceChildren(svg);
  for (let i = 0; i < 3; i++) {
    const c = CREASES[i], tips = [tail[2], tail[3]];
    done.push(poly([tail[near[0]], tail[near[1]], c.b, c.a], face[i % 2]));
    const start = performance.now(), ms = 430;
    for (let p = 0; p < 1;) {
      p = Math.min(1, (await new Promise(requestAnimationFrame) - start) / ms);
      p = Math.max(0, p);
      const e = p < .5 ? 2 * p * p : 1 - 2 * (1 - p) ** 2, t = Math.PI * e;
      const flap = poly([c.a, c.b, turnAt(tips[0], c, t), turnAt(tips[1], c, t)], face[(i + (e > .5 ? 1 : 0)) % 2]);
      if (i === 0) place3(e);
      const [stem, band, side] = done;
      g.replaceChildren(...(i === 0 ? [stem, flap] : i === 1 ? [flap, stem, band] : [side, stem, flap, band]));
      if (!alive()) return;
    }
    tail = [c.a, c.b, turnAt(tips[0], c, Math.PI), turnAt(tips[1], c, Math.PI)];
    await wait(i < 2 ? 90 : 300);   // 結び終わったら、ひと呼吸おく
    if (!alive()) return;
  }
}

// ───────── 共有用の画像(1200×675) ─────────
// 英数字の単語は横倒しにまとめて、ほかは1文字ずつ縦に並べる
const units = text => text.match(/[A-Za-z0-9]+ ?|./gu) || [];
const isWord = u => /^[A-Za-z0-9]/.test(u);
const emOf = (g, u, size) => isWord(u) ? g.measureText(u).width / size : 1;
function vertical(g, text, x, y, size, step = size * 1.05) {
  g.textAlign = "center"; g.textBaseline = "middle";
  let top = y;
  for (const ch of units(text)) {
    const em = emOf(g, ch, size);
    g.save(); g.translate(x, top + (isWord(ch) ? em * step / 2 : size / 2));
    if (isWord(ch) || "ー〜…「」（）()『』".includes(ch)) g.rotate(Math.PI / 2);
    else if ("、。".includes(ch)) g.translate(size * .6, -size * .6);
    else if ("ぁぃぅぇぉっゃゅょァィゥェォッャュョ".includes(ch)) g.translate(size * .1, -size * .1);
    if (ch === "ー") g.scale(1, -1);
    g.fillText(ch, 0, 0);
    g.restore();
    top += em * step;
  }
}
function columns(g, text, size, max) {
  const out = [[]];
  let used = 0;
  for (const u of units(text)) {
    const em = emOf(g, u, size), last = out[out.length - 1];
    if (used + em > max + .01 && !"、。」）)？！…ょゃゅっー".includes(u)) {
      const open = "（「(".includes(last[last.length - 1]) ? [last.pop()] : [];   // 始めかっこを行末に残さない
      out.push([...open, u]);
      used = open.length + em;
    } else { last.push(u); used += em; }
  }
  return out.map(c => c.join(""));
}
async function makeImage([id, word, say]) {
  const no = `第${kanji(id)}番`;
  await Promise.race([Promise.all([
    document.fonts.load('100px "Yuji Syuku"', word + name),
    document.fonts.load('500 40px "Shippori Mincho"', say + no)
  ]).catch(() => {}), new Promise(r => setTimeout(r, 4000))]);
  const c = document.createElement("canvas"), g = c.getContext("2d");
  c.width = 1200; c.height = 675;
  const brush = '"Yuji Syuku","Hiragino Mincho ProN","Yu Mincho",serif', body = '"Shippori Mincho","Hiragino Mincho ProN","Yu Mincho",serif';
  const box = (x, y, w, h, f) => { g.fillStyle = f; g.fillRect(x, y, w, h); };
  box(0, 0, 1200, 675, "#d63a22");
  g.fillStyle = "#ffe9dc"; g.beginPath(); g.arc(300, 420, 270, 0, 7); g.fill();
  g.fillStyle = "#fff"; g.beginPath(); g.ellipse(600, 720, 800, 130, 0, 0, 7); g.fill();
  for (let i = 0; i < 40; i++) { g.globalAlpha = .7; g.beginPath(); g.arc((i * 197) % 1200, (i * 131) % 600, 3 + i % 4, 0, 7); g.fill(); }
  g.globalAlpha = 1;
  // 題名
  g.fillStyle = "#d63a22"; g.font = `60px ${brush}`; vertical(g, TITLE[0], 275, 200, 60, 62);
  g.fillStyle = "#2a1210"; g.font = `92px ${brush}`; vertical(g, TITLE[1], 175, 215, 92, 94);
  // おみくじの紙
  box(372, 48, 780, 590, "#7d180c55"); box(360, 36, 780, 590, "#fffdf9");
  g.strokeStyle = "#d63a22"; g.lineWidth = 5; g.strokeRect(380, 56, 740, 550);
  g.lineWidth = 2; g.strokeRect(392, 68, 716, 526);
  g.fillStyle = "#a92516"; g.font = `500 28px ${body}`; vertical(g, no, 1064, 96, 28, 32);
  const n = [...word].length, size = Math.min(230, 470 / n / 1.05), tall = size * 1.05 * n;
  g.fillStyle = "#2a1210"; g.font = `${size}px ${brush}`;
  vertical(g, word, 880, 331 - tall / 2, size);
  g.font = `500 35px ${body}`;
  const cols = columns(g, say, 35, 11);
  const gap = 56, mid = 575 + (cols.length - 1) * gap / 2;
  cols.forEach((t, i) => vertical(g, t, mid - i * gap, 104, 35, 37.5));
  return new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(), "image/png"));
}

// ───────── 共有 ─────────
const shareText = () => `おみくじの結果は「${now[1]}」でした。\n${now[2]}\n#${name}`;
let picUrl = "";
async function share() {
  const btn = $("share"), my = turn;
  try {
    if (!blob) { btn.disabled = true; blob = await makeImage(now); }
  } catch { } finally { btn.disabled = false; }
  if (my !== turn) return;
  if (blob && phone && navigator.canShare) {
    const data = {files: [new File([blob], "omikuji.png", {type: "image/png"})], text: shareText() + (pageUrl ? "\n" + pageUrl : "")};
    try {
      if (navigator.canShare(data)) { await navigator.share(data); return; }
    } catch (e) { if (e.name === "AbortError") return; }
  }
  if (picUrl) URL.revokeObjectURL(picUrl);
  picUrl = blob ? URL.createObjectURL(blob) : "";
  $("pic").src = $("save").href = picUrl;
  $("save").hidden = embedded;
  $("x").href = "https://x.com/intent/post?" + new URLSearchParams({text: shareText(), ...(pageUrl && {url: pageUrl})}).toString().replace(/\+/g, "%20");
  $("msg").textContent = "";
  $("dlg").showModal();
}
$("copy").onclick = async () => {
  try {
    await navigator.clipboard.write([new ClipboardItem({"image/png": blob})]);
    $("msg").textContent = "コピーしました。Xの投稿画面で貼り付けてください。";
  } catch { $("msg").textContent = "コピーできませんでした。画像を長押しか右クリックで保存してください。"; }
};
$("close").onclick = () => $("dlg").close();
$("dlg").onclick = e => { if (e.target === $("dlg")) $("dlg").close(); };
$("draw").onclick = $("again").onclick = draw;
$("share").onclick = share;
$("tie").onclick = tie;
$("back").onclick = home;
}
