type Mode = 'auto' | 'star' | 'spiral';

interface State {
  p: number;
  q: number;
  mode: Mode;
}

interface Preset {
  label: string;
  p: number;
  q: number;
}

interface Point {
  x: number;
  y: number;
}

const SVG_NS = 'http://www.w3.org/2000/svg';
const stage = document.getElementById('stage') as unknown as SVGSVGElement;
const nSlider = document.getElementById('nSlider') as HTMLInputElement;
const nReadout = document.getElementById('nReadout') as HTMLSpanElement;
const fExterior = document.getElementById('fExterior') as HTMLSpanElement;
const fInterior = document.getElementById('fInterior') as HTMLSpanElement;
const fSum = document.getElementById('fSum') as HTMLSpanElement;
const fNote = document.getElementById('fNote') as HTMLDivElement;
const drawSummary = document.getElementById('drawSummary') as HTMLElement;
const endLegend = document.getElementById('endLegend') as HTMLSpanElement;
const modeSwitch = document.getElementById('modeSwitch') as HTMLDivElement;
const regularChips = document.getElementById('regularChips') as HTMLDivElement;
const starChips = document.getElementById('starChips') as HTMLDivElement;
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// p, q (既約分数) を正として状態を持つ。n = p/q。
const state: State = { p: 5, q: 2, mode: 'auto' };

const REGULAR_PRESETS: Preset[] = [
  { label: '三角形', p: 3, q: 1 },
  { label: '四角形', p: 4, q: 1 },
  { label: '五角形', p: 5, q: 1 },
  { label: '六角形', p: 6, q: 1 },
  { label: '八角形', p: 8, q: 1 },
];
const STAR_PRESETS: Preset[] = [
  { label: '{5/2} 五芒星', p: 5, q: 2 },
  { label: '{7/2} 七芒星', p: 7, q: 2 },
  { label: '{7/3} 七角星', p: 7, q: 3 },
  { label: '{8/3} 八角星', p: 8, q: 3 },
  { label: '{9/2} 九角星', p: 9, q: 2 },
];

const KANJI_NUM = ['', '', '', '三', '四', '五', '六', '七', '八', '九', '十'];
function kanjiOr(n: number): string { return (KANJI_NUM[n] || String(n)) + '角形'; }

function gcd(a: number, b: number): number {
  a = Math.abs(a); b = Math.abs(b);
  while (b) { [a, b] = [b, a % b]; }
  return a || 1;
}

function fractionFromDecimal(x: number): { p: number; q: number } {
  const p10 = Math.round(x * 10);
  const g = gcd(p10, 10);
  return { p: p10 / g, q: 10 / g };
}

function buildChips(container: HTMLDivElement, presets: Preset[]): void {
  presets.forEach(preset => {
    const btn = document.createElement('button');
    btn.className = 'chip';
    btn.type = 'button';
    btn.textContent = preset.label;
    btn.addEventListener('click', () => {
      state.p = preset.p;
      state.q = preset.q;
      nSlider.value = (preset.p / preset.q).toFixed(1);
      render();
    });
    container.appendChild(btn);
  });
}
buildChips(regularChips, REGULAR_PRESETS);
buildChips(starChips, STAR_PRESETS);

nSlider.addEventListener('input', () => {
  const frac = fractionFromDecimal(parseFloat(nSlider.value));
  state.p = frac.p;
  state.q = frac.q;
  render();
});

modeSwitch.querySelectorAll('button').forEach(btn => {
  btn.addEventListener('click', () => {
    state.mode = (btn as HTMLButtonElement).dataset.mode as Mode;
    modeSwitch.querySelectorAll('button').forEach(b => b.classList.toggle('active', b === btn));
    render();
  });
});

function computeVertices(n: number, edgeCount: number): Point[] {
  const exterior = 360 / n;
  let heading = -90, x = 0, y = 0;
  const pts: Point[] = [{ x, y }];
  const full = Math.floor(edgeCount + 1e-9);
  const frac = edgeCount - full;
  for (let i = 0; i < full; i++) {
    const rad = heading * Math.PI / 180;
    x += Math.cos(rad); y += Math.sin(rad);
    pts.push({ x, y });
    heading += exterior;
  }
  if (frac > 1e-6) {
    const rad = heading * Math.PI / 180;
    x += Math.cos(rad) * frac; y += Math.sin(rad) * frac;
    pts.push({ x, y });
  }
  return pts;
}

function fmtDeg(v: number): string { return v.toFixed(1) + '°'; }

function updateChipActiveStates(): void {
  const all = [...Array.from(regularChips.children), ...Array.from(starChips.children)];
  const presets = [...REGULAR_PRESETS, ...STAR_PRESETS];
  all.forEach((el, i) => {
    const preset = presets[i];
    el.classList.toggle('active', preset.p === state.p && preset.q === state.q);
  });
}

function render(): void {
  const n = state.p / state.q;
  nReadout.textContent = 'n = ' + (Number.isInteger(n) ? n.toFixed(1) : n.toFixed(3).replace(/0+$/, '').replace(/\.$/, '.0'));
  updateChipActiveStates();

  const exterior = 360 / n;
  const interior = 180 - exterior;
  const sumInterior = n * interior;
  fExterior.textContent = fmtDeg(exterior);
  fInterior.textContent = fmtDeg(interior);
  fSum.textContent = fmtDeg(sumInterior);

  const q = state.q, p = state.p;
  const autoMode: Mode = q <= 5 ? 'star' : 'spiral';
  const activeMode: Mode = state.mode === 'auto' ? autoMode : state.mode;

  const edgeCount = activeMode === 'star' ? p : n;
  const closes = activeMode === 'star' || Number.isInteger(n);

  if (activeMode === 'star') {
    const shapeWord = q === 1 ? kanjiOr(p) : ('{' + p + '/' + q + '}');
    drawSummary.textContent = q === 1
      ? `${shapeWord} ・ ${p}辺 ・ 1周`
      : `${shapeWord}型 ・ ${p}辺 ・ ${q}周`;
    if (q === 1) {
      fNote.innerHTML = `n = <b>${p}</b> は整数なので、ふつうの凸${p}角形になります。`;
    } else {
      fNote.innerHTML = `n = <b>${p}/${q}</b>(既約分数)。${p} 本の辺を描くと ${q} 周してぴったり出発点に戻るため、星型多角形として閉じます。`;
    }
    endLegend.style.visibility = 'hidden';
  } else {
    const full = Math.floor(n);
    const fracPart = n - full;
    drawSummary.textContent = fracPart > 1e-6
      ? `螺旋 ・ ${full}辺 + 端数${fracPart.toFixed(1)}辺`
      : `${kanjiOr(full)} ・ ${full}辺 ・ 1周`;
    if (closes) {
      fNote.innerHTML = `n = <b>${n.toFixed(1)}</b> は整数なので、${full}本の辺でぴったり閉じます。`;
    } else {
      fNote.innerHTML = `n = <b>${p}/${q}</b> は分母 q=${q} が大きく、少ない周回では閉じません。外角 ${fmtDeg(exterior)} ずつ向きを変えながら ${n.toFixed(1)} 本分の辺を描いた「開いた螺旋」です。`;
    }
    endLegend.style.visibility = fracPart > 1e-6 || !closes ? 'visible' : 'hidden';
  }

  drawShape(computeVertices(n, edgeCount), closes);
}

function svgEl(tag: string, attrs: Record<string, string | number>): SVGElement {
  const el = document.createElementNS(SVG_NS, tag);
  for (const k in attrs) el.setAttribute(k, String(attrs[k]));
  return el;
}

function drawShape(pts: Point[], closesShape: boolean): void {
  stage.replaceChildren();

  const xs = pts.map(pt => pt.x), ys = pts.map(pt => pt.y);
  const minX = Math.min(...xs), maxX = Math.max(...xs);
  const minY = Math.min(...ys), maxY = Math.max(...ys);
  const w = Math.max(maxX - minX, 0.001), h = Math.max(maxY - minY, 0.001);
  const view = 100, margin = 14;
  const scale = (view - margin * 2) / Math.max(w, h);
  const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;
  const toSvg = (pt: Point): Point => ({
    x: view / 2 + (pt.x - cx) * scale,
    y: view / 2 + (pt.y - cy) * scale,
  });
  const svgPts = pts.map(toSvg);

  // 方眼
  const grid = document.createElementNS(SVG_NS, 'g');
  grid.setAttribute('class', 'grid-lines');
  for (let i = 0; i <= 10; i++) {
    const pos = i * 10;
    grid.appendChild(svgEl('line', { x1: pos, y1: 0, x2: pos, y2: 100 }));
    grid.appendChild(svgEl('line', { x1: 0, y1: pos, x2: 100, y2: pos }));
  }
  stage.appendChild(grid);

  const d = svgPts.map((pt, i) => (i === 0 ? 'M' : 'L') + pt.x.toFixed(3) + ',' + pt.y.toFixed(3)).join(' ');
  const path = document.createElementNS(SVG_NS, 'path') as SVGPathElement;
  path.setAttribute('d', d);
  path.setAttribute('class', 'poly-line');
  stage.appendChild(path);

  const length = path.getTotalLength();
  if (reduceMotion) {
    path.style.strokeDasharray = 'none';
  } else {
    path.style.strokeDasharray = String(length);
    path.style.strokeDashoffset = String(length);
    path.getBoundingClientRect(); // reflow
    path.style.transition = 'stroke-dashoffset ' + Math.min(1.4, 0.4 + length * 0.01) + 's ease-out';
    requestAnimationFrame(() => { path.style.strokeDashoffset = '0'; });
  }

  // 頂点マーカー
  const start = svgPts[0];
  stage.appendChild(svgEl('circle', { cx: start.x, cy: start.y, r: 2.1, class: 'marker-start' }));

  const isOpen = !closesShape || (svgPts.length > 1 &&
    (Math.abs(svgPts[0].x - svgPts[svgPts.length - 1].x) > 0.05 ||
     Math.abs(svgPts[0].y - svgPts[svgPts.length - 1].y) > 0.05));
  if (isOpen) {
    const end = svgPts[svgPts.length - 1];
    stage.appendChild(svgEl('circle', { cx: end.x, cy: end.y, r: 2.1, class: 'marker-end' }));
  }
}

render();
