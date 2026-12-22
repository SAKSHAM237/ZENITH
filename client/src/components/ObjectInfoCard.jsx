import React from 'react';
import { Crosshair, X } from 'lucide-react';
import {
  formatDec,
  formatDirectionGuidance,
  formatRa,
  formatTimeShort,
  getCompassCardinal,
} from '../utils/astronomy.js';

export default function ObjectInfoCard({ object, sensorEnabled, onCenter, onClose }) {
  if (!object) return null;

  const guidance = formatDirectionGuidance(object.azimuth, object.altitude);
  const cardinal = getCompassCardinal(object.azimuth);

  return (
    <aside className="object-info-card glass-panel hud-interactive" aria-label="Selected Object Details">
      <div className="info-card-header">
        <div>
          <h2 className="info-card-title">{object.name}</h2>
          <span className="info-card-type">{object.type}</span>
        </div>
        <div style={{ display: 'flex', gap: 6 }}>
          {!sensorEnabled && (
            <button
              type="button"
              className="info-close-btn"
              title="Center camera on object"
              aria-label="Center camera on object"
              onClick={() => onCenter(object)}
            >
              <Crosshair size={14} />
            </button>
          )}
          <button
            type="button"
            className="info-close-btn"
            title="Close details"
            aria-label="Close details"
            onClick={onClose}
          >
            <X size={14} />
          </button>
        </div>
      </div>

      <div className="info-guidance">{guidance}</div>

      <div className="info-grid">
        <div>
          <div className="info-cell-label">Azimuth / Altitude</div>
          <div className="info-cell-value">
            {object.azimuth.toFixed(1)}° {cardinal} / {object.altitude.toFixed(1)}°
          </div>
        </div>
        <div>
          <div className="info-cell-label">Magnitude</div>
          <div className="info-cell-value">
            {typeof object.magnitude === 'number' ? object.magnitude.toFixed(2) : '—'}
          </div>
        </div>
        <div>
          <div className="info-cell-label">Right Ascension</div>
          <div className="info-cell-value">{formatRa(object.ra)}</div>
        </div>
        <div>
          <div className="info-cell-label">Declination</div>
          <div className="info-cell-value">{formatDec(object.dec)}</div>
        </div>
        <div>
          <div className="info-cell-label">Distance</div>
          <div className="info-cell-value">{object.distanceLabel || '—'}</div>
        </div>
        <div>
          <div className="info-cell-label">Rise / Set</div>
          <div className="info-cell-value">
            {object.category === 'iss'
              ? `${Math.round(object.velocityKmh || 0).toLocaleString()} km/h`
              : `${formatTimeShort(object.riseTime)} / ${formatTimeShort(object.setTime)}`}
          </div>
        </div>
      </div>
    </aside>
  );
}
