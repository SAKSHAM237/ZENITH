import assert from 'node:assert/strict';
import * as Astronomy from 'astronomy-engine';
import * as THREE from 'three';
import CONSTELLATIONS from '../src/data/constellations.json' with { type: 'json' };
import STARS from '../src/data/stars.json' with { type: 'json' };
import {
  azAltToVector3,
  computeIssHorizontal,
  computeSolarSystemBodies,
  computeStarHorizontal,
  eqjToThreeQuaternion,
  eqjToUnitVector3,
  vector3ToAzAlt,
} from '../src/utils/astronomy.js';
import {
  IosCompassCalibrator,
  computeDeviceCameraQuaternion,
  computeTargetGuidance,
} from '../src/utils/gyroOrientation.js';

function assertClose(actual, expected, tol, label) {
  assert.ok(
    Math.abs(actual - expected) <= tol,
    `${label}: expected ${expected} ± ${tol}, got ${actual}`
  );
}

function getCameraAzAlt(quat) {
  const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(quat);
  return vector3ToAzAlt(dir);
}

console.log('1. Verifying star catalog & constellations integrity...');
assert.ok(STARS.length >= 300, `Expected >= 300 stars, got ${STARS.length}`);
assert.ok(
  STARS.filter((s) => s.name).length >= 50,
  `Expected >= 50 named stars, got ${STARS.filter((s) => s.name).length}`
);
assert.ok(CONSTELLATIONS.length >= 20, `Expected >= 20 constellations, got ${CONSTELLATIONS.length}`);

console.log('2. Verifying EQJ-to-Three.js rotation matrix matches Horizon()...');
const testDate = new Date('2026-12-22T06:00:00Z');
const obs = new Astronomy.Observer(37.7749, -122.4194, 0);
const sirius = STARS.find((s) => s.name === 'Sirius');
assert.ok(sirius, 'Sirius must be in star catalog');

const qSky = eqjToThreeQuaternion(testDate, obs);
const siriusWorld = eqjToUnitVector3(sirius.ra, sirius.dec).applyQuaternion(qSky);
const siriusAzAltFromQuat = vector3ToAzAlt(siriusWorld);
const siriusHor = computeStarHorizontal(sirius, testDate, obs);

assertClose(siriusAzAltFromQuat.azimuth, siriusHor.azimuth, 0.05, 'Sirius Azimuth match');
assertClose(siriusAzAltFromQuat.altitude, siriusHor.altitude, 0.5, 'Sirius Altitude match');

console.log('3. Verifying Solar System Ephemeris & Topocentric ISS Projection...');
const solar = computeSolarSystemBodies(testDate, obs);
assert.equal(solar.length, 9, 'Should compute Sun, Moon, and 7 planets');
for (const body of solar) {
  assert.ok(Number.isFinite(body.azimuth) && Number.isFinite(body.altitude), `${body.name} finite Alt/Az`);
}

const issOverhead = computeIssHorizontal(
  { latitude: 37.7749, longitude: -122.4194, altitudeKm: 420, velocityKmh: 27600, visibility: 'daylight' },
  37.7749,
  -122.4194,
  0,
  testDate
);
assertClose(issOverhead.altitude, 90, 0.2, 'ISS directly overhead altitude');

const issNorth = computeIssHorizontal(
  { latitude: 42.7749, longitude: -122.4194, altitudeKm: 420, velocityKmh: 27600, visibility: 'eclipsed' },
  37.7749,
  -122.4194,
  0,
  testDate
);
assertClose(issNorth.azimuth, 0, 0.5, 'ISS 5° north azimuth');
assert.ok(issNorth.altitude > 20 && issNorth.altitude < 60, 'ISS 5° north altitude reasonable');

console.log('4. Verifying Mobile Quaternion Gyro/Compass Math...');
// Case A: Phone upright facing North -> Az = 0°, Alt = 0°
const qNorth = computeDeviceCameraQuaternion(0, 90, 0, 0);
const dirNorth = getCameraAzAlt(qNorth);
assertClose(dirNorth.azimuth, 0, 0.01, 'Upright North azimuth');
assertClose(dirNorth.altitude, 0, 0.01, 'Upright North altitude');

// Case B: Turn right (clockwise) to East -> W3C alpha = 270°, beta = 90°, gamma = 0° -> Az = 90°, Alt = 0°
const qEast = computeDeviceCameraQuaternion(270, 90, 0, 0);
const dirEast = getCameraAzAlt(qEast);
assertClose(dirEast.azimuth, 90, 0.01, 'Clockwise turn East azimuth');
assertClose(dirEast.altitude, 0, 0.01, 'Clockwise turn East altitude');

// Case C: Tilt upward smoothly from horizon (beta=90) to Zenith (beta=180) with zero flipping
let prevAlt = -1;
for (let beta = 90; beta <= 180; beta += 10) {
  const qTilt = computeDeviceCameraQuaternion(0, beta, 0, 0);
  const { altitude } = getCameraAzAlt(qTilt);
  assert.ok(altitude >= prevAlt - 1e-4, `Monotonic tilt to Zenith at beta=${beta}: ${altitude}`);
  prevAlt = altitude;
}
const qZenith = computeDeviceCameraQuaternion(0, 180, 0, 0);
assertClose(getCameraAzAlt(qZenith).altitude, 90, 0.01, 'Zenith altitude at beta=180');

// Case D: Tilt downward below horizon (beta=45) -> Alt = -45°
const qBelow = computeDeviceCameraQuaternion(0, 45, 0, 0);
const dirBelow = getCameraAzAlt(qBelow);
assertClose(dirBelow.azimuth, 0, 0.01, 'Below horizon North azimuth');
assertClose(dirBelow.altitude, -45, 0.01, 'Below horizon altitude');

// Case E: iOS Compass Calibrator (webkitCompassHeading=90 -> East, remains stable near Zenith)
const iosCal = new IosCompassCalibrator();
const alpha1 = iosCal.resolveAlpha({ alpha: 30, beta: 85, gamma: 0, webkitCompassHeading: 90, webkitCompassAccuracy: 10 });
const qIosEast = computeDeviceCameraQuaternion(alpha1, 90, 0, 0);
assertClose(getCameraAzAlt(qIosEast).azimuth, 90, 0.5, 'iOS compass heading 90 -> East');
// Tilting up to Zenith with noisy webkitCompassHeading should NOT jump away from calibrated yaw
const alphaZenith = iosCal.resolveAlpha({ alpha: 30, beta: 175, gamma: 0, webkitCompassHeading: 270, webkitCompassAccuracy: 10 });
assertClose(alphaZenith, alpha1, 0.5, 'iOS calibrator ignores compass flip near Zenith');

// Case F: Target Guidance Arrow pointing East (+90° screen right) when looking North
const guidanceEast = computeTargetGuidance(qNorth, 90, 0, 68);
assertClose(guidanceEast.angularSeparationDeg, 90, 0.1, 'Target guidance angle to East');
assertClose(guidanceEast.arrowRotationDeg, 90, 0.1, 'Arrow points right (+90°) for East');
assert.equal(guidanceEast.isInView, false);

// Locked on target when looking straight at it
const guidanceLocked = computeTargetGuidance(qNorth, 0, 0, 68);
assert.equal(guidanceLocked.isInView, true);

console.log('Phase 2 & 3 Math/Gyro Verification PASSED!');
