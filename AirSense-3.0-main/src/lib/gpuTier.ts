export type GpuTier = 'low' | 'mid' | 'high';

interface NavigatorWithDeviceHints extends Navigator {
  deviceMemory?: number;
  connection?: {
    saveData?: boolean;
    effectiveType?: string;
  };
}

/**
 * Classifies the client device into a rendering tier ('low' | 'mid' | 'high')
 * using hardware concurrency, device memory, save-data preference, and motion
 * preference so heavy WebGL scenes degrade gracefully without jank.
 */
export function detectGpuTier(): GpuTier {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return 'mid';
  }

  const nav = navigator as NavigatorWithDeviceHints;

  // Respect reduced-motion or explicit data-saver preferences first.
  if (
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  ) {
    return 'low';
  }

  if (nav.connection?.saveData) {
    return 'low';
  }

  // Probe WebGL availability quickly.
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) return 'low';
  } catch {
    return 'low';
  }

  const cores = nav.hardwareConcurrency ?? 4;
  const memory = nav.deviceMemory ?? 4;
  const coarsePointer =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(pointer: coarse)').matches;

  if (cores <= 2 || memory <= 2) {
    return 'low';
  }

  if (coarsePointer || cores <= 4 || memory <= 4) {
    return 'mid';
  }

  return 'high';
}

export interface BeltQualityPreset {
  tier: GpuTier;
  useWebGL: boolean;
  rocks: number;
  dust: number;
  stars: number;
  renderScale: number;
  maxDpr: number;
}

export function getBeltQualityPreset(tier: GpuTier): BeltQualityPreset {
  switch (tier) {
    case 'low':
      return {
        tier,
        useWebGL: false,
        rocks: 0,
        dust: 0,
        stars: 0,
        renderScale: 0.75,
        maxDpr: 1,
      };
    case 'mid':
      return {
        tier,
        useWebGL: true,
        rocks: 2400,
        dust: 0.5,
        stars: 0.65,
        renderScale: 0.85,
        maxDpr: 1.5,
      };
    case 'high':
    default:
      return {
        tier,
        useWebGL: true,
        rocks: 5200,
        dust: 1,
        stars: 1,
        renderScale: 1,
        maxDpr: 2,
      };
  }
}
