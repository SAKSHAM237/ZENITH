import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Search, X } from 'lucide-react';
import CONSTELLATIONS from '../data/constellations.json';
import STARS from '../data/stars.json';
import {
  SOLAR_BODIES,
  computeConstellationHorizontal,
  computeStarHorizontal,
  getCompassCardinal,
} from '../utils/astronomy.js';

export default function SearchBar({
  simDate,
  observer,
  solarBodies,
  issObject,
  onSelectTarget,
}) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const boxRef = useRef(null);

  useEffect(() => {
    const onDocDown = (e) => {
      if (boxRef.current && !boxRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('pointerdown', onDocDown);
    return () => document.removeEventListener('pointerdown', onDocDown);
  }, []);

  const searchableItems = useMemo(() => {
    const items = [];
    if (issObject) {
      items.push({
        id: 'iss:25544',
        kind: 'iss',
        name: 'ISS (International Space Station)',
        aliases: 'iss zarya space station satellite',
        badge: 'Orbital',
      });
    }
    for (const b of SOLAR_BODIES) {
      items.push({
        id: `solar:${b.id}`,
        kind: 'solar',
        key: b.id,
        name: b.name,
        aliases: `${b.name} ${b.type}`.toLowerCase(),
        badge: b.type,
      });
    }
    for (const c of CONSTELLATIONS) {
      items.push({
        id: `constellation:${c.id}`,
        kind: 'constellation',
        constellation: c,
        name: c.name,
        aliases: `${c.name} ${c.id}`.toLowerCase(),
        badge: `Constellation (${c.id})`,
      });
    }
    for (const s of STARS) {
      if (!s.name && !s.bayer) continue;
      const displayName = s.name || `${s.bayer} ${s.con || ''}`.trim();
      items.push({
        id: `star:${s.id}`,
        kind: 'star',
        star: s,
        name: displayName,
        aliases: `${s.name || ''} ${s.bayer || ''} ${s.con || ''} hip ${s.id}`.toLowerCase(),
        badge: `Star • mag ${s.mag.toFixed(1)}`,
        mag: s.mag,
      });
    }
    return items;
  }, [Boolean(issObject)]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      // Quick highlights when focused with empty query
      return searchableItems.slice(0, 10);
    }
    const matches = searchableItems.filter(
      (item) => item.name.toLowerCase().includes(q) || item.aliases.includes(q)
    );
    matches.sort((a, b) => {
      const aExact = a.name.toLowerCase().startsWith(q) ? 0 : 1;
      const bExact = b.name.toLowerCase().startsWith(q) ? 0 : 1;
      if (aExact !== bExact) return aExact - bExact;
      return (a.mag ?? 0) - (b.mag ?? 0);
    });
    return matches.slice(0, 18);
  }, [query, searchableItems]);

  const handlePick = (item) => {
    let resolved = null;
    if (item.kind === 'iss') {
      resolved = { kind: 'iss', obj: issObject };
    } else if (item.kind === 'solar') {
      const found = solarBodies.find((b) => b.key === item.key);
      if (found) resolved = { kind: 'solar', key: item.key, obj: found };
    } else if (item.kind === 'star') {
      resolved = {
        kind: 'star',
        star: item.star,
        obj: computeStarHorizontal(item.star, simDate, observer),
      };
    } else if (item.kind === 'constellation') {
      resolved = {
        kind: 'constellation',
        constellation: item.constellation,
        obj: computeConstellationHorizontal(item.constellation, simDate, observer),
      };
    }

    if (resolved?.obj) {
      onSelectTarget(resolved);
      setQuery(item.name);
      setOpen(false);
    }
  };

  const computeQuickPositionLabel = (item) => {
    if (item.kind === 'iss' && issObject) {
      return `${Math.round(issObject.altitude)}° ${getCompassCardinal(issObject.azimuth)}`;
    }
    if (item.kind === 'solar') {
      const found = solarBodies.find((b) => b.key === item.key);
      if (found) {
        return `${Math.round(found.altitude)}° ${getCompassCardinal(found.azimuth)}`;
      }
    }
    return item.badge;
  };

  return (
    <div ref={boxRef} className="search-box hud-interactive">
      <div className="search-input-wrap glass-panel">
        <Search size={15} color="#8ba3c4" />
        <input
          className="search-input"
          type="text"
          value={query}
          placeholder="Search star, planet, constellation, ISS..."
          aria-label="Search celestial objects"
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && results.length > 0) {
              handlePick(results[0]);
            } else if (e.key === 'Escape') {
              setOpen(false);
            }
          }}
        />
        {(query || open) && (
          <button
            type="button"
            className="search-clear-btn"
            aria-label="Clear search"
            onClick={() => {
              setQuery('');
              setOpen(false);
            }}
          >
            <X size={14} />
          </button>
        )}
      </div>

      {open && results.length > 0 && (
        <div className="search-results glass-panel">
          {results.map((item) => (
            <button
              key={item.id}
              type="button"
              className="search-result-item"
              onClick={() => handlePick(item)}
            >
              <div>
                <div className="search-result-name">{item.name}</div>
                <div className="search-result-meta">{item.badge}</div>
              </div>
              <div className="search-result-meta mono">{computeQuickPositionLabel(item)}</div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
