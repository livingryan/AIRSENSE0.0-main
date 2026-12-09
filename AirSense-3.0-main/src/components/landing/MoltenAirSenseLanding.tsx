import * as React from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { aqiService } from '@/services/aqiService';
import { getAqiCategory } from '@/data/indiaData';
import { DemoBadge } from '@/components/ui/DemoBadge';

const VERT = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';

const INK_FRAG = [
  'precision highp float;',
  'uniform vec2 uRes;uniform float uDpr;uniform vec3 uPts[64];uniform int uCount;uniform float uTime;',
  'uniform vec3 uInk;uniform int uMode;uniform sampler2D uTex;uniform float uHasTex;',
  'float field(vec2 q){float f=0.;for(int i=0;i<64;i++){if(i>=uCount)break;vec3 b=uPts[i];vec2 d=q-b.xy;float k=clamp(1.-dot(d,d)/(4.*b.z*b.z+.001),0.,1.);f+=2.37*k*k*k;}return f;}',
  'void main(){',
  ' vec2 q=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y)/uDpr;',
  ' float f=field(q);',
  ' float w=fwidth(f)*1.2+0.02;',
  ' float a=smoothstep(1.-w,1.+w,f);',
  ' vec2 uv=gl_FragCoord.xy/uRes;',
  ' vec4 tex=uHasTex>0.5?texture2D(uTex,uv):vec4(0.);',
  ' vec3 col;',
  ' if(uMode==1){',
  '  float fs=field(q+vec2(26.,-30.));',
  '  float rim=1.-smoothstep(1.,1.6,fs);',
  '  col=mix(tex.rgb,vec3(0.03,0.05,0.09),rim*0.92);',
  ' }else{',
  '  vec3 irid=0.55+0.45*cos(6.2832*(f*0.22+q.x*0.0016-q.y*0.001+uTime*0.12+vec3(0.,0.33,0.67)));',
  '  float edge=1.-smoothstep(1.,2.4,f);',
  '  vec3 chrome=mix(vec3(.88,.94,1.0),irid,.22+.78*edge);',
  '  col=mix(uInk,chrome,tex.r);',
  ' }',
  ' gl_FragColor=vec4(col*a,a);',
  '}',
].join('\n');

type Gl = {
  gl: WebGLRenderingContext;
  prog: WebGLProgram;
  u: (n: string) => WebGLUniformLocation | null;
  tex: WebGLTexture | null;
};

function makeGl(canvas: HTMLCanvasElement, frag: string): Gl | null {
  const off = () => {
    canvas.style.display = 'none';
    return null;
  };
  canvas.addEventListener('webglcontextlost', off);
  const gl = canvas.getContext('webgl', {
    premultipliedAlpha: true,
    alpha: true,
    antialias: false,
  });
  if (!gl || gl.isContextLost()) return off();
  gl.getExtension('OES_standard_derivatives');
  const sh = (type: number, src: string) => {
    const s = gl.createShader(type);
    if (!s) return null;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null;
  };
  const fragSrc = '#extension GL_OES_standard_derivatives : enable\n' + frag;
  const vs = sh(gl.VERTEX_SHADER, VERT);
  const fs = sh(gl.FRAGMENT_SHADER, fragSrc);
  if (!vs || !fs) return off();
  const prog = gl.createProgram();
  if (!prog) return off();
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return off();
  gl.useProgram(prog);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'p');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const cache: Record<string, WebGLUniformLocation | null> = {};
  const u = (n: string) => (n in cache ? cache[n] : (cache[n] = gl.getUniformLocation(prog, n)));
  return { gl, prog, u, tex: null };
}

function uploadTex(g: Gl, src: HTMLCanvasElement) {
  const { gl } = g;
  if (!g.tex) g.tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, g.tex);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
}

type Blob = { x: number; y: number; r: number; born: number; hold: number };

function paintText(ctx: CanvasRenderingContext2D, el: HTMLElement, origin: DOMRect, dpr: number) {
  const cs = getComputedStyle(el);
  const r = el.getBoundingClientRect();
  ctx.save();
  ctx.scale(dpr, dpr);
  ctx.fillStyle = '#fff';
  ctx.textBaseline = 'alphabetic';
  ctx.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
  const ls = parseFloat(cs.letterSpacing);
  const c = ctx as CanvasRenderingContext2D & { letterSpacing?: string };
  if ('letterSpacing' in c) c.letterSpacing = `${isNaN(ls) ? 0 : ls}px`;
  const m = ctx.measureText('Hg');
  const ascent = m.fontBoundingBoxAscent || parseFloat(cs.fontSize) * 0.8;
  const descent = m.fontBoundingBoxDescent || parseFloat(cs.fontSize) * 0.2;
  const lh = ascent + descent;
  const pad = (r.height - lh) / 2;
  const raw = el.textContent || '';
  const txt =
    cs.textTransform === 'uppercase'
      ? raw.toUpperCase()
      : cs.textTransform === 'lowercase'
        ? raw.toLowerCase()
        : raw;
  ctx.fillText(txt, r.left - origin.left, r.top - origin.top + pad + ascent);
  ctx.restore();
}

const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const span = (t: number, ab: number[]) => clamp01((t - ab[0]) / (ab[1] - ab[0]));
const easeOut3 = (x: number) => 1 - Math.pow(1 - x, 3);
const easeInOut3 = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);

function swooshAt(u: number) {
  const P = [
    [0.3, 0.08],
    [0.55, 0.42],
    [0.86, 0.58],
    [0.76, 0.96],
    [0.46, 0.69],
    [0.2, 0.58],
    [0.03, 0.85],
  ];
  const s = clamp01(u) * (P.length - 1);
  const i = Math.min(P.length - 2, Math.floor(s));
  const f = s - i;
  const p0 = P[Math.max(0, i - 1)];
  const p1 = P[i];
  const p2 = P[i + 1];
  const p3 = P[Math.min(P.length - 1, i + 2)];
  const cr = (a: number, b: number, c: number, d: number) =>
    0.5 *
    (2 * b +
      (-a + c) * f +
      (2 * a - 5 * b + 4 * c - d) * f * f +
      (-a + 3 * b - 3 * c + d) * f * f * f);
  return [cr(p0[0], p1[0], p2[0], p3[0]), cr(p0[1], p1[1], p2[1], p3[1])];
}

function inkLife(age: number, hold: number) {
  if (age < hold) return 1;
  const k = (age - hold) / 0.3;
  return k >= 1 ? 0 : 1 - k * k;
}

const MODULES = [
  { title: 'Methane Map', kind: 'Spatial', code: '01', to: '/map', tile: '#0284C7', ink: '#E0F2FE' },
  { title: 'Air Quality', kind: 'CPCB Index', code: '02', to: '/aqi', tile: '#0D9488', ink: '#CCFBF1' },
  { title: 'Weather', kind: 'Open-Meteo', code: '03', to: '/weather', tile: '#1D4ED8', ink: '#DBEAFE' },
  { title: 'Attribution', kind: 'Sources', code: '04', to: '/source-analysis', tile: '#0F766E', ink: '#CCFBF1' },
  { title: 'Forecasts', kind: '72-Hour', code: '05', to: '/predictions', tile: '#4338CA', ink: '#E0E7FF' },
  { title: 'Reports', kind: 'PDF / CSV', code: '06', to: '/reports', tile: '#0369A1', ink: '#E0F2FE' },
];

const MANIFESTO = [
  'Forty Indian cities',
  'streaming hourly into one',
  'atmospheric record —',
  'observe, model, act.',
];

const CSS =
  '.as-mit-root{position:relative;width:100%;background:#070B12;color:#E2E8F0;font-family:var(--font-body);overflow-x:clip}' +
  '.as-mit-root *{box-sizing:border-box}' +
  '.as-mit-hero{position:relative;height:100svh;min-height:600px;overflow:hidden;isolation:isolate;background:#070B12}' +
  '.as-mit-nav{position:absolute;left:0;right:0;top:0;z-index:var(--z-sticky-header);display:flex;align-items:center;justify-content:space-between;padding:clamp(16px,2.2vw,28px) clamp(18px,2.8vw,40px);pointer-events:none}' +
  '.as-mit-nav a{pointer-events:auto}' +
  '.as-mit-pills{display:flex;gap:8px}' +
  '.as-mit-pill{font-family:var(--font-mono);font-size:10px;font-weight:600;letter-spacing:.14em;text-transform:uppercase;color:#CBD5E1;text-decoration:none;border:1px solid rgba(148,163,184,.35);border-radius:999px;padding:7px 14px;transition:background .2s,color .2s,border-color .2s}' +
  '.as-mit-pill:hover{background:#E2E8F0;color:#070B12;border-color:#E2E8F0}' +
  '.as-mit-head{position:absolute;z-index:1;left:clamp(18px,2.8vw,40px);right:clamp(18px,2.8vw,40px);top:24%;display:flex;flex-direction:column;align-items:flex-start}' +
  '.as-mit-mark{margin:0;line-height:.86;white-space:nowrap}' +
  '.as-mit-name{font-family:var(--font-display);font-weight:800;font-size:clamp(60px,14.5vw,220px);letter-spacing:-.06em;color:#F1F5F9}' +
  '.as-mit-tag{margin:24px 0 0;font-family:var(--font-mono);font-size:11px;font-weight:500;letter-spacing:.16em;line-height:1.5;text-transform:uppercase;color:#94A3B8}' +
  '.as-mit-inkc{position:absolute;inset:0;width:100%;height:100%;z-index:2;pointer-events:none;display:block}' +
  '.as-mit-cue{position:absolute;z-index:3;left:50%;bottom:4%;transform:translateX(-50%);display:flex;flex-direction:column;align-items:center;gap:6px;font-family:var(--font-mono);font-size:9px;font-weight:600;letter-spacing:.2em;text-transform:uppercase;color:#64748B}' +
  '.as-mit-reel{position:relative;height:185svh;background:#070B12}' +
  '.as-mit-reel-pin{position:sticky;top:0;height:100svh;display:flex;align-items:center;justify-content:center;overflow:hidden}' +
  '.as-mit-reel-card{position:relative;width:100%;height:100%;overflow:hidden;background:#0D1526;will-change:clip-path;display:flex;flex-direction:column;justify-content:space-between;padding:clamp(24px,4vw,56px)}' +
  '.as-mit-about{position:relative;z-index:2;margin-top:-14svh;padding:calc(14svh + clamp(40px,7vw,100px)) clamp(18px,2.8vw,40px) clamp(48px,7vw,96px);background:#0B1220}' +
  '.as-mit-about-edge{position:absolute;left:0;top:0;width:100%;height:14svh;display:block;background:#070B12}' +
  '.as-mit-kicker{font-family:var(--font-mono);font-size:10px;font-weight:600;letter-spacing:.2em;text-transform:uppercase;color:#64748B;margin:0 0 18px}' +
  '.as-mit-manifesto{margin:0;font-family:var(--font-display);font-weight:600;font-size:clamp(26px,4.3vw,68px);line-height:.98;letter-spacing:-.035em;text-transform:uppercase;color:#F1F5F9}' +
  '.as-mit-manifesto span{display:block;overflow:hidden;padding-bottom:.05em}' +
  '.as-mit-manifesto span i{display:block;font-style:normal;will-change:transform}' +
  '.as-mit-manifesto span:first-child i{padding-left:34%}' +
  '.as-mit-works{position:relative;padding:clamp(24px,4vw,60px) clamp(18px,2.8vw,40px) clamp(64px,8vw,120px);isolation:isolate;background:#0B1220}' +
  '.as-mit-works-c{position:absolute;inset:0;width:100%;height:100%;z-index:0;pointer-events:none;display:block}' +
  '.as-mit-grid{position:relative;z-index:1;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:0;list-style:none;margin:0;padding:0;border-top:1px solid rgba(148,163,184,.12);border-left:1px solid rgba(148,163,184,.12)}' +
  '.as-mit-card{position:relative;aspect-ratio:1/0.86;display:flex;flex-direction:column;justify-content:space-between;padding:8%;border-right:1px solid rgba(148,163,184,.12);border-bottom:1px solid rgba(148,163,184,.12)}' +
  '.as-mit-card a{position:absolute;inset:0;z-index:2}' +
  '.as-mit-card a:focus-visible{outline:2px solid #38BDF8;outline-offset:-4px}' +
  '.as-mit-meta{display:flex;justify-content:space-between;font-family:var(--font-mono);font-size:11px;font-weight:600;letter-spacing:.08em;text-transform:uppercase;color:#CBD5E1}' +
  '.as-mit-meta span:last-child{color:#64748B}' +
  '.as-mit-foot{position:relative;background:#05080F;color:#E2E8F0;isolation:isolate;overflow:hidden;min-height:clamp(340px,54svh,560px);display:flex;flex-direction:column;justify-content:flex-end;padding:clamp(24px,3.2vw,44px) clamp(18px,2.8vw,40px);border-top:1px solid rgba(148,163,184,.12)}' +
  '.as-mit-foot-c{position:absolute;inset:0;width:100%;height:100%;z-index:1;pointer-events:none;display:block}' +
  '.as-mit-sign{position:relative;z-index:2;margin:0 0 42px;display:flex;justify-content:center}' +
  '.as-mit-sign b{font-family:var(--font-display);font-weight:800;font-size:clamp(44px,10.5vw,170px);letter-spacing:-.045em;line-height:.85;white-space:nowrap;text-transform:uppercase;color:#F1F5F9}' +
  '.as-mit-foot-row{position:relative;z-index:3;display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,1fr);align-items:center;gap:12px 24px;font-family:var(--font-mono);font-size:11px;font-weight:500;letter-spacing:.12em;line-height:1.4;text-transform:uppercase;color:#94A3B8}' +
  '.as-mit-foot-row > :first-child{justify-self:start}' +
  '.as-mit-foot-row > :last-child{justify-self:end}' +
  '.as-mit-foot-row a{color:#E2E8F0;text-decoration:none;border-bottom:1px solid rgba(226,232,240,.3)}' +
  '.as-mit-foot-row a:hover{border-color:#38BDF8;color:#38BDF8}' +
  '@media (max-width:900px){.as-mit-foot-row{grid-template-columns:1fr}.as-mit-foot-row > :last-child{justify-self:start}}' +
  '@media (max-width:720px){.as-mit-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.as-mit-pills{display:none}.as-mit-manifesto span:first-child i{padding-left:0}}';

export function MoltenAirSenseLanding() {
  const { user } = useAuth();
  const [telemetry, setTelemetry] = React.useState({ medianAqi: 142, stationCount: 40, isDemo: true });

  React.useEffect(() => {
    let active = true;
    const timer = window.setTimeout(() => {
      active = false;
    }, 4000);
    aqiService
      .getAqiObservations()
      .then((res) => {
        if (!active || !res.data.length) return;
        const sorted = [...res.data].map((d) => d.aqi).sort((a, b) => a - b);
        const medianAqi = Math.round(sorted[Math.floor(sorted.length / 2)] ?? 142);
        setTelemetry({ medianAqi, stationCount: res.data.length, isDemo: res.isDemo });
      })
      .catch(() => {})
      .finally(() => window.clearTimeout(timer));
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, []);

  const rootRef = React.useRef<HTMLDivElement | null>(null);
  const heroRef = React.useRef<HTMLElement | null>(null);
  const inkRef = React.useRef<HTMLCanvasElement | null>(null);
  const nameRef = React.useRef<HTMLSpanElement | null>(null);
  const reelRef = React.useRef<HTMLElement | null>(null);
  const reelCardRef = React.useRef<HTMLDivElement | null>(null);
  const aboutRef = React.useRef<HTMLElement | null>(null);
  const edgeRef = React.useRef<SVGPathElement | null>(null);
  const worksRef = React.useRef<HTMLElement | null>(null);
  const worksCanvasRef = React.useRef<HTMLCanvasElement | null>(null);
  const footRef = React.useRef<HTMLElement | null>(null);
  const footCanvasRef = React.useRef<HTMLCanvasElement | null>(null);
  const signRef = React.useRef<HTMLElement | null>(null);

  React.useEffect(() => {
    const root = rootRef.current;
    const hero = heroRef.current;
    if (!root || !hero) return;

    const still =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let alive = true;
    const t0 = performance.now() / 1000;
    const now = () => performance.now() / 1000;
    const clock = () => (still ? 99 : now() - t0);

    const inkGl = inkRef.current ? makeGl(inkRef.current, INK_FRAG) : null;
    const worksGl = worksCanvasRef.current ? makeGl(worksCanvasRef.current, INK_FRAG) : null;
    const footGl = footCanvasRef.current ? makeGl(footCanvasRef.current, INK_FRAG) : null;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);

    const sizeCanvas = (c: HTMLCanvasElement | null, box: HTMLElement | null) => {
      if (!c || !box) return { w: 1, h: 1 };
      const r = box.getBoundingClientRect();
      const w = Math.max(1, Math.round(r.width));
      const h = Math.max(1, Math.round(r.height));
      if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) {
        c.width = Math.round(w * dpr);
        c.height = Math.round(h * dpr);
      }
      return { w, h };
    };

    const paintHeroMask = () => {
      if (!inkGl || !inkRef.current || !nameRef.current) return;
      const c = document.createElement('canvas');
      c.width = inkRef.current.width;
      c.height = inkRef.current.height;
      const x = c.getContext('2d');
      if (!x) return;
      paintText(x, nameRef.current, hero.getBoundingClientRect(), dpr);
      uploadTex(inkGl, c);
    };

    const paintSignMask = () => {
      if (!footGl || !footCanvasRef.current || !footRef.current || !signRef.current) return;
      const c = document.createElement('canvas');
      c.width = footCanvasRef.current.width;
      c.height = footCanvasRef.current.height;
      const x = c.getContext('2d');
      if (!x) return;
      paintText(x, signRef.current, footRef.current.getBoundingClientRect(), dpr);
      uploadTex(footGl, c);
    };

    const paintTiles = () => {
      const sec = worksRef.current;
      const cv = worksCanvasRef.current;
      if (!worksGl || !sec || !cv) return;
      const c = document.createElement('canvas');
      c.width = cv.width;
      c.height = cv.height;
      const x = c.getContext('2d');
      if (!x) return;
      const o = sec.getBoundingClientRect();
      x.scale(dpr, dpr);
      x.fillStyle = '#0B1220';
      x.fillRect(0, 0, c.width, c.height);
      const cards = Array.from(sec.querySelectorAll('[data-card]')) as HTMLElement[];
      cards.forEach((el, i) => {
        const r = el.getBoundingClientRect();
        const mod = MODULES[i];
        x.fillStyle = mod.tile;
        x.fillRect(r.left - o.left, r.top - o.top, r.width + 1, r.height + 1);
        x.save();
        x.beginPath();
        x.rect(r.left - o.left, r.top - o.top, r.width, r.height);
        x.clip();
        x.fillStyle = mod.ink;
        x.font = `800 ${Math.round(r.width * 0.16)}px var(--font-display), system-ui, sans-serif`;
        x.textBaseline = 'middle';
        x.fillText(mod.title.toUpperCase(), r.left - o.left + r.width * 0.06, r.top - o.top + r.height * 0.5);
        x.restore();
      });
      uploadTex(worksGl, c);
    };

    let heroBox = { w: 1, h: 1 };
    let nameBox = { top: 1, h: 1 };
    let worksBox = { w: 1, h: 1 };
    let footBox = { w: 1, h: 1 };

    const layout = () => {
      heroBox = sizeCanvas(inkRef.current, hero);
      if (nameRef.current) {
        const nr = nameRef.current.getBoundingClientRect();
        nameBox = { top: nr.top - hero.getBoundingClientRect().top, h: Math.max(1, nr.height) };
      }
      worksBox = sizeCanvas(worksCanvasRef.current, worksRef.current);
      footBox = sizeCanvas(footCanvasRef.current, footRef.current);
      paintHeroMask();
      paintSignMask();
      paintTiles();
    };
    layout();
    const fonts = (document as Document & { fonts?: FontFaceSet }).fonts;
    if (fonts && fonts.ready) fonts.ready.then(() => alive && layout());
    const ro = new ResizeObserver(() => layout());
    ro.observe(root);

    let px = -1e4;
    let py = -1e4;
    let lastPx = -1e4;
    let lastPy = -1e4;
    const onMove = (e: PointerEvent) => {
      px = e.clientX;
      py = e.clientY;
    };
    window.addEventListener('pointermove', onMove, { passive: true });

    const heroTrail: Blob[] = [];
    const footTrail: Blob[] = [];
    const pushTrail = (trail: Blob[], x: number, y: number, r: number, hold: number, born = now()) => {
      trail.push({ x, y, r, born, hold });
      if (trail.length > 50) trail.shift();
    };
    const chain = Array.from({ length: 9 }, () => ({ x: 0, y: 0 }));
    let chainInit = false;

    const pts = new Float32Array(64 * 3);
    const draw = (
      g: Gl | null,
      blobs: { x: number; y: number; r: number }[],
      mode: number,
      inkColor: number[],
      t: number,
    ) => {
      if (!g) return;
      const { gl } = g;
      gl.viewport(0, 0, gl.canvas.width, gl.canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      const n = Math.min(64, blobs.length);
      pts.fill(0);
      for (let i = 0; i < n; i++) {
        pts[i * 3] = blobs[i].x;
        pts[i * 3 + 1] = blobs[i].y;
        pts[i * 3 + 2] = blobs[i].r;
      }
      gl.uniform2f(g.u('uRes'), gl.canvas.width, gl.canvas.height);
      gl.uniform1f(g.u('uDpr'), dpr);
      gl.uniform3fv(g.u('uPts'), pts);
      gl.uniform1i(g.u('uCount'), n);
      gl.uniform1f(g.u('uTime'), t);
      gl.uniform3f(g.u('uInk'), inkColor[0], inkColor[1], inkColor[2]);
      gl.uniform1i(g.u('uMode'), mode);
      gl.uniform1f(g.u('uHasTex'), g.tex ? 1 : 0);
      if (g.tex) {
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, g.tex);
        gl.uniform1i(g.u('uTex'), 0);
      }
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };

    const inView = (el: Element | null) => {
      if (!el) return false;
      const r = el.getBoundingClientRect();
      return r.bottom > -50 && r.top < window.innerHeight + 50;
    };

    let raf = 0;
    let wander = 0;
    let swooshU = 0;
    const SWOOSH = [0.2, 1.4];

    const frame = () => {
      raf = requestAnimationFrame(frame);
      const t = clock();
      const tn = now();
      const vh = window.innerHeight;

      if (inkGl && inView(hero)) {
        const hr = hero.getBoundingClientRect();
        const blobs: { x: number; y: number; r: number }[] = [];
        const unit = nameBox.h / 180;
        if (!still) {
          const dropK = easeOut3(span(t, [0, 0.5]));
          for (let j = 0; j < 14; j++) {
            const u = j / 13;
            const wob = Math.sin(tn * 1.7 - u * 4) * 6 * (1 - u);
            blobs.push({
              x: heroBox.w * (0.3 + 0.14 * u) + wob,
              y: nameBox.top + nameBox.h * (0.04 - 0.38 * u + 0.11 * u * u) + Math.sin(tn * 2.1 - u * 3) * 3 * u,
              r: Math.max(14, 42 * (1 - u)) * unit * dropK,
            });
          }
          if (t < SWOOSH[1] + 0.05) {
            const u = easeInOut3(span(t, SWOOSH));
            const step = 38 * unit;
            while (swooshU < u) {
              const p = swooshAt(swooshU);
              const hx = p[0] * heroBox.w;
              const hy = nameBox.top + p[1] * nameBox.h;
              const last = heroTrail[heroTrail.length - 1];
              if (!last || Math.hypot(last.x - hx, last.y - hy) >= step) {
                pushTrail(heroTrail, hx, hy, 31 * unit * (0.88 + 0.2 * Math.sin(swooshU * 9)), 1.1, tn - (t - SWOOSH[0]) + swooshU * 1.4);
              }
              swooshU += 0.004;
            }
          }
        }
        const lx = px - hr.left;
        const ly = py - hr.top;
        if (!still && lx > 0 && ly > 0 && lx < heroBox.w && ly < heroBox.h) {
          const d = Math.hypot(px - lastPx, py - lastPy);
          if (d > 14) {
            const speed = Math.min(1, d / 60);
            const steps = lastPx < -1e3 ? 1 : Math.min(6, Math.ceil(d / 22));
            for (let s2 = 1; s2 <= steps; s2++) {
              const f = s2 / steps;
              pushTrail(
                heroTrail,
                lastPx < -1e3 ? lx : lx - (px - lastPx) * (1 - f),
                lastPx < -1e3 ? ly : ly - (py - lastPy) * (1 - f),
                (20 + 12 * speed) * unit,
                0.35,
              );
            }
            lastPx = px;
            lastPy = py;
          }
        }
        for (let i = heroTrail.length - 1; i >= 0; i--) {
          const b = heroTrail[i];
          const k = inkLife(tn - b.born, b.hold);
          if (k <= 0) {
            heroTrail.splice(i, 1);
            continue;
          }
          blobs.push({ x: b.x, y: b.y + (1 - k) * 18 * unit, r: b.r * Math.sqrt(k) });
        }
        draw(inkGl, blobs.slice(-64), 0, [0.02, 0.04, 0.08], tn);
      }

      const reel = reelRef.current;
      const card = reelCardRef.current;
      if (reel && card) {
        const r = reel.getBoundingClientRect();
        const k = still ? 1 : easeInOut3(clamp01(-r.top / (vh * 0.7)));
        const ix = (1 - k) * 12;
        const iy = (1 - k) * 32;
        card.style.clipPath = `inset(${iy.toFixed(2)}% ${ix.toFixed(2)}% 0% ${ix.toFixed(2)}%)`;
      }

      const about = aboutRef.current;
      if (about) {
        const r = about.getBoundingClientRect();
        const k = clamp01((vh - r.top) / (vh * 0.9));
        const edge = edgeRef.current;
        if (edge) {
          const bulge = (1 - k) * 100;
          edge.setAttribute(
            'd',
            `M0,${bulge.toFixed(1)} C25,${(bulge * 0.15).toFixed(1)} 75,${(bulge * 0.15).toFixed(1)} 100,${bulge.toFixed(1)} L100,101 L0,101 Z`,
          );
        }
        const lines = Array.from(about.querySelectorAll('[data-line]')) as HTMLElement[];
        lines.forEach((el, i) => {
          const p = still
            ? 1
            : easeOut3(clamp01((vh * 0.92 - el.getBoundingClientRect().top) / (vh * 0.25) - i * 0.05));
          el.style.transform = `translateY(${((1 - p) * 105).toFixed(1)}%)`;
        });
      }

      const sec = worksRef.current;
      if (worksGl && sec && inView(sec)) {
        const r = sec.getBoundingClientRect();
        const inside = px > r.left && px < r.right && py > r.top && py < r.bottom;
        if (!still) wander += 0.004;
        const tw = still ? 0 : tn;
        const tx = inside ? px - r.left : worksBox.w * (0.5 + 0.36 * Math.sin(wander * 2.1));
        const ty = inside
          ? py - r.top
          : clamp01((vh * 0.5 - r.top) / Math.max(1, worksBox.h)) * worksBox.h +
            Math.sin(wander * 3.3) * worksBox.h * 0.08;
        if (!chainInit) {
          chain.forEach((c) => ((c.x = tx), (c.y = ty)));
          chainInit = true;
        }
        chain.forEach((c, i) => {
          const lead = i === 0 ? { x: tx, y: ty } : chain[i - 1];
          const k = still ? 1 : i === 0 ? 0.06 : 0.2;
          c.x += (lead.x - c.x) * k;
          c.y += (lead.y - c.y) * k;
        });
        const base = Math.min(worksBox.w, 1400) * 0.155;
        const blobs = chain.map((c, i) => ({
          x: c.x,
          y: c.y,
          r: base * (1 - i * 0.08) * (1 + 0.12 * Math.sin(tw * 2.3 + i * 1.7)),
        }));
        const head = chain[0];
        for (let j = 0; j < 2; j++) {
          const a2 = tw * (0.9 + j * 0.5) + j * 2.4;
          blobs.push({
            x: head.x + Math.cos(a2) * base * 0.75,
            y: head.y + Math.sin(a2) * base * 0.6,
            r: base * (0.42 - j * 0.08),
          });
        }
        draw(worksGl, blobs, 1, [0, 0, 0], tn);
      }

      const foot = footRef.current;
      if (footGl && foot && inView(foot)) {
        const r = foot.getBoundingClientRect();
        const lx = px - r.left;
        const ly = py - r.top;
        if (!still && lx > 0 && ly > 0 && lx < footBox.w && ly < footBox.h) {
          const d = Math.hypot(px - lastPx, py - lastPy);
          if (d > 14) {
            const steps = lastPx < -1e3 ? 1 : Math.min(6, Math.ceil(d / 24));
            for (let s2 = 1; s2 <= steps; s2++) {
              const f = s2 / steps;
              pushTrail(
                footTrail,
                lastPx < -1e3 ? lx : lx - (px - lastPx) * (1 - f),
                lastPx < -1e3 ? ly : ly - (py - lastPy) * (1 - f),
                26 + Math.min(1, d / 60) * 16,
                0.6,
              );
            }
            lastPx = px;
            lastPy = py;
          }
        }
        const blobs: { x: number; y: number; r: number }[] = [];
        const tw = still ? 0 : tn;
        const enter = still ? 1 : clamp01((vh - r.top) / Math.max(1, Math.min(footBox.h, vh * 0.6)));
        const sx = Math.min(footBox.w * 0.8, Math.max(footBox.w * 0.2, chainInit ? chain[0].x : footBox.w * 0.5));
        const poolY = footBox.h * 0.36;
        const p1 = clamp01(enter / 0.45);
        const p2 = easeOut3(clamp01((enter - 0.3) / 0.7));
        if (p1 > 0 && p2 < 0.85) {
          const len = p1 * poolY;
          const sr = 14 + 12 * (1 - p2 / 0.85);
          for (let y = -20; y < len; y += sr * 1.2) {
            blobs.push({ x: sx + Math.sin(y * 0.02 + tw * 2) * 4, y, r: sr });
          }
        }
        if (p2 > 0) {
          const spread = 30 + p2 * footBox.w * 0.5;
          const n = Math.min(40, Math.max(2, Math.ceil((2 * spread) / 34)));
          for (let j = 0; j <= n; j++) {
            const u = j / n;
            const bx = sx - spread + u * 2 * spread + Math.sin(tw * 0.3) * 40;
            const taper = Math.sin(Math.PI * u);
            blobs.push({
              x: bx,
              y: poolY + Math.sin(bx * 0.008 + tw * 0.8) * 12 + (u - 0.5) * 30,
              r: (26 + 18 * taper) * (0.7 + 0.3 * p2),
            });
          }
        }
        const room = 64 - blobs.length;
        for (let i = footTrail.length - 1; i >= 0; i--) {
          const b = footTrail[i];
          const k = inkLife(tn - b.born, b.hold);
          if (k <= 0) {
            footTrail.splice(i, 1);
            continue;
          }
          if (footTrail.length - i <= room) {
            blobs.push({ x: b.x, y: b.y + (1 - k) * 22, r: b.r * Math.sqrt(k) });
          }
        }
        draw(footGl, blobs.slice(0, 64), 0, [0.055, 0.647, 0.914], tn);
      }
    };
    raf = requestAnimationFrame(frame);

    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener('pointermove', onMove);
      for (const g of [inkGl, worksGl, footGl]) {
        if (g && g.tex) g.gl.deleteTexture(g.tex);
      }
    };
  }, []);

  const cat = getAqiCategory(telemetry.medianAqi);

  return (
    <div ref={rootRef} className="as-mit-root">
      <style>{CSS}</style>

      {/* 1. Hero with interactive liquid-chrome WebGL ink */}
      <header ref={heroRef} className="as-mit-hero">
        <nav className="as-mit-nav" aria-label="Primary">
          <Link to="/" className="font-display font-bold tracking-[0.06em] text-sm uppercase text-slate-100">
            AirSense
          </Link>
          <div className="as-mit-pills">
            <a className="as-mit-pill" href="#as-modules">
              Modules
            </a>
            <a className="as-mit-pill" href="#as-pipeline">
              Method
            </a>
            <Link className="as-mit-pill" to={user ? '/dashboard' : '/login'}>
              {user ? 'Dashboard' : 'Sign in'}
            </Link>
          </div>
        </nav>

        <div className="as-mit-head">
          <h1 className="as-mit-mark">
            <span ref={nameRef} className="as-mit-name">
              AirSense
            </span>
          </h1>
          <p className="as-mit-tag">
            Environmental telemetry across {telemetry.stationCount} Indian cities
          </p>
        </div>

        <canvas ref={inkRef} className="as-mit-inkc" aria-hidden="true" />

        <div className="as-mit-cue" aria-hidden="true">
          <svg width="24" height="44" viewBox="0 0 24 44">
            <line
              x1="12"
              y1="0"
              x2="12"
              y2="26"
              stroke="#64748B"
              strokeWidth="1.5"
              strokeDasharray="2 4"
              strokeLinecap="round"
            />
            <path
              d="M12 26 C18 29 20 36 15 40 C12 42 7 41 5 37 C3 32 6 28 12 26 Z"
              fill="#64748B"
            />
          </svg>
          Scroll
        </div>
      </header>

      {/* 2. Pin-and-grow live telemetry reel */}
      <section ref={reelRef} className="as-mit-reel" aria-label="Live telemetry">
        <div className="as-mit-reel-pin">
          <div ref={reelCardRef} className="as-mit-reel-card">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-slate-400">
                CPCB &amp; Open-Meteo · Hourly
              </span>
              {telemetry.isDemo ? (
                <DemoBadge show label="Representative" />
              ) : (
                <span className="font-mono text-[11px] uppercase tracking-[0.18em] text-emerald-400">
                  Live Feed
                </span>
              )}
            </div>

            <div className="my-auto">
              <p className="font-mono text-xs uppercase tracking-[0.2em] text-slate-400 mb-3">
                National Median AQI
              </p>
              <div className="flex items-baseline gap-6 flex-wrap">
                <span
                  className="font-display font-extrabold tracking-tight leading-none"
                  style={{ fontSize: 'clamp(64px, 14vw, 180px)', color: cat.color }}
                >
                  {telemetry.medianAqi}
                </span>
                <span className="font-display text-2xl sm:text-4xl font-semibold text-slate-200">
                  {cat.label}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-end justify-between gap-4 border-t border-slate-800/80 pt-6">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-slate-400">
                  Network Snapshot
                </p>
                <p className="font-display text-2xl sm:text-4xl font-bold tracking-tight text-slate-100 mt-1">
                  Forty cities. One store.
                </p>
              </div>
              <Link
                to={user ? '/dashboard' : '/login'}
                className="as-mit-pill !text-slate-100 !border-slate-500"
              >
                Open dashboard
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Curved horizon manifesto */}
      <section ref={aboutRef} id="as-pipeline" className="as-mit-about">
        <svg className="as-mit-about-edge" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <path ref={edgeRef} d="M0,100 C25,15 75,15 100,100 L100,101 L0,101 Z" fill="#0B1220" />
        </svg>
        <div>
          <p className="as-mit-kicker">Methodology</p>
          <p className="as-mit-manifesto">
            {MANIFESTO.map((line, i) => (
              <span key={i}>
                <i data-line="">{line}</i>
              </span>
            ))}
          </p>
        </div>
      </section>

      {/* 4. Flat 3x2 grid with roaming WebGL metaball tile reveal */}
      <section ref={worksRef} id="as-modules" className="as-mit-works" aria-label="Platform modules">
        <canvas ref={worksCanvasRef} className="as-mit-works-c" aria-hidden="true" />
        <ul className="as-mit-grid">
          {MODULES.map((m) => (
            <li key={m.to} className="as-mit-card" data-card="">
              <span className="font-mono text-xs text-slate-500">{m.code}</span>
              <div className="as-mit-meta">
                <span>{m.title}</span>
                <span>{m.kind}</span>
              </div>
              <Link to={user ? m.to : '/login'} aria-label={`${m.title} — ${m.kind}`} />
            </li>
          ))}
        </ul>
      </section>

      {/* 5. Dark footer with pouring liquid ink */}
      <footer ref={footRef} className="as-mit-foot">
        <canvas ref={footCanvasRef} className="as-mit-foot-c" aria-hidden="true" />
        <h2 className="as-mit-sign">
          <b ref={signRef}>Open Dashboard</b>
        </h2>
        <div className="as-mit-foot-row">
          <span>Open-Meteo · CPCB AQI</span>
          <div className="flex gap-5">
            <Link to="/experience">3D Experience</Link>
            <Link to={user ? '/dashboard' : '/login'}>{user ? 'Dashboard' : 'Sign in'}</Link>
          </div>
          <span>© 2026 AirSense</span>
        </div>
      </footer>
    </div>
  );
}
