import * as THREE from 'three';
import { azAltToVector3 } from './astronomy.js';

const Z_AXIS = new THREE.Vector3(0, 0, 1);
// -90 deg around X converts W3C Earth ENU (East, North, Up) -> Three.js Sky Dome (East, Up, South)
// and makes camera look (-Z) point out the back of the device.
const Q_NEG_HALF_PI_X = new THREE.Quaternion(-Math.SQRT1_2, 0, 0, Math.SQRT1_2);

export function normalizeSigned180(deg) {
  let d = ((deg + 180) % 360 + 360) % 360 - 180;
  if (d === -180) d = 180;
  return d;
}

export function normalize360(deg) {
  return ((deg % 360) + 360) % 360;
}

/**
 * Converts W3C DeviceOrientation (alpha, beta, gamma) + screen.orientation.angle
 * into a gimbal-lock-free Three.js Camera Quaternion aligned with our Sky Dome
 * (+X = East, +Y = Zenith, -Z = North).
 */
export function computeDeviceCameraQuaternion(alphaDeg, betaDeg, gammaDeg, screenAngleDeg = 0, target = new THREE.Quaternion()) {
  const alpha = THREE.MathUtils.degToRad(alphaDeg || 0);
  const beta = THREE.MathUtils.degToRad(betaDeg || 0);
  const gamma = THREE.MathUtils.degToRad(gammaDeg || 0);
  const orient = THREE.MathUtils.degToRad(screenAngleDeg || 0);

  const euler = new THREE.Euler(beta, alpha, -gamma, 'YXZ');
  target.setFromEuler(euler);
  target.multiply(Q_NEG_HALF_PI_X);
  if (orient !== 0) {
    target.multiply(new THREE.Quaternion().setFromAxisAngle(Z_AXIS, -orient));
  }
  return target;
}

/**
 * Fuses iOS smooth relative `event.alpha` with magnetic `event.webkitCompassHeading`
 * without flipping when pointing toward Zenith (beta -> 180°).
 */
export class IosCompassCalibrator {
  constructor() {
    this.offsetDeg = null;
  }

  reset() {
    this.offsetDeg = null;
  }

  resolveAlpha(event) {
    const rawAlpha = typeof event.alpha === 'number' ? event.alpha : 0;

    // Android Chrome deviceorientationabsolute gives true North directly in alpha
    if (event.absolute === true && typeof event.alpha === 'number') {
      return rawAlpha;
    }

    const heading = event.webkitCompassHeading;
    if (typeof heading !== 'number' || Number.isNaN(heading)) {
      return rawAlpha;
    }

    const targetW3cAlpha = normalize360(360 - heading);
    const beta = typeof event.beta === 'number' ? event.beta : 90;
    const gamma = typeof event.gamma === 'number' ? event.gamma : 0;
    const accuracy = typeof event.webkitCompassAccuracy === 'number' ? event.webkitCompassAccuracy : 15;

    // Avoid calibrating right near vertical gimbal singularity or when compass accuracy is poor
    const isStableTilt = beta > 15 && beta < 155 && Math.abs(gamma) < 55;
    const isAccurate = accuracy >= 0 && accuracy <= 50;

    if (this.offsetDeg === null) {
      this.offsetDeg = normalizeSigned180(targetW3cAlpha - rawAlpha);
    } else if (isStableTilt && isAccurate) {
      const candidateOffset = normalizeSigned180(targetW3cAlpha - rawAlpha);
      const delta = normalizeSigned180(candidateOffset - this.offsetDeg);
      this.offsetDeg = normalizeSigned180(this.offsetDeg + delta * 0.06);
    }

    return normalize360(rawAlpha + this.offsetDeg);
  }
}

/**
 * Computes on-screen directional guidance from current camera Quaternion toward a target (Az, Alt).
 */
export function computeTargetGuidance(cameraQuaternion, targetAzDeg, targetAltDeg, fovDeg = 70) {
  const worldDir = azAltToVector3(targetAzDeg, targetAltDeg, 1);
  const invQuat = cameraQuaternion.clone().invert();
  const localDir = worldDir.applyQuaternion(invQuat).normalize();

  // Camera looks along local -Z
  const cosAngle = Math.max(-1, Math.min(1, -localDir.z));
  const angularSeparationDeg = THREE.MathUtils.radToDeg(Math.acos(cosAngle));
  const isInView = angularSeparationDeg <= Math.max(6, fovDeg * 0.28);

  // Screen plane angle: +X right, +Y up -> CSS rotation where 0 deg points UP (top of ring)
  const screenAngleRad = Math.atan2(localDir.x, localDir.y);
  const arrowRotationDeg = THREE.MathUtils.radToDeg(screenAngleRad);

  let instructionText = 'Locked on target';
  if (!isInView) {
    const hints = [];
    if (localDir.x > 0.18) hints.push('turn right');
    else if (localDir.x < -0.18) hints.push('turn left');

    if (localDir.y > 0.18) hints.push('tilt up');
    else if (localDir.y < -0.18) hints.push('tilt down');

    if (hints.length === 0 && localDir.z > 0) {
      hints.push('turn around');
    }
    instructionText = hints.length > 0 ? hints.join(' & ') : 'Center target';
    instructionText = instructionText.charAt(0).toUpperCase() + instructionText.slice(1);
  }

  return {
    angularSeparationDeg,
    isInView,
    arrowRotationDeg,
    instructionText,
  };
}

export function getScreenOrientationAngle() {
  if (typeof window === 'undefined') return 0;
  if (window.screen?.orientation && typeof window.screen.orientation.angle === 'number') {
    return window.screen.orientation.angle;
  }
  if (typeof window.orientation === 'number') {
    return window.orientation;
  }
  return 0;
}
