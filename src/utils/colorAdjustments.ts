export interface ToneCurve {
  shadows: number;
  midtones: number;
  highlights: number;
}

export type ToneCurveKey = keyof ToneCurve;

export type LutPresetId = 'none' | 'warm' | 'cool' | 'film' | 'mono';

export interface LutPreset {
  id: LutPresetId;
  label: string;
  matrix: [number, number, number][];
  offset: [number, number, number];
  description?: string;
}

const BRIGHTNESS_MIN = -100;
const BRIGHTNESS_MAX = 100;
const CONTRAST_MIN = -100;
const CONTRAST_MAX = 100;
const TONE_CURVE_DELTA_MIN = -0.24;
const TONE_CURVE_DELTA_MAX = 0.24;

export const BRIGHTNESS_RANGE = { min: BRIGHTNESS_MIN, max: BRIGHTNESS_MAX };
export const CONTRAST_RANGE = { min: CONTRAST_MIN, max: CONTRAST_MAX };
export const TONE_CURVE_DELTA_RANGE = {
  min: TONE_CURVE_DELTA_MIN,
  max: TONE_CURVE_DELTA_MAX,
};

export const DEFAULT_TONE_CURVE: ToneCurve = {
  shadows: 0,
  midtones: 0,
  highlights: 0,
};

export const DEFAULT_LUT: LutPresetId = 'none';

export const LUT_PRESETS: LutPreset[] = [
  {
    id: 'none',
    label: 'None',
    matrix: [
      [1, 0, 0],
      [0, 1, 0],
      [0, 0, 1],
    ],
    offset: [0, 0, 0],
  },
  {
    id: 'warm',
    label: 'Warm Glow',
    matrix: [
      [1.08, 0.04, 0],
      [0.02, 1, 0],
      [0, 0.02, 0.92],
    ],
    offset: [8, 0, -6],
    description: 'Adds amber highlights and softer blues.',
  },
  {
    id: 'cool',
    label: 'Cool Breeze',
    matrix: [
      [0.95, 0.02, 0],
      [0.02, 1, 0.02],
      [0, 0.04, 1.08],
    ],
    offset: [-6, 0, 10],
    description: 'Leans into teal shadows with crisp highlights.',
  },
  {
    id: 'film',
    label: 'Cinematic',
    matrix: [
      [1.04, -0.02, 0.02],
      [0.02, 1.02, -0.02],
      [0.01, -0.02, 0.98],
    ],
    offset: [4, 2, -4],
    description: 'Subtle teal & orange split-toning with lifted blacks.',
  },
  {
    id: 'mono',
    label: 'Monochrome',
    matrix: [
      [0.33, 0.33, 0.33],
      [0.33, 0.33, 0.33],
      [0.33, 0.33, 0.33],
    ],
    offset: [0, 0, 0],
    description: 'Classic black and white conversion.',
  },
];

export function clampBrightness(value: number) {
  return clamp(value, BRIGHTNESS_MIN, BRIGHTNESS_MAX);
}

export function clampContrast(value: number) {
  return clamp(value, CONTRAST_MIN, CONTRAST_MAX);
}

export function clampToneCurveDelta(value: number) {
  if (!Number.isFinite(value)) {
    return 0;
  }
  if (value < TONE_CURVE_DELTA_MIN) {
    return TONE_CURVE_DELTA_MIN;
  }
  if (value > TONE_CURVE_DELTA_MAX) {
    return TONE_CURVE_DELTA_MAX;
  }
  return value;
}

export function resolveToneCurvePoints(curve: ToneCurve) {
  const deltas: ToneCurve = {
    shadows: clampToneCurveDelta(curve.shadows),
    midtones: clampToneCurveDelta(curve.midtones),
    highlights: clampToneCurveDelta(curve.highlights),
  };

  const points: Array<{ x: number; y: number }> = [{ x: 0, y: 0 }];
  let previousY = 0;

  const appendPoint = (x: number, base: number, delta: number, max: number) => {
    const raw = clamp01(base + delta);
    const next = clamp01(Math.max(raw, previousY));
    const clamped = Math.min(next, max);
    previousY = clamped;
    points.push({ x, y: clamped });
  };

  appendPoint(0.25, 0.25, deltas.shadows, 0.7);
  appendPoint(0.5, 0.5, deltas.midtones, 0.92);
  appendPoint(0.75, 0.75, deltas.highlights, 1);
  points.push({ x: 1, y: 1 });

  return points;
}

export function evaluateToneCurve(curve: ToneCurve, position: number) {
  const x = clamp01(position);
  const points = resolveToneCurvePoints(curve);

  for (let index = 0; index < points.length - 1; index += 1) {
    const start = points[index];
    const end = points[index + 1];
    if (x <= end.x) {
      const span = end.x - start.x;
      if (span <= 0) {
        return end.y;
      }
      const t = (x - start.x) / span;
      return lerp(start.y, end.y, t);
    }
  }

  return points[points.length - 1]?.y ?? 1;
}

export function buildToneCurveLut(curve: ToneCurve) {
  const lut = new Uint8ClampedArray(256);
  for (let value = 0; value <= 255; value += 1) {
    const position = value / 255;
    const mapped = evaluateToneCurve(curve, position);
    lut[value] = clamp255(Math.round(mapped * 255));
  }
  return lut;
}

export function buildToneCurvePath(curve: ToneCurve, samples = 48) {
  if (samples < 2) {
    return '';
  }

  const commands: string[] = [];
  for (let index = 0; index <= samples; index += 1) {
    const x = index / samples;
    const y = evaluateToneCurve(curve, x);
    const svgX = (x * 100).toFixed(2);
    const svgY = (100 - y * 100).toFixed(2);
    commands.push(`${svgX},${svgY}`);
  }

  if (commands.length === 0) {
    return '';
  }

  return `M ${commands[0]} L ${commands.slice(1).join(' ')}`;
}

export function buildCssFilter(brightness: number, contrast: number) {
  const normalizedBrightness = clampBrightness(brightness) / 100;
  const normalizedContrast = clampContrast(contrast) / 100;

  const brightnessFactor = clampMultiplier(1 + normalizedBrightness);
  const contrastFactor = clampMultiplier(1 + normalizedContrast);

  const isNeutral =
    Math.abs(brightnessFactor - 1) < 0.01 &&
    Math.abs(contrastFactor - 1) < 0.01;

  if (isNeutral) {
    return 'none';
  }

  return `brightness(${brightnessFactor.toFixed(2)}) contrast(${contrastFactor.toFixed(2)})`;
}

export function getLutDefinition(id: LutPresetId) {
  return LUT_PRESETS.find(preset => preset.id === id) ?? LUT_PRESETS[0];
}

export function hasToneCurveAdjustment(curve: ToneCurve, threshold = 0.002) {
  return (
    Math.abs(curve.shadows) > threshold ||
    Math.abs(curve.midtones) > threshold ||
    Math.abs(curve.highlights) > threshold
  );
}

export interface ColorAdjustmentOptions {
  brightness: number;
  contrast: number;
  toneCurve: ToneCurve;
  lut: LutPresetId;
}

export function isColorAdjustmentNeutral(options: ColorAdjustmentOptions) {
  const brightness = clampBrightness(options.brightness);
  const contrast = clampContrast(options.contrast);
  const hasCurve = hasToneCurveAdjustment(options.toneCurve);
  const hasLut = options.lut !== 'none';

  return (
    Math.abs(brightness) < 0.5 &&
    Math.abs(contrast) < 0.5 &&
    !hasCurve &&
    !hasLut
  );
}

export function applyColorPipelineToContext(
  context: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  width: number,
  height: number,
  options: ColorAdjustmentOptions,
) {
  if (isColorAdjustmentNeutral(options)) {
    return;
  }

  const brightness = clampBrightness(options.brightness);
  const contrast = clampContrast(options.contrast);
  const hasBrightness = Math.abs(brightness) > 0.5;
  const hasContrast = Math.abs(contrast) > 0.5;
  const hasCurve = hasToneCurveAdjustment(options.toneCurve);
  const hasLut = options.lut !== 'none';

  const imageData = context.getImageData(0, 0, width, height);
  const data = imageData.data;

  const brightnessOffset = hasBrightness ? (brightness / 100) * 255 : 0;
  const contrastFactor = hasContrast ? computeContrastFactor(contrast) : 1;
  const toneCurveLut = hasCurve
    ? buildToneCurveLut(options.toneCurve)
    : undefined;
  const lutDefinition = hasLut ? getLutDefinition(options.lut) : undefined;

  const matrix = lutDefinition?.matrix;
  const offset = lutDefinition?.offset;

  for (let index = 0; index < data.length; index += 4) {
    let r = data[index];
    let g = data[index + 1];
    let b = data[index + 2];

    if (hasBrightness || hasContrast) {
      r = adjustContrastAndBrightness(r, contrastFactor, brightnessOffset);
      g = adjustContrastAndBrightness(g, contrastFactor, brightnessOffset);
      b = adjustContrastAndBrightness(b, contrastFactor, brightnessOffset);
    }

    if (toneCurveLut) {
      r = toneCurveLut[clampIndex(r)];
      g = toneCurveLut[clampIndex(g)];
      b = toneCurveLut[clampIndex(b)];
    } else {
      r = clampChannel(r);
      g = clampChannel(g);
      b = clampChannel(b);
    }

    if (matrix && offset) {
      const newR =
        matrix[0][0] * r + matrix[0][1] * g + matrix[0][2] * b + offset[0];
      const newG =
        matrix[1][0] * r + matrix[1][1] * g + matrix[1][2] * b + offset[1];
      const newB =
        matrix[2][0] * r + matrix[2][1] * g + matrix[2][2] * b + offset[2];
      r = clampChannel(newR);
      g = clampChannel(newG);
      b = clampChannel(newB);
    }

    data[index] = r;
    data[index + 1] = g;
    data[index + 2] = b;
  }

  context.putImageData(imageData, 0, 0);
}

function clamp(value: number, min: number, max: number) {
  if (!Number.isFinite(value)) {
    return min;
  }
  if (value < min) {
    return min;
  }
  if (value > max) {
    return max;
  }
  return value;
}

function clamp01(value: number) {
  if (!Number.isFinite(value)) {
    return 0;
  }
  if (value < 0) {
    return 0;
  }
  if (value > 1) {
    return 1;
  }
  return value;
}

function clamp255(value: number) {
  if (!Number.isFinite(value)) {
    return 0;
  }
  if (value < 0) {
    return 0;
  }
  if (value > 255) {
    return 255;
  }
  return value;
}

function clampMultiplier(value: number) {
  if (!Number.isFinite(value) || value <= 0) {
    return 1;
  }
  return Math.min(Math.max(value, 0.05), 4);
}

function lerp(start: number, end: number, t: number) {
  return start + (end - start) * t;
}

function computeContrastFactor(contrastPercent: number) {
  const normalized = clampContrast(contrastPercent);
  const value = Math.min(Math.max(normalized * 2.55, -255), 255);
  return (259 * (value + 255)) / (255 * (259 - value));
}

function adjustContrastAndBrightness(
  value: number,
  contrastFactor: number,
  brightnessOffset: number,
) {
  return contrastFactor * (value - 128) + 128 + brightnessOffset;
}

function clampChannel(value: number) {
  if (!Number.isFinite(value)) {
    return 0;
  }
  if (value < 0) {
    return 0;
  }
  if (value > 255) {
    return 255;
  }
  return Math.round(value);
}

function clampIndex(value: number) {
  if (!Number.isFinite(value)) {
    return 0;
  }
  const rounded = Math.round(value);
  if (rounded < 0) {
    return 0;
  }
  if (rounded > 255) {
    return 255;
  }
  return rounded;
}
