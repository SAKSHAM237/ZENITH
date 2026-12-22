import * as Astronomy from 'astronomy-engine';
import * as THREE from 'three';

export const SKY_RADIUS = 500;
const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;

export const SOLAR_BODIES = [
  { id: 'Sun', body: Astronomy.Body.Sun, name: 'Sun', type: 'Star (G2V)', color: '#fff4d4', baseSize: 18 },
  { id: 'Moon', body: Astronomy.Body.Moon, name: 'Moon', type: 'Natural Satellite', color: '#e6e8ec', baseSize: 15 },
  { id: 'Mercury', body: Astronomy.Body.Mercury, name: 'Mercury', type: 'Planet', color: '#c4bfb8', baseSize: 5 },
  { id: 'Venus', body: Astronomy.Body.Venus, name: 'Venus', type: 'Planet', color: '#f9e8c6', baseSize: 7 },
  { id: 'Mars', body: Astronomy.Body.Mars, name: 'Mars', type: 'Planet', color: '#e87e5a', baseSize: 6 },
  { id: 'Jupiter', body: Astronomy.Body.Jupiter, name: 'Jupiter', type: 'Gas Giant', color: '#e3c399', baseSize: 7.5 },
  { id: 'Saturn', body: Astronomy.Body.Saturn, name: 'Saturn', type: 'Gas Giant', color: '#e8d7ab', baseSize: 7 },
  { id: 'Uranus', body: Astronomy.Body.Uranus, name: 'Uranus', type: 'Ice Giant', color: '#9de0ea', baseSize: 5 },
  { id: 'Neptune', body: Astronomy.Body.Neptune, name: 'Neptune', type: 'Ice Giant', color: '#6b9cff', baseSize: 5 },
];

export const CARDINALS = [
  { label: 'N', az: 0, major: true },
  { label: 'NE', az: 45, major: false },
  { label: 'E', az: 90, major: true },
  { label: 'SE', az: 135, major: false },
  { label: 'S', az: 180, major: true },
  { label: 'SW', az: 225, major: false },
  { label: 'W', az: 270, major: true },
  { label: 'NW', az: 315, major: false },
];

const riseSetCache = new Map();

/**
 * Converts local Horizontal (Azimuth deg CW from North, Altitude deg) into Three.js world Vector3
 * using (+X = East, +Y = Zenith, -Z = North).
 */
export function azAltToVector3(azDeg, altDeg, radius = SKY_RADIUS, target = new THREE.Vector3()) {
  const az = azDeg * DEG2RAD;
  const alt = altDeg * DEG2RAD;
  const cosAlt = Math.cos(alt);
  return target.set(
    radius * cosAlt * Math.sin(az),
    radius * Math.sin(alt),
    -radius * cosAlt * Math.cos(az)
  );
}

/**
 * Converts Three.js world Vector3 (+X=East, +Y=Zenith, -Z=North) into { azimuth, altitude } in degrees.
 */
export function vector3ToAzAlt(vec) {
  const len = vec.length();
  if (len === 0) return { azimuth: 0, altitude: 0 };
  const clampedY = Math.max(-1, Math.min(1, vec.y / len));
  const altitude = Math.asin(clampedY) * RAD2DEG;
  const azimuth = ((Math.atan2(vec.x, -vec.z) * RAD2DEG) % 360 + 360) % 360;
  return { azimuth, altitude };
}

/**
 * Converts J2000 Equatorial (RA in hours, Dec in degrees) to EQJ unit vector matching astronomy-engine.
 */
export function eqjToUnitVector3(raHours, decDeg) {
  const raRad = (raHours * 15) * DEG2RAD;
  const decRad = decDeg * DEG2RAD;
  const cosDec = Math.cos(decRad);
  return new THREE.Vector3(
    cosDec * Math.cos(raRad),
    cosDec * Math.sin(raRad),
    Math.sin(decRad)
  );
}

/**
 * Builds the exact Three.js Quaternion rotating J2000 Equatorial vectors (EQJ) into
 * local Horizontal Three.js coordinates (+X=East, +Y=Zenith, -Z=North).
 */
export function eqjToThreeQuaternion(date, observer, targetQuat = new THREE.Quaternion()) {
  const rotMatrix = Astronomy.Rotation_EQJ_HOR(date, observer);
  const r = rotMatrix.rot;
  // astronomy-engine RotateVector uses rot[col][row] to output HOR (x=north, y=west, z=zenith)
  // Three.js world frame: X_three=East=-y_hor, Y_three=Zenith=+z_hor, Z_three=South=-x_hor
  const m = new THREE.Matrix4().set(
    -r[0][1], -r[1][1], -r[2][1], 0,
     r[0][2],  r[1][2],  r[2][2], 0,
    -r[0][0], -r[1][0], -r[2][0], 0,
     0,        0,        0,       1
  );
  return targetQuat.setFromRotationMatrix(m);
}

export function getCompassCardinal(azDeg) {
  const idx = Math.round((((azDeg % 360) + 360) % 360) / 45) % 8;
  return CARDINALS[idx].label;
}

export function formatDirectionGuidance(azDeg, altDeg) {
  const az = ((azDeg % 360) + 360) % 360;
  const cardinal = getCompassCardinal(az);
  const altRounded = Math.round(altDeg);
  const azRounded = Math.round(az);

  if (altDeg >= 82) {
    return `Look nearly straight overhead near Zenith (${altRounded}° alt, ${cardinal} ${azRounded}°)`;
  }
  if (altDeg >= 0) {
    return `Face ${cardinal} (${azRounded}°), look ${altRounded}° above the horizon`;
  }
  return `Currently below the ${cardinal} (${azRounded}°) horizon (${altRounded}° alt)`;
}

export function formatRa(raHours) {
  const norm = ((raHours % 24) + 24) % 24;
  const h = Math.floor(norm);
  const mFloat = (norm - h) * 60;
  const m = Math.floor(mFloat);
  const s = Math.floor((mFloat - m) * 60);
  return `${String(h).padStart(2, '0')}h ${String(m).padStart(2, '0')}m ${String(s).padStart(2, '0')}s`;
}

export function formatDec(decDeg) {
  const sign = decDeg >= 0 ? '+' : '-';
  const abs = Math.abs(decDeg);
  const d = Math.floor(abs);
  const mFloat = (abs - d) * 60;
  const m = Math.floor(mFloat);
  const s = Math.floor((mFloat - m) * 60);
  return `${sign}${String(d).padStart(2, '0')}° ${String(m).padStart(2, '0')}' ${String(s).padStart(2, '0')}"`;
}

export function formatTimeShort(date) {
  if (!date) return '—';
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function getLunarPhaseName(phaseDeg) {
  const p = ((phaseDeg % 360) + 360) % 360;
  if (p < 22.5 || p >= 337.5) return 'New Moon';
  if (p < 67.5) return 'Waxing Crescent';
  if (p < 112.5) return 'First Quarter';
  if (p < 157.5) return 'Waxing Gibbous';
  if (p < 202.5) return 'Full Moon';
  if (p < 247.5) return 'Waning Gibbous';
  if (p < 292.5) return 'Last Quarter';
  return 'Waning Crescent';
}

export function computeRiseSetTimes(body, observer, date, starCoords = null) {
  const dayKey = `${date.toISOString().slice(0, 10)}_${observer.latitude.toFixed(2)}_${observer.longitude.toFixed(2)}_${
    starCoords ? `${starCoords.ra.toFixed(3)}_${starCoords.dec.toFixed(3)}` : body
  }`;
  if (riseSetCache.has(dayKey)) {
    return riseSetCache.get(dayKey);
  }

  let targetBody = body;
  if (starCoords) {
    Astronomy.DefineStar(Astronomy.Body.Star1, starCoords.ra, starCoords.dec, 1000);
    targetBody = Astronomy.Body.Star1;
  }

  const dayStart = new Date(date);
  dayStart.setHours(0, 0, 0, 0);

  let riseTime = null;
  let setTime = null;
  try {
    const r = Astronomy.SearchRiseSet(targetBody, observer, +1, dayStart, 1);
    const s = Astronomy.SearchRiseSet(targetBody, observer, -1, dayStart, 1);
    riseTime = r ? r.date : null;
    setTime = s ? s.date : null;
  } catch {
    riseTime = null;
    setTime = null;
  }

  const result = { riseTime, setTime };
  if (riseSetCache.size > 400) {
    riseSetCache.clear();
  }
  riseSetCache.set(dayKey, result);
  return result;
}

export function computeSolarSystemBodies(date, observer) {
  const moonPhaseDeg = Astronomy.MoonPhase(date);

  return SOLAR_BODIES.map((def) => {
    const eq = Astronomy.Equator(def.body, date, observer, true, true);
    const hor = Astronomy.Horizon(date, observer, eq.ra, eq.dec, 'normal');
    const illum = Astronomy.Illumination(def.body, date);
    const { riseTime, setTime } = computeRiseSetTimes(def.body, observer, date);

    const distanceLabel =
      def.id === 'Moon'
        ? `${Math.round(eq.dist * Astronomy.KM_PER_AU).toLocaleString()} km`
        : `${eq.dist.toFixed(3)} AU`;

    return {
      id: `solar:${def.id}`,
      key: def.id,
      name: def.name,
      category: 'solar',
      type: def.id === 'Moon' ? `${def.type} (${getLunarPhaseName(moonPhaseDeg)})` : def.type,
      color: def.color,
      baseSize: def.baseSize,
      ra: eq.ra,
      dec: eq.dec,
      azimuth: hor.azimuth,
      altitude: hor.altitude,
      magnitude: illum.mag,
      phaseFraction: illum.phase_fraction,
      phaseAngle: illum.phase_angle,
      moonPhaseDeg: def.id === 'Moon' ? moonPhaseDeg : null,
      ringTilt: illum.ring_tilt ?? null,
      distanceLabel,
      riseTime,
      setTime,
    };
  });
}

function eqjCoordsToHorizontal(raHours, decDeg, date, observer) {
  const eqjVec = eqjToUnitVector3(raHours, decDeg);
  const rot = Astronomy.Rotation_EQJ_HOR(date, observer);
  const time = new Astronomy.AstroTime(date);
  const horVec = Astronomy.RotateVector(rot, new Astronomy.Vector(eqjVec.x, eqjVec.y, eqjVec.z, time));
  const sph = Astronomy.HorizonFromVector(horVec, 'normal');
  return { azimuth: sph.lon, altitude: sph.lat };
}

export function computeStarHorizontal(star, date, observer) {
  const hor = eqjCoordsToHorizontal(star.ra, star.dec, date, observer);
  const { riseTime, setTime } = computeRiseSetTimes(null, observer, date, {
    ra: star.ra,
    dec: star.dec,
  });

  return {
    id: `star:${star.id}`,
    key: String(star.id),
    name: star.name || `${star.bayer || 'HIP'} ${star.con || star.id}`.trim(),
    category: 'star',
    type: star.con ? `Star (${star.con})` : 'Star',
    con: star.con || null,
    ra: star.ra,
    dec: star.dec,
    azimuth: hor.azimuth,
    altitude: hor.altitude,
    magnitude: star.mag,
    bv: star.bv,
    distanceLabel: 'Extrasolar',
    riseTime,
    setTime,
  };
}

export function computeConstellationHorizontal(constellation, date, observer) {
  const hor = eqjCoordsToHorizontal(constellation.ra, constellation.dec, date, observer);
  const { riseTime, setTime } = computeRiseSetTimes(null, observer, date, {
    ra: constellation.ra,
    dec: constellation.dec,
  });

  return {
    id: `constellation:${constellation.id}`,
    key: constellation.id,
    name: constellation.name,
    category: 'constellation',
    type: `IAU Constellation (${constellation.id})`,
    ra: constellation.ra,
    dec: constellation.dec,
    azimuth: hor.azimuth,
    altitude: hor.altitude,
    magnitude: null,
    distanceLabel: 'Asterism',
    riseTime,
    setTime,
  };
}

/**
 * Converts ISS geodetic (lat, lon, altitudeKm) + observer geodetic (lat, lon, elevM)
 * via WGS-84 ECEF -> local ENU into observer-centric Horizontal (Azimuth, Altitude, Range).
 */
export function computeIssHorizontal(issPoint, obsLatDeg, obsLonDeg, obsElevM = 0, date = new Date()) {
  if (!issPoint || typeof issPoint.latitude !== 'number' || typeof issPoint.longitude !== 'number') {
    return null;
  }

  const a = 6378137.0;
  const e2 = 0.00669437999014;

  const toEcef = (latDeg, lonDeg, hMeters) => {
    const lat = latDeg * DEG2RAD;
    const lon = lonDeg * DEG2RAD;
    const sinLat = Math.sin(lat);
    const cosLat = Math.cos(lat);
    const N = a / Math.sqrt(1 - e2 * sinLat * sinLat);
    return {
      x: (N + hMeters) * cosLat * Math.cos(lon),
      y: (N + hMeters) * cosLat * Math.sin(lon),
      z: (N * (1 - e2) + hMeters) * sinLat,
    };
  };

  const issAltM = (issPoint.altitudeKm ?? 420) * 1000;
  const issEcef = toEcef(issPoint.latitude, issPoint.longitude, issAltM);
  const obsEcef = toEcef(obsLatDeg, obsLonDeg, obsElevM);

  const dx = issEcef.x - obsEcef.x;
  const dy = issEcef.y - obsEcef.y;
  const dz = issEcef.z - obsEcef.z;

  const lat0 = obsLatDeg * DEG2RAD;
  const lon0 = obsLonDeg * DEG2RAD;
  const sinLat0 = Math.sin(lat0);
  const cosLat0 = Math.cos(lat0);
  const sinLon0 = Math.sin(lon0);
  const cosLon0 = Math.cos(lon0);

  const east = -sinLon0 * dx + cosLon0 * dy;
  const north = -sinLat0 * cosLon0 * dx - sinLat0 * sinLon0 * dy + cosLat0 * dz;
  const up = cosLat0 * cosLon0 * dx + cosLat0 * sinLon0 * dy + sinLat0 * dz;

  const horizDist = Math.hypot(east, north);
  const rangeKm = Math.hypot(horizDist, up) / 1000;
  const azimuth = ((Math.atan2(east, north) * RAD2DEG) % 360 + 360) % 360;
  const altitude = Math.atan2(up, horizDist) * RAD2DEG;

  // Approximate topocentric RA / Dec
  const altRad = altitude * DEG2RAD;
  const azRad = azimuth * DEG2RAD;
  const sinDec = Math.max(-1, Math.min(1, sinLat0 * Math.sin(altRad) + cosLat0 * Math.cos(altRad) * Math.cos(azRad)));
  const decRad = Math.asin(sinDec);
  const cosDec = Math.cos(decRad) || 1e-6;
  const sinHa = (-Math.sin(azRad) * Math.cos(altRad)) / cosDec;
  const cosHa = (Math.sin(altRad) - sinLat0 * sinDec) / (cosLat0 * cosDec);
  const haHours = (Math.atan2(sinHa, cosHa) * 12) / Math.PI;
  const gmstHours = Astronomy.SiderealTime(date);
  const lstHours = gmstHours + obsLonDeg / 15;
  const ra = ((lstHours - haHours) % 24 + 24) % 24;
  const dec = decRad * RAD2DEG;

  return {
    id: 'iss:25544',
    key: 'ISS',
    name: 'ISS (Zarya)',
    category: 'iss',
    type: `Orbital Station (${issPoint.visibility || 'live'})`,
    ra,
    dec,
    azimuth,
    altitude,
    magnitude: -3.2,
    distanceLabel: `${Math.round(rangeKm).toLocaleString()} km slant`,
    altitudeKm: issPoint.altitudeKm,
    velocityKmh: issPoint.velocityKmh,
    latitude: issPoint.latitude,
    longitude: issPoint.longitude,
    timestamp: issPoint.timestamp,
    riseTime: null,
    setTime: null,
  };
}

/**
 * Ballesteros / blackbody approximation mapping B-V color index [-0.4 .. +2.0] to normalized RGB.
 */
export function bvToRgb(bv = 0.4) {
  const t = Math.max(-0.4, Math.min(2.0, bv));
  let r = 1;
  let g = 1;
  let b = 1;

  if (t < 0.0) {
    const f = (t + 0.4) / 0.4;
    r = 0.62 + 0.16 * f;
    g = 0.74 + 0.12 * f;
    b = 1.0;
  } else if (t < 0.4) {
    const f = t / 0.4;
    r = 0.78 + 0.22 * f;
    g = 0.86 + 0.12 * f;
    b = 1.0;
  } else if (t < 0.85) {
    const f = (t - 0.4) / 0.45;
    r = 1.0;
    g = 0.98 - 0.09 * f;
    b = 0.98 - 0.24 * f;
  } else if (t < 1.4) {
    const f = (t - 0.85) / 0.55;
    r = 1.0;
    g = 0.89 - 0.18 * f;
    b = 0.74 - 0.30 * f;
  } else {
    const f = (t - 1.4) / 0.6;
    r = 1.0;
    g = 0.71 - 0.16 * f;
    b = 0.44 - 0.14 * f;
  }

  return [r, g, b];
}
