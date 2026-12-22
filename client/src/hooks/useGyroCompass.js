import { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  IosCompassCalibrator,
  computeDeviceCameraQuaternion,
  getScreenOrientationAngle,
} from '../utils/gyroOrientation.js';

export function useGyroCompass({ onDiagnostic }) {
  const [sensorEnabled, setSensorEnabled] = useState(false);
  const [sensorSource, setSensorSource] = useState(null);
  const targetQuaternionRef = useRef(new THREE.Quaternion());
  const hasLiveSensorSampleRef = useRef(false);
  const calibratorRef = useRef(new IosCompassCalibrator());
  const hasReceivedSampleRef = useRef(false);
  const usingAbsoluteRef = useRef(false);

  const disableSensor = useCallback(() => {
    setSensorEnabled(false);
    setSensorSource(null);
    hasReceivedSampleRef.current = false;
    hasLiveSensorSampleRef.current = false;
    usingAbsoluteRef.current = false;
    calibratorRef.current.reset();
  }, []);

  const toggleSensor = useCallback(async () => {
    if (sensorEnabled) {
      disableSensor();
      return;
    }

    if (typeof window === 'undefined') return;

    if (!window.isSecureContext) {
      onDiagnostic?.(
        'Live Gyro/Compass mode requires HTTPS (secure context) and mobile motion sensors. Drag with mouse/touch to explore.'
      );
      return;
    }

    if (typeof window.DeviceOrientationEvent === 'undefined') {
      onDiagnostic?.(
        'DeviceOrientation sensors are unavailable in this browser. Use mouse or touch drag instead.'
      );
      return;
    }

    // iOS 13+ Safari explicit user-gesture permission prompt
    if (typeof window.DeviceOrientationEvent.requestPermission === 'function') {
      try {
        const result = await window.DeviceOrientationEvent.requestPermission();
        if (result !== 'granted') {
          onDiagnostic?.(
            'Motion & Orientation permission was denied. Enable Safari Motion access in Settings or drag manually.'
          );
          return;
        }
      } catch (err) {
        onDiagnostic?.(
          `Could not request motion sensor permission (${err?.message || 'error'}). Requires HTTPS on iOS.`
        );
        return;
      }
    }

    hasReceivedSampleRef.current = false;
    usingAbsoluteRef.current = false;
    calibratorRef.current.reset();
    setSensorEnabled(true);
  }, [sensorEnabled, disableSensor, onDiagnostic]);

  useEffect(() => {
    if (!sensorEnabled) return undefined;

    const handleAbsolute = (event) => {
      if (typeof event.alpha !== 'number' || typeof event.beta !== 'number') return;
      usingAbsoluteRef.current = true;
      hasReceivedSampleRef.current = true;
      hasLiveSensorSampleRef.current = true;
      setSensorSource('deviceorientationabsolute');

      computeDeviceCameraQuaternion(
        event.alpha,
        event.beta,
        event.gamma ?? 0,
        getScreenOrientationAngle(),
        targetQuaternionRef.current
      );
    };

    const handleOrientation = (event) => {
      if (usingAbsoluteRef.current) return;
      if (typeof event.alpha !== 'number' || typeof event.beta !== 'number') return;

      hasReceivedSampleRef.current = true;
      hasLiveSensorSampleRef.current = true;
      const hasWebkitCompass = typeof event.webkitCompassHeading === 'number';
      setSensorSource(hasWebkitCompass ? 'webkitCompassHeading' : 'deviceorientation');

      const alpha = calibratorRef.current.resolveAlpha(event);
      computeDeviceCameraQuaternion(
        alpha,
        event.beta,
        event.gamma ?? 0,
        getScreenOrientationAngle(),
        targetQuaternionRef.current
      );
    };

    window.addEventListener('deviceorientationabsolute', handleAbsolute, true);
    window.addEventListener('deviceorientation', handleOrientation, true);

    const noSensorTimer = window.setTimeout(() => {
      if (!hasReceivedSampleRef.current) {
        onDiagnostic?.(
          'No live gyroscope or compass sensor feed detected (typical on desktop browsers). Mouse drag remains active.'
        );
        disableSensor();
      }
    }, 1500);

    return () => {
      window.clearTimeout(noSensorTimer);
      window.removeEventListener('deviceorientationabsolute', handleAbsolute, true);
      window.removeEventListener('deviceorientation', handleOrientation, true);
    };
  }, [sensorEnabled, disableSensor, onDiagnostic]);

  return {
    sensorEnabled,
    sensorSource,
    targetQuaternionRef,
    hasLiveSensorSampleRef,
    toggleSensor,
    disableSensor,
  };
}
