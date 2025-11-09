import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Cropper, { type Area, type MediaSize } from 'react-easy-crop';
import { useEditorStore } from '../store/editorStore';
import {
  buildCssFilter,
  hasToneCurveAdjustment,
} from '../utils/colorAdjustments';
import { requestColorPreview } from '../utils/colorPreviewWorkerClient';

export function EditorCanvas() {
  const imageSrc = useEditorStore(state => state.imageSrc);
  const crop = useEditorStore(state => state.crop);
  const setCrop = useEditorStore(state => state.setCrop);
  const zoom = useEditorStore(state => state.zoom);
  const setZoom = useEditorStore(state => state.setZoom);
  const aspectMode = useEditorStore(state => state.aspectMode);
  const setCroppedAreaPixels = useEditorStore(
    state => state.setCroppedAreaPixels,
  );
  const setOriginalSize = useEditorStore(state => state.setOriginalSize);
  const originalSize = useEditorStore(state => state.originalSize);
  const rotation = useEditorStore(state => state.rotation);
  const straighten = useEditorStore(state => state.straighten);
  const flipHorizontal = useEditorStore(state => state.flipHorizontal);
  const flipVertical = useEditorStore(state => state.flipVertical);
  const perspectiveX = useEditorStore(state => state.perspectiveX);
  const perspectiveY = useEditorStore(state => state.perspectiveY);
  const brightness = useEditorStore(state => state.brightness);
  const contrast = useEditorStore(state => state.contrast);
  const toneCurve = useEditorStore(state => state.toneCurve);
  const lut = useEditorStore(state => state.lut);
  const colorPreviewProcessing = useEditorStore(
    state => state.colorPreviewProcessing,
  );
  const setColorPreviewProcessing = useEditorStore(
    state => state.setColorPreviewProcessing,
  );
  const setLastColorPreviewMs = useEditorStore(
    state => state.setLastColorPreviewMs,
  );
  const [colorAdjustedSrc, setColorAdjustedSrc] = useState<string>();

  const onCropComplete = useCallback(
    (_: Area, croppedArea: Area) => {
      setCroppedAreaPixels(croppedArea);
    },
    [setCroppedAreaPixels],
  );

  const onMediaLoaded = useCallback(
    (mediaSize: MediaSize) => {
      const { naturalWidth, naturalHeight } = mediaSize;
      setOriginalSize({
        width: Math.round(naturalWidth),
        height: Math.round(naturalHeight),
      });
    },
    [setOriginalSize],
  );

  const aspect = useMemo(() => {
    if (typeof aspectMode === 'number') {
      return aspectMode;
    }
    if (aspectMode === 'original' && originalSize) {
      return originalSize.width / originalSize.height;
    }
    return undefined;
  }, [aspectMode, originalSize]);

  const appliedRotation = useMemo(
    () => rotation + straighten,
    [rotation, straighten],
  );
  const appliedTransform = useMemo(() => {
    const transforms = [
      `translate(${crop.x}px, ${crop.y}px)`,
      `rotate(${appliedRotation}deg)`,
      `scale(${zoom})`,
    ];

    if (flipHorizontal || flipVertical) {
      transforms.push(
        `scale(${flipHorizontal ? -1 : 1}, ${flipVertical ? -1 : 1})`,
      );
    }

    if (perspectiveX !== 0) {
      transforms.push(`skewX(${perspectiveX}deg)`);
    }

    if (perspectiveY !== 0) {
      transforms.push(`skewY(${perspectiveY}deg)`);
    }

    return transforms.join(' ');
  }, [
    appliedRotation,
    crop.x,
    crop.y,
    flipHorizontal,
    flipVertical,
    perspectiveX,
    perspectiveY,
    zoom,
  ]);

  const cssFilter = useMemo(
    () => buildCssFilter(brightness, contrast),
    [brightness, contrast],
  );
  const containerStyle =
    colorAdjustedSrc || cssFilter === 'none'
      ? undefined
      : { filter: cssFilter };

  const revokeRef = useRef<(() => void) | undefined>(undefined);

  useEffect(() => {
    if (!imageSrc) {
      setColorAdjustedSrc(undefined);
      revokeRef.current?.();
      revokeRef.current = undefined;
      setColorPreviewProcessing(false);
      setLastColorPreviewMs(undefined);
      return;
    }

    const neutral =
      brightness === 0 &&
      contrast === 0 &&
      !hasToneCurveAdjustment(toneCurve) &&
      lut === 'none';

    if (neutral) {
      setColorAdjustedSrc(undefined);
      revokeRef.current?.();
      revokeRef.current = undefined;
      setColorPreviewProcessing(false);
      setLastColorPreviewMs(undefined);
      return;
    }

    const abortController = new AbortController();
    const timer = window.setTimeout(() => {
      setColorPreviewProcessing(true);
      requestColorPreview(
        imageSrc,
        {
          brightness,
          contrast,
          toneCurve,
          lut,
        },
        abortController.signal,
      )
        .then(result => {
          if (abortController.signal.aborted) {
            result.revoke();
            return;
          }

          revokeRef.current?.();
          revokeRef.current = result.revoke;
          setColorAdjustedSrc(result.url);
          setLastColorPreviewMs(Math.round(result.duration));
        })
        .catch(error => {
          if (error instanceof DOMException && error.name === 'AbortError') {
            return;
          }
          console.warn('Color preview failed', error);
        })
        .finally(() => {
          if (!abortController.signal.aborted) {
            setColorPreviewProcessing(false);
          }
        });
    }, 140);

    return () => {
      abortController.abort();
      window.clearTimeout(timer);
      setColorPreviewProcessing(false);
    };
  }, [
    imageSrc,
    brightness,
    contrast,
    toneCurve,
    lut,
    setColorPreviewProcessing,
    setLastColorPreviewMs,
  ]);

  const displaySrc = colorAdjustedSrc ?? imageSrc;

  if (!imageSrc) {
    revokeRef.current?.();
    revokeRef.current = undefined;
    return null;
  }

  return (
    <div className="editor-crop-container" style={containerStyle}>
      <Cropper
        image={displaySrc}
        crop={crop}
        zoom={zoom}
        aspect={aspect}
        rotation={appliedRotation}
        transform={appliedTransform}
        onCropChange={setCrop}
        onZoomChange={setZoom}
        onCropComplete={onCropComplete}
        onMediaLoaded={onMediaLoaded}
        restrictPosition={true}
        showGrid
      />
      {colorPreviewProcessing ? (
        <div className="editor-processing-indicator">
          Updating color preview…
        </div>
      ) : null}
    </div>
  );
}
