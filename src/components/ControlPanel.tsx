import { type FormEvent, useState } from 'react';
import { useEditorStore } from '../store/editorStore';
import { ToneCurvePreview } from './ToneCurvePreview';
import {
  BRIGHTNESS_RANGE,
  CONTRAST_RANGE,
  LUT_PRESETS,
  TONE_CURVE_DELTA_RANGE,
  hasToneCurveAdjustment,
  type LutPresetId,
  type ToneCurveKey,
} from '../utils/colorAdjustments';

const aspectOptions: Array<{
  label: string;
  optionValue: string;
  ratio?: number;
}> = [
  { label: 'Free', optionValue: 'free' },
  { label: 'Original', optionValue: 'original' },
  { label: 'Square 1:1', optionValue: '1:1', ratio: 1 },
  { label: 'Classic 4:3', optionValue: '4:3', ratio: 4 / 3 },
  { label: 'Widescreen 16:9', optionValue: '16:9', ratio: 16 / 9 },
];

type ControlPanelTab = 'crop' | 'orientation' | 'color' | 'output';

interface ControlPanelProps {
  onDownload: () => void;
  isProcessing: boolean;
  hasPreview: boolean;
}

export function ControlPanel({
  onDownload,
  isProcessing,
  hasPreview,
}: ControlPanelProps) {
  const [activeTab, setActiveTab] = useState<ControlPanelTab>('crop');
  const zoom = useEditorStore(state => state.zoom);
  const setZoom = useEditorStore(state => state.setZoom);
  const aspectMode = useEditorStore(state => state.aspectMode);
  const setAspectMode = useEditorStore(state => state.setAspectMode);
  const resizedWidth = useEditorStore(state => state.resizedWidth);
  const resizedHeight = useEditorStore(state => state.resizedHeight);
  const setResizedWidth = useEditorStore(state => state.setResizedWidth);
  const setResizedHeight = useEditorStore(state => state.setResizedHeight);
  const quality = useEditorStore(state => state.quality);
  const setQuality = useEditorStore(state => state.setQuality);
  const reset = useEditorStore(state => state.reset);
  const imagePresent = useEditorStore(state => Boolean(state.imageSrc));
  const rotation = useEditorStore(state => state.rotation);
  const setRotation = useEditorStore(state => state.setRotation);
  const straighten = useEditorStore(state => state.straighten);
  const setStraighten = useEditorStore(state => state.setStraighten);
  const flipHorizontal = useEditorStore(state => state.flipHorizontal);
  const setFlipHorizontal = useEditorStore(state => state.setFlipHorizontal);
  const flipVertical = useEditorStore(state => state.flipVertical);
  const setFlipVertical = useEditorStore(state => state.setFlipVertical);
  const perspectiveX = useEditorStore(state => state.perspectiveX);
  const setPerspectiveX = useEditorStore(state => state.setPerspectiveX);
  const perspectiveY = useEditorStore(state => state.perspectiveY);
  const setPerspectiveY = useEditorStore(state => state.setPerspectiveY);
  const resetOrientation = useEditorStore(state => state.resetOrientation);
  const brightness = useEditorStore(state => state.brightness);
  const setBrightness = useEditorStore(state => state.setBrightness);
  const contrast = useEditorStore(state => state.contrast);
  const setContrast = useEditorStore(state => state.setContrast);
  const toneCurve = useEditorStore(state => state.toneCurve);
  const updateToneCurve = useEditorStore(state => state.updateToneCurve);
  const lut = useEditorStore(state => state.lut);
  const setLut = useEditorStore(state => state.setLut);
  const resetColorAdjustments = useEditorStore(
    state => state.resetColorAdjustments,
  );
  const colorPreviewProcessing = useEditorStore(
    state => state.colorPreviewProcessing,
  );
  const lastColorPreviewMs = useEditorStore(state => state.lastColorPreviewMs);

  const onResizeBlur = (
    event: FormEvent<HTMLInputElement>,
    setter: (value?: number) => void,
  ) => {
    const raw = event.currentTarget.value.trim();
    if (raw.length === 0) {
      setter(undefined);
      return;
    }

    const parsed = Number(raw);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      setter(undefined);
      event.currentTarget.value = '';
      return;
    }

    setter(Math.round(parsed));
  };

  const handleAspectChange = (value: string) => {
    const match = aspectOptions.find(option => option.optionValue === value);
    if (!match) {
      setAspectMode('free');
      return;
    }

    if (match.ratio === undefined) {
      setAspectMode(value === 'original' ? 'original' : 'free');
      return;
    }

    setAspectMode(match.ratio);
  };

  const toneCurveSliderMin = Math.round(TONE_CURVE_DELTA_RANGE.min * 100);
  const toneCurveSliderMax = Math.round(TONE_CURVE_DELTA_RANGE.max * 100);

  const formatPercent = (value: number) => {
    const rounded = Math.round(value);
    const display = rounded === 0 ? 0 : rounded;
    const prefix = display > 0 ? '+' : '';
    return `${prefix}${display}%`;
  };

  const formatToneCurveValue = (value: number) => {
    const rounded = Math.round(value * 100);
    const display = rounded === 0 ? 0 : rounded;
    const prefix = display > 0 ? '+' : '';
    return `${prefix}${display}%`;
  };

  const handleToneCurveChange = (key: ToneCurveKey, sliderValue: number) => {
    updateToneCurve(key, sliderValue / 100);
  };

  const selectedLut = LUT_PRESETS.find(preset => preset.id === lut);
  const hasToneCurve = hasToneCurveAdjustment(toneCurve);
  const isColorNeutral =
    brightness === 0 && contrast === 0 && !hasToneCurve && lut === 'none';

  if (!imagePresent) {
    return null;
  }

  const tabs: Array<{ id: ControlPanelTab; label: string }> = [
    { id: 'crop', label: 'Crop' },
    { id: 'orientation', label: 'Orientation' },
    { id: 'color', label: 'Color' },
    { id: 'output', label: 'Output' },
  ];

  return (
    <aside className="control-panel">
      <div className="control-tabs" role="tablist" aria-label="Editing tools">
        {tabs.map(tab => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            className={`control-tab ${activeTab === tab.id ? 'is-active' : ''}`}
            aria-selected={activeTab === tab.id}
            onClick={() => setActiveTab(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'crop' ? (
        <section role="tabpanel" className="control-section">
          <h3 className="panel-title">Framing</h3>
          <label className="control">
            <span>Zoom</span>
            <input
              type="range"
              min={1}
              max={3}
              step={0.01}
              value={zoom}
              onChange={event => setZoom(Number(event.target.value))}
            />
            <span className="control-value">{zoom.toFixed(2)}x</span>
          </label>

          <label className="control">
            <span>Aspect ratio</span>
            <select
              value={
                typeof aspectMode === 'number'
                  ? (aspectOptions.find(option => option.ratio === aspectMode)
                      ?.optionValue ?? 'free')
                  : aspectMode
              }
              onChange={event => handleAspectChange(event.target.value)}
            >
              {aspectOptions.map(option => (
                <option key={option.optionValue} value={option.optionValue}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>

          <p className="shortcut-note">
            Shortcuts: drag to reposition, scroll to zoom.
          </p>
        </section>
      ) : null}

      {activeTab === 'orientation' ? (
        <section role="tabpanel" className="control-section">
          <h3 className="panel-title">Orientation</h3>
          <div className="button-row">
            <button
              type="button"
              className="button"
              onClick={() => resetOrientation()}
            >
              Reset orientation
            </button>
            <button
              type="button"
              className="button"
              onClick={() => {
                setStraighten(0);
                setPerspectiveX(0);
                setPerspectiveY(0);
              }}
            >
              Level &amp; flatten
            </button>
          </div>

          <label className="control">
            <span>Rotate</span>
            <input
              type="range"
              min={0}
              max={360}
              step={1}
              value={rotation}
              onChange={event => setRotation(Number(event.target.value))}
            />
            <span className="control-value">
              {Math.round(rotation)}
              &deg;
            </span>
          </label>

          <label className="control">
            <span>Straighten</span>
            <input
              type="range"
              min={-15}
              max={15}
              step={0.1}
              value={straighten}
              onChange={event => setStraighten(Number(event.target.value))}
            />
            <span className="control-value">
              {straighten.toFixed(1)}
              &deg;
            </span>
          </label>

          <div className="toggle-row">
            <button
              type="button"
              className={`button toggle ${flipHorizontal ? 'is-active' : ''}`}
              aria-pressed={flipHorizontal}
              onClick={() => setFlipHorizontal(!flipHorizontal)}
            >
              Flip horizontal
            </button>
            <button
              type="button"
              className={`button toggle ${flipVertical ? 'is-active' : ''}`}
              aria-pressed={flipVertical}
              onClick={() => setFlipVertical(!flipVertical)}
            >
              Flip vertical
            </button>
          </div>

          <label className="control">
            <span>Perspective X</span>
            <input
              type="range"
              min={-20}
              max={20}
              step={0.5}
              value={perspectiveX}
              onChange={event => setPerspectiveX(Number(event.target.value))}
            />
            <span className="control-value">
              {perspectiveX.toFixed(1)}
              &deg;
            </span>
          </label>

          <label className="control">
            <span>Perspective Y</span>
            <input
              type="range"
              min={-20}
              max={20}
              step={0.5}
              value={perspectiveY}
              onChange={event => setPerspectiveY(Number(event.target.value))}
            />
            <span className="control-value">
              {perspectiveY.toFixed(1)}
              &deg;
            </span>
          </label>

          <p className="shortcut-note">
            Shortcuts: <kbd>[</kbd>/<kbd>]</kbd> rotate, <kbd>F</kbd> mirror,{' '}
            <kbd>Shift</kbd>+<kbd>F</kbd> flip vertical, <kbd>S</kbd> level,{' '}
            <kbd>P</kbd> reset perspective, <kbd>0</kbd> reset all.
          </p>
        </section>
      ) : null}

      {activeTab === 'color' ? (
        <section role="tabpanel" className="control-section">
          <h3 className="panel-title">Color &amp; tone</h3>

          {colorPreviewProcessing ? (
            <p className="control-status is-processing">Updating preview...</p>
          ) : lastColorPreviewMs !== undefined ? (
            <p className="control-status">
              Last update {lastColorPreviewMs} ms
            </p>
          ) : (
            <p className="control-status muted">
              Move sliders to see live updates.
            </p>
          )}

          <label className="control">
            <span>Brightness</span>
            <input
              type="range"
              min={BRIGHTNESS_RANGE.min}
              max={BRIGHTNESS_RANGE.max}
              step={1}
              value={brightness}
              onChange={event => setBrightness(Number(event.target.value))}
            />
            <span className="control-value">{formatPercent(brightness)}</span>
          </label>

          <label className="control">
            <span>Contrast</span>
            <input
              type="range"
              min={CONTRAST_RANGE.min}
              max={CONTRAST_RANGE.max}
              step={1}
              value={contrast}
              onChange={event => setContrast(Number(event.target.value))}
            />
            <span className="control-value">{formatPercent(contrast)}</span>
          </label>

          <div className="tone-curve-group">
            <ToneCurvePreview curve={toneCurve} />
            <div className="tone-curve-sliders">
              <label className="control tone-curve-control">
                <span>Shadows</span>
                <input
                  type="range"
                  min={toneCurveSliderMin}
                  max={toneCurveSliderMax}
                  step={1}
                  value={Math.round(toneCurve.shadows * 100)}
                  onChange={event =>
                    handleToneCurveChange('shadows', Number(event.target.value))
                  }
                />
                <span className="control-value">
                  {formatToneCurveValue(toneCurve.shadows)}
                </span>
              </label>
              <label className="control tone-curve-control">
                <span>Midtones</span>
                <input
                  type="range"
                  min={toneCurveSliderMin}
                  max={toneCurveSliderMax}
                  step={1}
                  value={Math.round(toneCurve.midtones * 100)}
                  onChange={event =>
                    handleToneCurveChange(
                      'midtones',
                      Number(event.target.value),
                    )
                  }
                />
                <span className="control-value">
                  {formatToneCurveValue(toneCurve.midtones)}
                </span>
              </label>
              <label className="control tone-curve-control">
                <span>Highlights</span>
                <input
                  type="range"
                  min={toneCurveSliderMin}
                  max={toneCurveSliderMax}
                  step={1}
                  value={Math.round(toneCurve.highlights * 100)}
                  onChange={event =>
                    handleToneCurveChange(
                      'highlights',
                      Number(event.target.value),
                    )
                  }
                />
                <span className="control-value">
                  {formatToneCurveValue(toneCurve.highlights)}
                </span>
              </label>
            </div>
          </div>

          <label className="control">
            <span>Filter LUT</span>
            <select
              value={lut}
              onChange={event => setLut(event.target.value as LutPresetId)}
            >
              {LUT_PRESETS.map(preset => (
                <option key={preset.id} value={preset.id}>
                  {preset.label}
                </option>
              ))}
            </select>
          </label>

          {selectedLut?.description ? (
            <p className="control-hint">{selectedLut.description}</p>
          ) : null}

          <div className="button-row">
            <button
              type="button"
              className="button"
              onClick={() => resetColorAdjustments()}
              disabled={isColorNeutral}
            >
              Reset color
            </button>
          </div>
        </section>
      ) : null}

      {activeTab === 'output' ? (
        <section role="tabpanel" className="control-section">
          <h3 className="panel-title">Output</h3>

          <div className="number-inputs">
            <label className="control">
              <span>Width (px)</span>
              <input
                type="number"
                min={1}
                step={1}
                value={resizedWidth ?? ''}
                onChange={event => {
                  const raw = event.target.value;
                  setResizedWidth(raw ? Number(raw) : undefined);
                }}
                onBlur={event => onResizeBlur(event, setResizedWidth)}
              />
            </label>
            <label className="control">
              <span>Height (px)</span>
              <input
                type="number"
                min={1}
                step={1}
                value={resizedHeight ?? ''}
                onChange={event => {
                  const raw = event.target.value;
                  setResizedHeight(raw ? Number(raw) : undefined);
                }}
                onBlur={event => onResizeBlur(event, setResizedHeight)}
              />
            </label>
          </div>

          <label className="control">
            <span>Quality</span>
            <input
              type="range"
              min={50}
              max={100}
              step={1}
              value={Math.round(quality * 100)}
              onChange={event => setQuality(Number(event.target.value) / 100)}
            />
            <span className="control-value">{Math.round(quality * 100)}%</span>
          </label>

          <div className="panel-actions">
            <button
              type="button"
              className="button button-primary"
              onClick={onDownload}
              disabled={!hasPreview || isProcessing}
            >
              {isProcessing ? 'Preparing...' : 'Download'}
            </button>
            <button type="button" className="button" onClick={() => reset()}>
              Start over
            </button>
          </div>
        </section>
      ) : null}
    </aside>
  );
}
