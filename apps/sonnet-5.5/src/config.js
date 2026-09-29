import * as THREE from 'three';

// Neon palette. Colours are converted to linear by THREE.Color.
export const PALETTE = {
  cyan: new THREE.Color(0x00e5ff),
  magenta: new THREE.Color(0xff2bd6),
  violet: new THREE.Color(0x8a3bff),
  orange: new THREE.Color(0xff7a1a),
  red: new THREE.Color(0xff1f3d),
  acid: new THREE.Color(0xa6ff3d),
  warm: new THREE.Color(0xffc477),
  ice: new THREE.Color(0xa8e6ff),
};

export const FOG_COLOR = new THREE.Color(0x2a1140);
export const FOG_DENSITY = 0.00155;

// Uniform objects shared by every custom shader, so one write updates them all.
export const shared = {
  uTime: { value: 0 },
  uFlash: { value: 0 },
  uFogColor: { value: FOG_COLOR },
  uFogDensity: { value: FOG_DENSITY },
};

// Layout constants (world units). The avenue runs along -Z toward the arcology.
export const AVENUE_HALF = 24;
export const ROAD_HALF = 18;
export const BLOCK = 52;
export const PITCH = 68;
export const ROW0_Z = 120;
export const HERO_Z = -410;
