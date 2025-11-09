import { useMemo } from 'react';

interface PreviewPaneProps {
  previewUrl?: string;
  isProcessing: boolean;
  width?: number;
  height?: number;
  quality: number;
}

export function PreviewPane({
  previewUrl,
  isProcessing,
  width,
  height,
  quality,
}: PreviewPaneProps) {
  const estimatedSize = useMemo(() => {
    if (!previewUrl || !previewUrl.startsWith('data:image/')) {
      return undefined;
    }

    const base64 = previewUrl.substring(previewUrl.indexOf(',') + 1);
    const bytes = Math.ceil((base64.length * 3) / 4);
    return formatBytes(bytes);
  }, [previewUrl]);

  return (
    <section className="preview-pane">
      <h3 className="panel-title">Preview</h3>
      <div className={`preview-surface ${!previewUrl ? 'preview-empty' : ''}`}>
        {isProcessing ? (
          <p className="preview-placeholder">Processing preview...</p>
        ) : null}
        {!isProcessing && previewUrl ? (
          <img src={previewUrl} alt="Edited preview" />
        ) : null}
        {!isProcessing && !previewUrl ? (
          <p className="preview-placeholder">
            Adjust settings to generate a preview.
          </p>
        ) : null}
      </div>
      <dl className="preview-meta">
        <div>
          <dt>Output size</dt>
          <dd>
            {width ?? '--'} x {height ?? '--'} px
          </dd>
        </div>
        <div>
          <dt>Quality</dt>
          <dd>{Math.round(quality * 100)}%</dd>
        </div>
        <div>
          <dt>Estimated file</dt>
          <dd>{estimatedSize ?? '--'}</dd>
        </div>
      </dl>
    </section>
  );
}

function formatBytes(bytes: number) {
  if (bytes <= 0) {
    return '0 B';
  }

  const units = ['B', 'KB', 'MB', 'GB'];
  const index = Math.min(
    Math.floor(Math.log(bytes) / Math.log(1024)),
    units.length - 1,
  );
  const value = bytes / Math.pow(1024, index);
  return `${value >= 100 ? Math.round(value) : value.toFixed(1)} ${units[index]}`;
}
