import type { Area } from 'react-easy-crop';
import {
  applyColorPipelineToContext,
  type ColorAdjustmentOptions,
  type LutPresetId,
  type ToneCurve,
} from './colorAdjustments';

export interface GenerateImageOptions {
  imageSrc: string;
  croppedArea: Area;
  outputWidth?: number;
  outputHeight?: number;
  quality: number;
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
}

export async function generateEditedImage({
  imageSrc,
  croppedArea,
  outputWidth,
  outputHeight,
  quality,
  rotation,
  straighten,
  flipHorizontal,
  flipVertical,
  perspectiveX,
  perspectiveY,
  brightness,
  contrast,
  toneCurve,
  lut,
}: GenerateImageOptions): Promise<string> {
  const image = await loadImage(imageSrc);

  const totalRotation = rotation + straighten;
  const rotationRadians = getRadianAngle(totalRotation);

  const rotatedSize = getRotatedSize(
    image.naturalWidth,
    image.naturalHeight,
    rotationRadians,
  );
  const transformCanvas = document.createElement('canvas');
  transformCanvas.width = clampSize(
    Math.ceil(rotatedSize.width),
    1,
    image.naturalWidth * 4,
  );
  transformCanvas.height = clampSize(
    Math.ceil(rotatedSize.height),
    1,
    image.naturalHeight * 4,
  );

  const transformContext = transformCanvas.getContext('2d');
  if (!transformContext) {
    throw new Error('Unable to get 2D context for image processing.');
  }

  transformContext.translate(
    transformCanvas.width / 2,
    transformCanvas.height / 2,
  );
  transformContext.rotate(rotationRadians);
  transformContext.scale(flipHorizontal ? -1 : 1, flipVertical ? -1 : 1);
  transformContext.drawImage(
    image,
    -image.naturalWidth / 2,
    -image.naturalHeight / 2,
    image.naturalWidth,
    image.naturalHeight,
  );

  const safeCrop = resolveCropArea(
    croppedArea,
    transformCanvas.width,
    transformCanvas.height,
  );

  const cropCanvas = document.createElement('canvas');
  cropCanvas.width = Math.max(1, Math.round(safeCrop.width));
  cropCanvas.height = Math.max(1, Math.round(safeCrop.height));

  const cropContext = cropCanvas.getContext('2d');
  if (!cropContext) {
    throw new Error('Unable to get 2D context for image processing.');
  }

  cropContext.imageSmoothingEnabled = true;
  cropContext.imageSmoothingQuality = 'high';
  cropContext.drawImage(
    transformCanvas,
    safeCrop.x,
    safeCrop.y,
    safeCrop.width,
    safeCrop.height,
    0,
    0,
    cropCanvas.width,
    cropCanvas.height,
  );

  const ratio = safeCrop.width / safeCrop.height || 1;

  const targetWidth =
    outputWidth ??
    (outputHeight
      ? Math.round(outputHeight * ratio)
      : Math.round(safeCrop.width));
  const targetHeight =
    outputHeight ??
    (outputWidth
      ? Math.round(outputWidth / ratio)
      : Math.round(safeCrop.height));

  const resultCanvas = document.createElement('canvas');
  resultCanvas.width = clampSize(targetWidth, 1, image.naturalWidth * 4);
  resultCanvas.height = clampSize(targetHeight, 1, image.naturalHeight * 4);

  const resultContext = resultCanvas.getContext('2d');
  if (!resultContext) {
    throw new Error('Unable to get 2D context for image processing.');
  }

  resultContext.imageSmoothingEnabled = true;
  resultContext.imageSmoothingQuality = 'high';

  const shearX = Math.tan(getRadianAngle(perspectiveX));
  const shearY = Math.tan(getRadianAngle(perspectiveY));

  if (shearX !== 0 || shearY !== 0) {
    resultContext.translate(resultCanvas.width / 2, resultCanvas.height / 2);
    resultContext.transform(1, shearY, shearX, 1, 0, 0);
    resultContext.translate(-resultCanvas.width / 2, -resultCanvas.height / 2);
  }

  resultContext.drawImage(
    cropCanvas,
    0,
    0,
    cropCanvas.width,
    cropCanvas.height,
    0,
    0,
    resultCanvas.width,
    resultCanvas.height,
  );

  if (shearX !== 0 || shearY !== 0) {
    resultContext.setTransform(1, 0, 0, 1, 0, 0);
  }

  applyColorPipelineToContext(
    resultContext,
    resultCanvas.width,
    resultCanvas.height,
    {
      brightness,
      contrast,
      toneCurve,
      lut,
    },
  );

  const qualityValue = Math.min(Math.max(quality, 0.05), 1);

  return resultCanvas.toDataURL('image/jpeg', qualityValue);
}

export async function generateColorAdjustedSource(
  imageSrc: string,
  adjustments: ColorAdjustmentOptions,
) {
  const image = await loadImage(imageSrc);

  const canvas = document.createElement('canvas');
  canvas.width = clampSize(image.naturalWidth, 1, image.naturalWidth * 4);
  canvas.height = clampSize(image.naturalHeight, 1, image.naturalHeight * 4);

  const context = canvas.getContext('2d');
  if (!context) {
    throw new Error('Unable to get 2D context for image processing.');
  }

  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = 'high';
  context.drawImage(image, 0, 0, canvas.width, canvas.height);

  applyColorPipelineToContext(
    context,
    canvas.width,
    canvas.height,
    adjustments,
  );

  return canvas.toDataURL('image/png');
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.crossOrigin = 'anonymous';
    image.addEventListener('load', () => resolve(image));
    image.addEventListener('error', () =>
      reject(new Error('Failed to load image.')),
    );
    image.src = src;
  });
}

function clampSize(value: number, min: number, max: number) {
  if (!Number.isFinite(value) || Number.isNaN(value)) {
    return min;
  }
  return Math.min(Math.max(Math.round(value), min), max);
}

function getRadianAngle(degree: number) {
  return (degree * Math.PI) / 180;
}

function getRotatedSize(width: number, height: number, rotation: number) {
  const sin = Math.abs(Math.sin(rotation));
  const cos = Math.abs(Math.cos(rotation));
  return {
    width: width * cos + height * sin,
    height: width * sin + height * cos,
  };
}

function resolveCropArea(area: Area, maxWidth: number, maxHeight: number) {
  const boundedWidth = Math.max(1, Math.floor(maxWidth));
  const boundedHeight = Math.max(1, Math.floor(maxHeight));
  const x = clampValue(Math.floor(area.x), 0, boundedWidth - 1);
  const y = clampValue(Math.floor(area.y), 0, boundedHeight - 1);
  const width = clampValue(Math.ceil(area.width), 1, boundedWidth - x);
  const height = clampValue(Math.ceil(area.height), 1, boundedHeight - y);
  return { x, y, width, height };
}

function clampValue(value: number, min: number, max: number) {
  if (!Number.isFinite(value)) {
    return min;
  }
  if (min > max) {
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
