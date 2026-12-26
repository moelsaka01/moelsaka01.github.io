const root = document.documentElement;
const main = document.querySelector("main");
const track = document.getElementById("track");
const slides = [...document.querySelectorAll(".slide")];
const $ = (id) => document.getElementById(id);
const still = matchMedia("(prefers-reduced-motion: reduce)");
const themeColor = document.querySelector('meta[name="theme-color"]');
let now = -1;
let running = null;
let starts = [];   // scroll position where each slide begins
let extra = [];    // how much taller than the screen each slide is
let step = 1;

// Bottom bar
const tabs = slides.map((s, i) => {
  const b = document.createElement("button");
  b.type = "button";
  b.innerHTML = `<svg class="i" aria-hidden="true"><use href="#i-${s.dataset.icon}"/></svg><span>${s.dataset.name}</span>`;
  b.onclick = () => go(i);
  $("tabs").append(b);
  return b;
});

// Split the titles into words, and number what arrives in turn
document.querySelectorAll("h1, h2").forEach((h) => {
  let n = 0;
  (h.children.length ? [...h.children] : [h]).forEach((line) => {
    const words = line.textContent.trim().split(/\s+/);
    line.replaceChildren(...words.flatMap((word, i) => {
      const w = document.createElement("span"), inner = document.createElement("i");
      w.className = "w";
      inner.textContent = word;
      inner.style.setProperty("--n", n++);
      w.append(inner);
      return i ? [" ", w] : [w];
    }));
  });
});
document.querySelectorAll(".copy, .prs").forEach((box) => [...box.children].forEach((el, i) => el.style.setProperty("--n", i)));

function theme() {
  const s = slides[now];
  root.className = `js ${[...s.classList].find((c) => c.startsWith("t-"))}`;
  root.classList.toggle("dusk", s.classList.contains("dusk"));
  themeColor.content = getComputedStyle(s).getPropertyValue("--bg").trim();
}

function paint() {
  slides.forEach((s, i) => s.classList.toggle("on", i === now));
  tabs.forEach((b, i) => i === now ? b.setAttribute("aria-current", "true") : b.removeAttribute("aria-current"));
  theme();
  offset();
  if (slides[now].id === "datasetvet") sortDots();
  if (slides[now].id === "honest-ml") countDown();
}

// A slide that is taller than the screen scrolls to its end before the next one appears
function offset() {
  main.scrollTop = Math.min(Math.max(scrollY - starts[now], 0), extra[now]);
  // How far through this slide's stretch of scrolling we are: -0.5 to 0.5
  const from = now ? starts[now] - step / 2 : 0;
  const to = now < slides.length - 1 ? starts[now] + extra[now] + step / 2 : starts[now] + extra[now] + 1;
  const at = Math.min(Math.max((scrollY - from) / (to - from), 0), 1);
  tabs[now].style.setProperty("--fill", now === slides.length - 1 ? 1 : at.toFixed(3));
  const out = Math.min(Math.max((scrollY - starts[now] - (scrollY > starts[now] ? extra[now] : 0)) / step, -0.5), 0.5);
  slides[now].style.setProperty("--p", scrollY > starts[now] && scrollY < starts[now] + extra[now] ? 0 : out.toFixed(3));
}

function measure() {
  slides.forEach((s) => s.classList.add("measure"));
  step = innerHeight * 0.8;
  extra = slides.map((s) => Math.max(0, s.offsetHeight - main.clientHeight));
  slides.forEach((s) => s.classList.remove("measure"));
  let y = 0;
  starts = extra.map((e) => { const at = y; y += e + step; return at; });
  track.style.height = `${starts.at(-1) + extra.at(-1) + innerHeight}px`;
}

// Seven transitions. Each border between two slides starts with a different one,
// and moves on to another every time it is crossed. "morph": the picture travels on its own.
const KINDS = [
  { t: "slant", morph: true },
  { t: "columns", land: ["0px", "70px", "0deg", 0.94] },
  { t: "stack", land: ["0px", "0px", "0deg", 0.86] },
  { t: "iris", morph: true },
  { t: "pan", land: ["180px", "0px", "4deg", 1] },
  { t: "diamond", land: ["0px", "-60px", "-3deg", 0.9] },
  { t: "doors", land: ["0px", "0px", "0deg", 1.12] },
];
const SPOTS = [[0.04, 0.96], [0.96, 0.06], [0.5, 1], [0, 0.4], [1, 0.75], [0.12, 0]];
const crossed = {};
let lastKind = -1, spot = 0;
function pick(from, to) {
  const border = Math.abs(to - from) === 1 ? Math.min(from, to) : to + 2;
  const id = `${border}${Math.abs(to - from) === 1}`;
  crossed[id] = (crossed[id] ?? -1) + 1;
  let k = (border + crossed[id] * 3) % KINDS.length;
  if (k === lastKind) k = (k + 1) % KINDS.length;
  lastKind = k;
  const kind = KINDS[k];
  const [sx, sy] = SPOTS[spot++ % SPOTS.length];
  const x = sx * innerWidth, y = sy * innerHeight;
  const dx = Math.max(x, innerWidth - x), dy = Math.max(y, innerHeight - y);
  const [fx, fy, fr, fs] = kind.land ?? ["0px", "0px", "0deg", 1];
  const props = { "--cx": `${x}px`, "--cy": `${y}px`, "--cr": `${Math.ceil(Math.hypot(dx, dy))}px`, "--cd": `${Math.ceil(dx + dy)}px`, "--fx": fx, "--fy": fy, "--fr": fr, "--fs": fs };
  for (const p in props) root.style.setProperty(p, props[p]);
  root.dataset.t = kind.t;
  root.toggleAttribute("data-morph", !!kind.morph);
  root.toggleAttribute("data-back", to < from);
}

function onScroll() {
  const i = Math.max(0, starts.findLastIndex((at) => at - step / 2 <= scrollY));
  if (i === now) return offset();
  const from = slides[now];
  root.style.setProperty("--dir", i > now ? 1 : -1);
  root.toggleAttribute("data-cards", [from, slides[i]].some((s) => s?.classList.contains("wide")));
  now = i;
  const to = slides[now];
  history.replaceState(null, "", `#${to.id}`);
  $("say").textContent = `${to.dataset.name}, slide ${now + 1} of ${slides.length}`;
  if (!document.startViewTransition || still.matches || document.hidden) return paint();
  root.style.setProperty("--r0", getComputedStyle(from).getPropertyValue("--r"));
  root.style.setProperty("--r1", getComputedStyle(to).getPropertyValue("--r"));
  running?.skipTransition();
  pick(slides.indexOf(from), now);
  running = document.startViewTransition(paint);
  running.ready.catch(() => {});
}

function go(i) {
  scrollTo({ top: starts[Math.min(Math.max(i, 0), slides.length - 1)], behavior: "instant" });
}

// Links such as #dubai open that slide
const indexOf = (hash) => slides.findIndex((s) => `#${s.id}` === hash);
document.addEventListener("click", (e) => {
  const a = e.target.closest('a[href^="#"]');
  const i = a ? indexOf(a.getAttribute("href")) : -1;
  if (i < 0) return;
  e.preventDefault();
  go(i);
});
addEventListener("hashchange", () => { if (indexOf(location.hash) >= 0) go(indexOf(location.hash)); });
addEventListener("scroll", onScroll, { passive: true });
addEventListener("keydown", (e) => {
  if (e.ctrlKey || e.altKey || e.metaKey || document.activeElement?.matches("input")) return;
  const by = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
  if (by) { e.preventDefault(); go(now + by); }
});

// Phones change the height a little when the address bar hides; ignore that
let size = [innerWidth, innerHeight];
addEventListener("resize", () => {
  if (innerWidth === size[0] && Math.abs(innerHeight - size[1]) < 130) return;
  size = [innerWidth, innerHeight];
  measure();
  go(now);
  offset();
  wake();
});

// Dubai: the slider fades noon into night, and the slide follows
const dubai = $("dubai");
$("time").oninput = () => {
  const v = Number($("time").value);
  dubai.style.setProperty("--dark", v / 100);
  dubai.classList.toggle("dusk", v > 50);
  $("time").setAttribute("aria-valuetext", v < 15 ? "Noon" : v < 50 ? "Afternoon" : v < 85 ? "Evening" : "Night");
  theme();
};
$("time").value = 0;
document.querySelector(".time").hidden = false;

// datasetvet: 497 mixed dots sort themselves, 182 without a licence first
const COLS = 28, TOTAL = 497, NONE = 182, REACH = 34;
const cell = (n) => [(n % COLS) * 10 + 5, Math.floor(n / COLS) * 10 + 5];
const mixed = [...Array(TOTAL).keys()];
for (let i = TOTAL - 1, seed = 7; i > 0; i--) {
  seed = (seed * 48271) % 2147483647;
  const j = seed % (i + 1);
  [mixed[i], mixed[j]] = [mixed[j], mixed[i]];
}
const canvas = $("dots");
const pen = canvas.getContext("2d");
const dots = mixed.map((m, i) => ({ from: cell(m), to: cell(i), wait: (m % COLS) * 14, x: 0, y: 0 }));
let begun = -1e9;     // when the sorting starts
let hand = null;      // the cursor, in dot units
let drawing = false;

function draw(t) {
  const wide = Math.round(canvas.clientWidth * Math.min(devicePixelRatio, 2));
  if (!wide) { drawing = false; return; }
  if (canvas.width !== wide) { canvas.width = wide; canvas.height = Math.round(wide * 180 / 280); }
  const k = wide / 280;
  let busy = false;
  pen.setTransform(k, 0, 0, k, 0, 0);
  pen.clearRect(0, 0, 280, 180);
  dots.forEach((d, i) => {
    const p = Math.min(Math.max((t - begun - d.wait) / 1100, 0), 1);
    const e = p < 0.5 ? 4 * p ** 3 : 1 - (2 - 2 * p) ** 3 / 2;
    const x = d.from[0] + (d.to[0] - d.from[0]) * e, y = d.from[1] + (d.to[1] - d.from[1]) * e;
    let px = 0, py = 0;
    if (hand) {
      const dx = x - hand[0], dy = y - hand[1], far = Math.hypot(dx, dy) || 1;
      if (far < REACH) { px = dx / far * (REACH - far) * 0.55; py = dy / far * (REACH - far) * 0.55; }
    }
    d.x += (px - d.x) * 0.22;
    d.y += (py - d.y) * 0.22;
    if (p < 1 || Math.abs(px - d.x) + Math.abs(py - d.y) > 0.02) busy = true;
    if (i === 0 || i === NONE) { pen.fillStyle = i ? "#4c5bd0" : "#ffd84d"; pen.beginPath(); }
    pen.moveTo(x + d.x + 3.4, y + d.y);
    pen.arc(x + d.x, y + d.y, 3.4, 0, 7);
    if (i === NONE - 1 || i === TOTAL - 1) pen.fill();
  });
  drawing = busy && slides[now].id === "datasetvet";
  if (drawing) requestAnimationFrame(draw);
}
function wake() { if (!drawing) { drawing = true; requestAnimationFrame(draw); } }
function sortDots() {
  begun = still.matches ? -1e9 : performance.now() + 1300;
  hand = null;
  draw(performance.now());
}

// honest-ml: the perfect score falls to the real one
function countDown() {
  if (still.matches) return;
  const el = $("score");
  const begin = performance.now() + 900;
  const tick = (t) => {
    const p = Math.min(Math.max((t - begin) / 900, 0), 1);
    el.textContent = (1 - 0.35 * (1 - (1 - p) ** 3)).toFixed(2);
    if (p < 1 && slides[now].id === "honest-ml") requestAnimationFrame(tick);
    else el.textContent = "0.65";
  };
  requestAnimationFrame(tick);
}

// Velora: a finger can drag the line too
const compare = document.querySelector(".compare");
compare.addEventListener("pointermove", (e) => {
  if (e.pointerType !== "touch") return;
  const r = compare.getBoundingClientRect();
  compare.style.setProperty("--cut", `${Math.min(Math.max((e.clientX - r.left) / r.width, 0), 1) * 100}%`);
});

// Everything that reacts to the cursor, once per frame
if (matchMedia("(hover: hover) and (pointer: fine)").matches) {
  const set = (el, props) => { for (const k in props) el.style.setProperty(k, props[k]); };
  const LENS = 150, ZOOM = 2, GLASS = 230;
  let last = null, queued = false, lit = null, pulled = null;

  document.querySelectorAll(".peek").forEach((p) => { p.src = p.dataset.src; });

  const leave = () => {
    if (lit) {
      lit.classList.remove("over");
      lit.style.removeProperty("--cut");
      set(lit, { "--rx": "0deg", "--ry": "0deg", "--lr": "0px", "--on-lens": 0 });
      hand = null;
      wake();
      lit = null;
    }
  };
  const release = () => { if (pulled) set(pulled, { "--bx": "0px", "--by": "0px" }); pulled = null; };

  function frame() {
    queued = false;
    const { clientX: x, clientY: y, target } = last;
    const slide = slides[now];
    if (!(target instanceof Element)) return;
    set(slide, { "--mx": `${x}px`, "--my": `${y + main.scrollTop}px`, "--near": 1 });

    // Buttons lean towards the cursor
    const button = target.closest(".button");
    if (button !== pulled) release();
    if (button) {
      const r = button.getBoundingClientRect();
      pulled = button;
      set(button, { "--gx": `${x - r.left}px`, "--gy": `${y - r.top}px` });
      if (!still.matches) set(button, { "--bx": `${(x - r.left - r.width / 2) * 0.1}px`, "--by": `${(y - r.top - r.height / 2) * 0.22}px` });
    }

    // The tabs near the cursor grow
    const over = target.closest(".deck");
    tabs.forEach((b) => {
      if (!over || still.matches) return b.style.removeProperty("--s");
      const i = b.firstElementChild.parentElement.getBoundingClientRect();
      const far = Math.abs(x - (i.left + i.width / 2)) / 90;
      b.style.setProperty("--s", (1 + 0.55 * Math.max(0, 1 - far)).toFixed(3));
    });

    // The panel under the cursor
    const full = slide.classList.contains("full");
    const panel = target.closest(".deck, .top") ? null : full ? slide.querySelector(".stage:has(.peek)") : target.closest(".tilt, .zoom, .compare, .stage:has(.peek)");
    if (panel !== lit) leave();
    if (!panel) return;
    lit = panel;
    panel.classList.add("over");
    const r = panel.getBoundingClientRect();
    const px = x - r.left, py = y - r.top;
    set(panel, { "--lx": `${px}px`, "--ly": `${py}px` });

    if (panel.querySelector(".peek")) {
      // Keep the bright lens away from the words on the first slide
      let room = LENS;
      if (full) for (const el of slide.querySelectorAll("h1 > span, h2, .copy p:not(.go), .copy .button")) {
        const b = el.getBoundingClientRect();
        room = Math.min(room, Math.hypot(Math.max(b.left - x, 0, x - b.right), Math.max(b.top - y, 0, y - b.bottom)) - 12);
      }
      room = Math.max(0, room);
      set(panel, { "--lr": `${room}px`, "--on-lens": room > 8 ? 1 : 0 });
    }
    if (panel.classList.contains("compare")) set(panel, { "--cut": `${px / r.width * 100}%` });
    if (panel.classList.contains("zoom")) {
      const g = panel.querySelector(".glass");
      g.style.backgroundSize = `${r.width * ZOOM}px ${r.height * ZOOM}px`;
      g.style.backgroundPosition = `${GLASS / 2 - px * ZOOM}px ${GLASS / 2 - py * ZOOM}px`;
    }
    if (panel.classList.contains("tilt") && !still.matches) {
      set(panel, { "--rx": `${(0.5 - py / r.height) * 7}deg`, "--ry": `${(px / r.width - 0.5) * 9}deg` });
      if (panel.classList.contains("dots")) push(x, y);
    }
  }

  // Dots move out of the way
  function push(x, y) {
    const r = canvas.getBoundingClientRect();
    hand = [(x - r.left) * 280 / r.width, (y - r.top) * 280 / r.width];
    wake();
  }

  addEventListener("pointermove", (e) => {
    if (e.pointerType === "touch") return;
    last = e;
    if (!queued) { queued = true; requestAnimationFrame(frame); }
  }, { passive: true });
  root.addEventListener("pointerleave", () => {
    leave(); release();
    slides[now].style.setProperty("--near", 0);
    tabs.forEach((b) => b.style.removeProperty("--s"));
  });
  addEventListener("scroll", leave, { passive: true });

  // On Dubai the lens shows the other time of day
  const other = dubai.querySelector(".peek");
  $("time").addEventListener("input", () => {
    const src = $("time").value > 50 ? "img/day.webp" : "img/night.webp";
    if (other.getAttribute("src") !== src) other.src = src;
  });
}

history.scrollRestoration = "manual";
$("tabs").hidden = false;
now = Math.max(0, indexOf(location.hash));
theme();
measure();
go(now);
paint();
