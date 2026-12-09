import { useEffect, useRef, useState } from 'react';
import { useMap } from 'react-leaflet';
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion';

export interface PlumeNode {
  latitude: number;
  longitude: number;
  intensity: number; // 0.3..1.0
}

interface MapPlumeOverlayProps {
  nodes: PlumeNode[];
  enabled: boolean;
}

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
uniform vec3 uPts[24];
uniform int uCount;

float field(vec2 q) {
  float f = 0.0;
  for (int i = 0; i < 24; i++) {
    if (i >= uCount) break;
    vec3 b = uPts[i];
    vec2 d = q - b.xy;
    float r = max(b.z, 0.01);
    float k = clamp(1.0 - dot(d, d) / (4.0 * r * r), 0.0, 1.0);
    f += 2.2 * k * k * k;
  }
  return f;
}

void main() {
  vec2 q = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
  float f = field(q);
  float plume = smoothstep(0.45, 1.65, f);
  float core = smoothstep(1.35, 2.5, f);

  vec3 navy = vec3(0.106, 0.118, 0.290);    // #1B1E4A Midnight Navy
  vec3 crimson = vec3(0.824, 0.075, 0.098); // #D21319 Crimson Red
  float wave = 0.5 + 0.5 * sin(uTime * 0.7 + q.x * 0.008 - q.y * 0.006);
  vec3 col = mix(navy, crimson, core * 0.8 + wave * 0.14);
  float alpha = plume * 0.26;

  gl_FragColor = vec4(col * alpha, alpha);
}
`;

/**
 * Translucent raw-WebGL atmospheric dispersion plume layer synced to Leaflet
 * container pixel coordinates on pan/zoom.
 */
export function MapPlumeOverlay({ nodes, enabled }: MapPlumeOverlayProps) {
  const map = useMap();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const reduced = usePrefersReducedMotion();
  const [glFailed, setGlFailed] = useState(false);
  const nodesRef = useRef(nodes);
  nodesRef.current = nodes;

  useEffect(() => {
    if (!enabled || glFailed) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    const gl = canvas.getContext('webgl', {
      alpha: true,
      premultipliedAlpha: true,
      antialias: false,
      depth: false,
      powerPreference: 'low-power',
    });
    if (!gl) {
      setGlFailed(true);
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
      setGlFailed(true);
      return;
    }
    const prog = gl.createProgram();
    if (!prog) {
      setGlFailed(true);
      return;
    }
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      setGlFailed(true);
      return;
    }

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);

    const aPos = gl.getAttribLocation(prog, 'aPos');
    const uRes = gl.getUniformLocation(prog, 'uRes');
    const uTime = gl.getUniformLocation(prog, 'uTime');
    const uPts = gl.getUniformLocation(prog, 'uPts');
    const uCount = gl.getUniformLocation(prog, 'uCount');

    const dpr = 0.5;
    let width = 1;
    let height = 1;
    const syncSize = () => {
      const size = map.getSize();
      width = Math.max(1, Math.round(size.x * dpr));
      height = Math.max(1, Math.round(size.y * dpr));
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      gl.viewport(0, 0, width, height);
    };
    syncSize();

    const pts = new Float32Array(24 * 3);
    const start = performance.now();
    let raf = 0;

    const renderFrame = (now: number) => {
      raf = 0;
      const t = reduced ? 0 : (now - start) / 1000;
      const zoomScale = Math.max(0.65, Math.min(2.2, map.getZoom() / 5));
      const list = nodesRef.current.slice(0, 24);
      pts.fill(0);

      for (let i = 0; i < list.length; i++) {
        const pt = map.latLngToContainerPoint([list[i].latitude, list[i].longitude]);
        const driftX = reduced ? 0 : Math.sin(t * 0.6 + i * 1.3) * 6;
        const driftY = reduced ? 0 : Math.cos(t * 0.5 + i * 0.9) * 4;
        pts[i * 3] = (pt.x + driftX) * dpr;
        pts[i * 3 + 1] = (pt.y + driftY) * dpr;
        pts[i * 3 + 2] = (18 + list[i].intensity * 26) * zoomScale * dpr;
      }

      gl.useProgram(prog);
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.enableVertexAttribArray(aPos);
      gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(uRes, width, height);
      gl.uniform1f(uTime, t);
      gl.uniform3fv(uPts, pts);
      gl.uniform1i(uCount, list.length);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      if (!reduced) {
        raf = requestAnimationFrame(renderFrame);
      }
    };

    const kick = () => {
      if (!raf) raf = requestAnimationFrame(renderFrame);
    };

    const onResize = () => {
      syncSize();
      kick();
    };
    map.on('move zoom', kick);
    map.on('resize', onResize);
    kick();

    const onLost = (e: Event) => {
      e.preventDefault();
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
    };
    canvas.addEventListener('webglcontextlost', onLost);

    return () => {
      if (raf) cancelAnimationFrame(raf);
      map.off('move zoom', kick);
      map.off('resize', onResize);
      canvas.removeEventListener('webglcontextlost', onLost);
      gl.deleteBuffer(buf);
      gl.deleteProgram(prog);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
    };
  }, [enabled, glFailed, map, reduced]);

  if (!enabled || glFailed) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 w-full h-full"
      style={{ zIndex: 'var(--z-map-canvas)' }}
    />
  );
}
