import { useMemo } from 'react';
import {
  buildToneCurvePath,
  resolveToneCurvePoints,
  type ToneCurve,
} from '../utils/colorAdjustments';

interface ToneCurvePreviewProps {
  curve: ToneCurve;
}

export function ToneCurvePreview({ curve }: ToneCurvePreviewProps) {
  const pathDefinition = useMemo(() => buildToneCurvePath(curve), [curve]);
  const controlPoints = useMemo(
    () => resolveToneCurvePoints(curve).slice(1, -1),
    [curve],
  );

  return (
    <svg
      viewBox="0 0 100 100"
      className="tone-curve-preview"
      role="presentation"
      aria-hidden="true"
    >
      <rect
        x="0"
        y="0"
        width="100"
        height="100"
        className="tone-curve-background"
      />
      <path d="M 0,100 L 100,0" className="tone-curve-baseline" />
      {pathDefinition ? (
        <path d={pathDefinition} className="tone-curve-path" />
      ) : null}
      {controlPoints.map((point, index) => (
        <circle
          key={`${point.x}-${index}`}
          cx={(point.x * 100).toFixed(2)}
          cy={(100 - point.y * 100).toFixed(2)}
          r="2.4"
          className="tone-curve-handle"
        />
      ))}
    </svg>
  );
}
