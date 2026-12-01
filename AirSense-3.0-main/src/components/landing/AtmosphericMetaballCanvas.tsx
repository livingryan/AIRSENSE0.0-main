import { useEffect, useMemo, useRef, useState } from 'react';
import { detectGpuTier } from '@/lib/gpuTier';
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion';
import { WebGLGate } from '@/components/landing/WebGLGate';

const VERT_SRC = `
attribute vec2 aPos;
void main() {
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`;

const FRAG_SRC = `
precision mediump float;
uniform vec2 uRes;
uniform float uTime;
uniform vec3 uPts[12];

float field(vec2 q) {
  float f = 0.0;
  for (int i = 0; i < 12; i++) {
    vec3 b = uPts[i];
    vec2 d = q - b.xy;
    float k = clamp(1.0 - dot(d, d) / (4.0 * b.z * b.z + 0.0005), 0.0, 1.0);
    f += 2.35 * k * k * k;
  }
  return f;
}

void main() {
  vec2 q = gl_FragCoord.xy / uRes;
  float aspect = uRes.x / max(uRes.y, 1.0);
  vec2 qa = vec2(q.x * aspect, q.y);

  float f = field(qa);
  float a = smoothstep(0.88, 1.18, f);
  float rim = 1.0 - smoothstep(1.0, 1.85, f);

  vec3 base = vec3(0.02, 0.043, 0.094);     // #050B18
  vec3 cyan = vec3(0.220, 0.741, 0.973);    // #38BDF8
  vec3 emerald = vec3(0.063, 0.725, 0.506); // #10B981
  vec3 ocean = vec3(0.055, 0.647, 0.914);   // #0EA5E9

  float t = uTime * 0.25;
  vec3 plume = mix(cyan, mix(emerald, ocean, 0.5 + 0.5 * cos(t + q.y * 3.0)), 0.45 + 0.45 * sin(t + q.x * 3.0));
  vec3 col = mix(base, plume * (0.24 + 0.12 * rim) + base, a);

  gl_FragColor = vec4(col, 1.0);
}
`;

function MetaballPoster() {
  return (
    <div
      aria-hidden="true"
      className="absolute inset-0 pointer-events-none"
      style={{
        background:
          'radial-gradient(45% 45% at 25% 35%, rgba(14,165,233,0.14), transparent 70%),' +
          'radial-gradient(40% 45% at 75% 65%, rgba(16,185,129,0.12), transparent 70%),' +
          '#050B18',
      }}
    />
  );
}

function MetaballShaderSurface() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const gl = canvas.getContext('webgl', {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: 'low-power',
    });

    if (!gl) {
      setFailed(true);
      return;
    }

    const compile = (type: number, src: string) => {
      const sh = gl.createShader(type);
      if (!sh) return null;
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        gl.deleteShader(sh);
        return null;
      }
      return sh;
    };

    const vs = compile(gl.VERTEX_SHADER, VERT_SRC);
    const fs = compile(gl.FRAGMENT_SHADER, FRAG_SRC);
    if (!vs || !fs) {
      setFailed(true);
      return;
    }

    const prog = gl.createProgram();
    if (!prog) {
      setFailed(true);
      return;
    }
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      setFailed(true);
      return;
    }

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);

    const aPos = gl.getAttribLocation(prog, 'aPos');
    const uRes = gl.getUniformLocation(prog, 'uRes');
    const uTime = gl.getUniformLocation(prog, 'uTime');
    const uPts = gl.getUniformLocation(prog, 'uPts');

    let width = 1;
    let height = 1;
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5) * 0.5;
      width = Math.max(1, Math.floor(canvas.clientWidth * dpr));
      height = Math.max(1, Math.floor(canvas.clientHeight * dpr));
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      gl.viewport(0, 0, width, height);
    };
    resize();

    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    let raf = 0;
    let visible = true;
    let wander = 0;
    const start = performance.now();

    // Molten-Ink 9-node lagged chain + 2 orbiting droplets (12 total slots)
    const chain = Array.from({ length: 9 }, () => ({ x: 0.5, y: 0.5 }));
    let chainInit = false;
    let ptrInside = false;
    let ptrX = 0.5;
    let ptrY = 0.5;
    const ptsData = new Float32Array(12 * 3);

    const onPointerMove = (e: PointerEvent) => {
      const host = canvas.parentElement;
      if (!host) return;
      const r = host.getBoundingClientRect();
      if (!r.width || !r.height) return;
      const inside = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
      ptrInside = inside;
      if (inside) {
        ptrX = (e.clientX - r.left) / r.width;
        ptrY = 1 - (e.clientY - r.top) / r.height;
      }
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });

    const onLost = (e: Event) => {
      e.preventDefault();
      cancelAnimationFrame(raf);
      raf = 0;
    };
    canvas.addEventListener('webglcontextlost', onLost);

    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible && !document.hidden && !raf) {
        raf = requestAnimationFrame(draw);
      }
    });
    io.observe(canvas);

    const draw = (now: number) => {
      raf = 0;
      if (!visible || document.hidden) return;
      const t = (now - start) / 1000;
      wander += 0.004;
      const aspect = width / Math.max(height, 1);

      const tx = (ptrInside ? ptrX : 0.5 + 0.34 * Math.sin(wander * 2.1)) * aspect;
      const ty = ptrInside ? ptrY : 0.5 + 0.24 * Math.sin(wander * 3.3);

      if (!chainInit) {
        chain.forEach((c) => {
          c.x = tx;
          c.y = ty;
        });
        chainInit = true;
      }

      chain.forEach((c, i) => {
        const lead = i === 0 ? { x: tx, y: ty } : chain[i - 1];
        const k = i === 0 ? 0.06 : 0.2;
        c.x += (lead.x - c.x) * k;
        c.y += (lead.y - c.y) * k;
        const baseR = 0.145 * (1 - i * 0.08) * (1 + 0.1 * Math.sin(t * 2.1 + i * 1.6));
        ptsData[i * 3] = c.x;
        ptsData[i * 3 + 1] = c.y;
        ptsData[i * 3 + 2] = baseR;
      });

      const head = chain[0];
      for (let j = 0; j < 2; j++) {
        const a2 = t * (0.9 + j * 0.5) + j * 2.4;
        const idx = 9 + j;
        ptsData[idx * 3] = head.x + Math.cos(a2) * 0.11;
        ptsData[idx * 3 + 1] = head.y + Math.sin(a2) * 0.09;
        ptsData[idx * 3 + 2] = 0.065 - j * 0.012;
      }
      // 12th slot ambient anchor
      ptsData[11 * 3] = (0.5 - 0.32 * Math.cos(wander * 1.4)) * aspect;
      ptsData[11 * 3 + 1] = 0.5 + 0.22 * Math.cos(wander * 1.9);
      ptsData[11 * 3 + 2] = 0.11;

      gl.useProgram(prog);
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.enableVertexAttribArray(aPos);
      gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);
      gl.uniform2f(uRes, width, height);
      gl.uniform1f(uTime, t);
      gl.uniform3fv(uPts, ptsData);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      raf = requestAnimationFrame(draw);
    };

    raf = requestAnimationFrame(draw);

    const onVisibility = () => {
      if (document.hidden) {
        cancelAnimationFrame(raf);
        raf = 0;
      } else if (visible && !raf) {
        raf = requestAnimationFrame(draw);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      window.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('webglcontextlost', onLost);
      document.removeEventListener('visibilitychange', onVisibility);
      gl.deleteBuffer(buf);
      gl.deleteProgram(prog);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
    };
  }, []);

  if (failed) return <MetaballPoster />;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="absolute inset-0 w-full h-full pointer-events-none"
    />
  );
}

/**
 * Half-res WebGL metaball atmospheric backdrop gated by GPU tier, reduced-motion,
 * and `WebGLGate` (max 2 live WebGL contexts within 1 viewport).
 */
export function AtmosphericMetaballCanvas() {
  const reduced = usePrefersReducedMotion();
  const tier = useMemo(() => detectGpuTier(), []);

  if (reduced || tier === 'low') {
    return <MetaballPoster />;
  }

  return (
    <WebGLGate className="absolute inset-0 pointer-events-none" fallback={<MetaballPoster />}>
      <MetaballShaderSurface />
    </WebGLGate>
  );
}
