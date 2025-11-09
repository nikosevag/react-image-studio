import { create } from 'zustand';
import type { Area } from 'react-easy-crop';
import {
  clampBrightness,
  clampContrast,
  clampToneCurveDelta,
  DEFAULT_LUT,
  DEFAULT_TONE_CURVE,
  type LutPresetId,
  type ToneCurve,
  type ToneCurveKey,
} from '../utils/colorAdjustments';

interface Dimensions {
  width: number;
  height: number;
}

type AspectMode = 'free' | 'original' | number;

interface EditorState {
  imageSrc?: string;
  crop: { x: number; y: number };
  zoom: number;
  aspectMode: AspectMode;
  resizedWidth?: number;
  resizedHeight?: number;
  quality: number;
  croppedAreaPixels?: Area;
  originalSize?: Dimensions;
  rotation: number;
  straighten: number;
  flipHorizontal: boolean;
  flipVertical: boolean;
  perspectiveX: number;
  perspectiveY: number;
  brightness: number;
  contrast: number;
  toneCurve: ToneCurve;
  lut: LutPresetId;
  colorPreviewProcessing: boolean;
  lastColorPreviewMs?: number;
  setImageSrc: (src?: string) => void;
  setCrop: (crop: { x: number; y: number }) => void;
  setZoom: (zoom: number) => void;
  setAspectMode: (aspect: AspectMode) => void;
  setResizedWidth: (width?: number) => void;
  setResizedHeight: (height?: number) => void;
  setQuality: (quality: number) => void;
  setCroppedAreaPixels: (area?: Area) => void;
  setOriginalSize: (size: Dimensions) => void;
  setRotation: (rotation: number) => void;
  setStraighten: (straighten: number) => void;
  setFlipHorizontal: (flip: boolean) => void;
  setFlipVertical: (flip: boolean) => void;
  setPerspectiveX: (degrees: number) => void;
  setPerspectiveY: (degrees: number) => void;
  setBrightness: (value: number) => void;
  setContrast: (value: number) => void;
  updateToneCurve: (key: ToneCurveKey, value: number) => void;
  setLut: (lut: LutPresetId) => void;
  setColorPreviewProcessing: (processing: boolean) => void;
  setLastColorPreviewMs: (ms?: number) => void;
  resetOrientation: () => void;
  resetColorAdjustments: () => void;
  reset: () => void;
}

const baseState = {
  imageSrc: undefined,
  crop: { x: 0, y: 0 },
  zoom: 1,
  aspectMode: 'free' as AspectMode,
  resizedWidth: undefined,
  resizedHeight: undefined,
  quality: 0.9,
  croppedAreaPixels: undefined,
  originalSize: undefined,
  rotation: 0,
  straighten: 0,
  flipHorizontal: false,
  flipVertical: false,
  perspectiveX: 0,
  perspectiveY: 0,
  brightness: 0,
  contrast: 0,
  toneCurve: DEFAULT_TONE_CURVE,
  lut: DEFAULT_LUT,
  colorPreviewProcessing: false,
  lastColorPreviewMs: undefined,
};

export const useEditorStore = create<EditorState>(set => ({
  ...baseState,
  setImageSrc: src =>
    set(() => ({
      ...baseState,
      toneCurve: { ...DEFAULT_TONE_CURVE },
      imageSrc: src,
    })),
  setCrop: crop => set({ crop }),
  setZoom: zoom => set({ zoom }),
  setAspectMode: aspectMode => set({ aspectMode }),
  setResizedWidth: width =>
    set(() => ({
      resizedWidth: width,
    })),
  setResizedHeight: height =>
    set(() => ({
      resizedHeight: height,
    })),
  setQuality: quality =>
    set(() => ({
      quality: Math.min(Math.max(quality, 0.05), 1),
    })),
  setCroppedAreaPixels: area => set({ croppedAreaPixels: area }),
  setOriginalSize: size =>
    set(() => ({
      originalSize: size,
      resizedWidth: size.width,
      resizedHeight: size.height,
    })),
  setRotation: rotation =>
    set(() => ({
      rotation: normalizeDegrees(rotation),
    })),
  setStraighten: straighten =>
    set(() => ({
      straighten: clamp(straighten, -15, 15),
    })),
  setFlipHorizontal: flipHorizontal => set({ flipHorizontal }),
  setFlipVertical: flipVertical => set({ flipVertical }),
  setPerspectiveX: degrees =>
    set(() => ({
      perspectiveX: clamp(degrees, -20, 20),
    })),
  setPerspectiveY: degrees =>
    set(() => ({
      perspectiveY: clamp(degrees, -20, 20),
    })),
  setBrightness: value =>
    set(() => ({
      brightness: clampBrightness(value),
    })),
  setContrast: value =>
    set(() => ({
      contrast: clampContrast(value),
    })),
  updateToneCurve: (key, value) =>
    set(state => ({
      toneCurve: {
        ...state.toneCurve,
        [key]: clampToneCurveDelta(value),
      },
    })),
  setLut: lut =>
    set(() => ({
      lut,
    })),
  setColorPreviewProcessing: processing =>
    set(() => ({
      colorPreviewProcessing: processing,
    })),
  setLastColorPreviewMs: ms =>
    set(() => ({
      lastColorPreviewMs: ms,
    })),
  resetOrientation: () =>
    set(() => ({
      rotation: baseState.rotation,
      straighten: baseState.straighten,
      flipHorizontal: baseState.flipHorizontal,
      flipVertical: baseState.flipVertical,
      perspectiveX: baseState.perspectiveX,
      perspectiveY: baseState.perspectiveY,
    })),
  resetColorAdjustments: () =>
    set(() => ({
      brightness: baseState.brightness,
      contrast: baseState.contrast,
      toneCurve: { ...DEFAULT_TONE_CURVE },
      lut: baseState.lut,
      colorPreviewProcessing: baseState.colorPreviewProcessing,
      lastColorPreviewMs: baseState.lastColorPreviewMs,
    })),
  reset: () =>
    set(() => ({
      ...baseState,
      toneCurve: { ...DEFAULT_TONE_CURVE },
    })),
}));

export const selectImageSrc = (state: EditorState) => state.imageSrc;

function normalizeDegrees(value: number) {
  if (!Number.isFinite(value)) {
    return 0;
  }
  const normalized = value % 360;
  return normalized < 0 ? normalized + 360 : normalized;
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
