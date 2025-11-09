import './App.css';
import { useEffect, useMemo, useState } from 'react';
import { ImageUploader } from './components/ImageUploader';
import { EditorCanvas } from './components/EditorCanvas';
import { ControlPanel } from './components/ControlPanel';
import { PreviewPane } from './components/PreviewPane';
import { useEditorStore } from './store/editorStore';
import { generateEditedImage } from './utils/imageProcessing';

function App() {
  const imageSrc = useEditorStore(state => state.imageSrc);
  const croppedArea = useEditorStore(state => state.croppedAreaPixels);
  const resizedWidth = useEditorStore(state => state.resizedWidth);
  const resizedHeight = useEditorStore(state => state.resizedHeight);
  const quality = useEditorStore(state => state.quality);
  const reset = useEditorStore(state => state.reset);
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

  const [previewUrl, setPreviewUrl] = useState<string>();
  const [isProcessing, setIsProcessing] = useState(false);
  const [lastError, setLastError] = useState<string>();

  const resolvedSize = useMemo(() => {
    if (!croppedArea) {
      return {
        width: undefined as number | undefined,
        height: undefined as number | undefined,
      };
    }

    const aspect = croppedArea.width / croppedArea.height || 1;
    let width = resizedWidth;
    let height = resizedHeight;

    if (!width && !height) {
      width = Math.round(croppedArea.width);
      height = Math.round(croppedArea.height);
    } else if (width && !height) {
      height = Math.round(width / aspect);
    } else if (!width && height) {
      width = Math.round(height * aspect);
    }

    return { width, height };
  }, [croppedArea, resizedHeight, resizedWidth]);

  useEffect(() => {
    if (!imageSrc || !croppedArea) {
      setPreviewUrl(undefined);
      setIsProcessing(false);
      setLastError(undefined);
      return;
    }

    let cancelled = false;
    const updateTimer = window.setTimeout(() => {
      setIsProcessing(true);
      setLastError(undefined);
      generateEditedImage({
        imageSrc,
        croppedArea,
        outputWidth: resolvedSize.width,
        outputHeight: resolvedSize.height,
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
      })
        .then(dataUrl => {
          if (!cancelled) {
            setPreviewUrl(dataUrl);
          }
        })
        .catch(() => {
          if (!cancelled) {
            setPreviewUrl(undefined);
            setLastError('Unable to build preview with the current settings.');
          }
        })
        .finally(() => {
          if (!cancelled) {
            setIsProcessing(false);
          }
        });
    }, 180);

    return () => {
      cancelled = true;
      window.clearTimeout(updateTimer);
    };
  }, [
    croppedArea,
    imageSrc,
    quality,
    resolvedSize.height,
    resolvedSize.width,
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
  ]);

  useEffect(() => {
    if (!imageSrc) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) {
        return;
      }

      const activeElement = document.activeElement as HTMLElement | null;
      if (
        activeElement &&
        (activeElement.tagName === 'INPUT' ||
          activeElement.tagName === 'SELECT' ||
          activeElement.tagName === 'TEXTAREA' ||
          activeElement.isContentEditable)
      ) {
        return;
      }

      const state = useEditorStore.getState();
      let handled = true;
      const key = event.key.toLowerCase();

      switch (key) {
        case '[':
          state.setRotation(state.rotation - 90);
          break;
        case ']':
          state.setRotation(state.rotation + 90);
          break;
        case 'f':
          if (event.shiftKey) {
            state.setFlipVertical(!state.flipVertical);
          } else {
            state.setFlipHorizontal(!state.flipHorizontal);
          }
          break;
        case 's':
          state.setStraighten(0);
          break;
        case 'p':
          state.setPerspectiveX(0);
          state.setPerspectiveY(0);
          break;
        case '0':
          state.resetOrientation();
          break;
        default:
          handled = false;
      }

      if (handled) {
        event.preventDefault();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [imageSrc]);

  const handleDownload = () => {
    if (!previewUrl) {
      return;
    }

    const anchor = document.createElement('a');
    anchor.href = previewUrl;
    anchor.download = buildFileName();
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
  };

  const handleReplaceImage = () => {
    reset();
    setPreviewUrl(undefined);
    setLastError(undefined);
  };

  return (
    <div className="app-shell">
      <header className="app-header">
        <div>
          <h1>Image Studio</h1>
          <p>Edit, crop, and optimize images directly in your browser.</p>
        </div>
        {imageSrc ? (
          <button type="button" className="button" onClick={handleReplaceImage}>
            Upload another image
          </button>
        ) : null}
      </header>

      {!imageSrc ? (
        <main className="app-main">
          <ImageUploader />
        </main>
      ) : (
        <main className="app-main app-main-with-image">
          <div className="editor-stage">
            <EditorCanvas />
            {originalSize ? (
              <p className="stage-meta">
                Original: {originalSize.width} x {originalSize.height}px
              </p>
            ) : null}
          </div>
          <div className="sidebar">
            <div className="sidebar-scroll">
              <ControlPanel
                onDownload={handleDownload}
                isProcessing={isProcessing}
                hasPreview={Boolean(previewUrl)}
              />
              <PreviewPane
                previewUrl={previewUrl}
                isProcessing={isProcessing}
                width={resolvedSize.width}
                height={resolvedSize.height}
                quality={quality}
              />
            </div>
            {lastError ? <p className="error-message">{lastError}</p> : null}
          </div>
        </main>
      )}
    </div>
  );
}

export default App;

function buildFileName() {
  const now = new Date();
  const pad = (value: number) => value.toString().padStart(2, '0');
  return `image-studio-${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(
    now.getDate(),
  )}-${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}.jpg`;
}
