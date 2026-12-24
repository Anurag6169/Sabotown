import { useEffect, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { makeToon } from '../toon';
import { fbm, noise2, rng, smoothstep } from './noise';
import { canopyMaterial, foliageNormals, hillMaterial, natureTime } from './natureShaders';
import {
  boulderSpots,
  buildCliffs,
  buildMountains,
  buildTerrain,
  buildWater,
  treeSpots,
} from './terrain';

// Everything beyond the plateau edge: cliffs, hills, a lake, mountains, trees and boulders.
// Static and built once. Seven draw calls; nothing here casts shadows.

const CANOPY_GREENS = ['#3f7f2a', '#4c8f30', '#5a9c36', '#2f6b25', '#6aa83e'].map((c) => new THREE.Color(c));
const TRUNK = new THREE.Color('#7a5a3e');
const MOSS_TINT = new THREE.Color('#9fc46a');
const BOULDER_TONES = ['#8c806f', '#9d8f7a', '#7a746c', '#a89a82'].map((c) => new THREE.Color(c));

/** Lumpy sphere: an icosphere pushed in and out with noise. */
function lumpy(radius: number, detail: number, seed: number, amount: number): THREE.BufferGeometry {
  // Weld the icosphere's corners so the normals come out smooth (soft painterly blobs).
  const ico = new THREE.IcosahedronGeometry(radius, detail);
  ico.deleteAttribute('uv');
  ico.deleteAttribute('normal');
  const geo = mergeVertices(ico);
  ico.dispose();
  const p = geo.getAttribute('position');
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const n = v.clone().normalize();
    const k = 1 + amount * fbm(n.x * 1.7 + n.y * 0.6 + seed, n.z * 1.7 - n.y * 0.9 - seed, 3, seed);
    v.multiplyScalar(k);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Bakes soft painterly shading into vertex colours: darker underneath, lighter on top, with a
 * little brushy noise, and an optional tint toward the top (moss on rocks).
 */
function paintByHeight(
  geo: THREE.BufferGeometry,
  lo: number,
  hi: number,
  dark: number,
  light: number,
  topTint?: THREE.Color,
): THREE.BufferGeometry {
  const p = geo.getAttribute('position');
  const col = new Float32Array(p.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i);
    const t = smoothstep(lo, hi, y);
    const k = THREE.MathUtils.lerp(dark, light, t) * (0.93 + 0.14 * noise2(x * 2.1 + y, z * 2.1 - y, 5));
    c.setRGB(1, 1, 1);
    if (topTint) c.lerp(topTint, t * t * 0.6);
    c.multiplyScalar(k);
    col.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return geo;
}

/** A round, blobby canopy (about 3 m wide, base at y = 0) made of a few merged lumps. */
function canopyGeometry(high: boolean): THREE.BufferGeometry {
  const d = high ? 2 : 1;
  const parts = [
    lumpy(1.5, d, 1, 0.12).translate(0, 1.5, 0),
    lumpy(1.1, d, 2, 0.12).translate(0.95, 1.15, 0.3),
    lumpy(1.05, d, 3, 0.12).translate(-0.85, 1.2, -0.35),
    lumpy(1.0, d, 4, 0.12).translate(0.1, 2.4, 0.2),
  ];
  const geo = mergeGeometries(parts);
  parts.forEach((g) => g.dispose());
  foliageNormals(geo, new THREE.Vector3(0, 1.6, 0));
  return paintByHeight(geo, 0.2, 3.3, 0.6, 1.15);
}

/** The same shape with every face flat (no shared vertices). */
function faceted(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  const flat = geo.toNonIndexed();
  geo.dispose();
  flat.computeVertexNormals();
  return flat;
}

function trunkGeometry(): THREE.BufferGeometry {
  const geo = new THREE.CylinderGeometry(0.16, 0.26, 1, 6, 1, true);
  geo.translate(0, 0.5, 0);
  return geo;
}

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();
const _c = new THREE.Color();

export function Landscape({ high }: { high: boolean }) {
  const objects = useMemo(() => {
    const rand = rng(777);
    const rockMat = makeToon({ vertexColors: true });
    // Lake: glossy, so it mirrors the sky's horizon (toon.tsx gloss).
    const waterMat = makeToon({ color: '#5aa6cc' }, 1);
    const terrain = new THREE.Mesh(buildTerrain(high), hillMaterial());
    const cliffs = new THREE.Mesh(buildCliffs(high), rockMat);
    const mountains = new THREE.Mesh(
      buildMountains(high),
      new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }),
    );
    const water = new THREE.Mesh(buildWater(), waterMat);

    // Trees: a trunk and a canopy per spot.
    const spots = treeSpots(high ? 420 : 160, 99, 30, 175);
    const trunks = new THREE.InstancedMesh(trunkGeometry(), makeToon({ color: '#ffffff' }), spots.length);
    const canopies = new THREE.InstancedMesh(
      canopyGeometry(high),
      canopyMaterial(),
      spots.length,
    );
    spots.forEach((s, i) => {
      const size = 0.9 + rand() * 0.9;
      const trunkH = (1.5 + rand() * 1.3) * size;
      const yaw = rand() * Math.PI * 2;
      _q.setFromEuler(_e.set((rand() - 0.5) * 0.12, yaw, (rand() - 0.5) * 0.12));
      _m.compose(_p.set(s.x, s.y - 0.3, s.z), _q, _s.set(size, trunkH + 0.3, size));
      trunks.setMatrixAt(i, _m);
      trunks.setColorAt(i, _c.copy(TRUNK).multiplyScalar(0.85 + rand() * 0.3));
      _m.compose(
        _p.set(s.x, s.y + trunkH - 0.5 * size, s.z),
        _q,
        _s.set(size * (1.3 + rand() * 0.4), size * (1.15 + rand() * 0.45), size * (1.3 + rand() * 0.4)),
      );
      canopies.setMatrixAt(i, _m);
      canopies.setColorAt(
        i,
        _c.copy(CANOPY_GREENS[Math.floor(rand() * CANOPY_GREENS.length)]!).multiplyScalar(0.9 + rand() * 0.2),
      );
    });

    // Boulders, half-buried.
    const rocks = boulderSpots(high ? 140 : 60, 4242);
    const boulders = new THREE.InstancedMesh(
      // Chunky facets (each face its own normal): rocks read as rock, not as soft blobs.
      paintByHeight(faceted(lumpy(1, 1, 7, 0.3)), -0.8, 1, 0.7, 1.05, MOSS_TINT),
      makeToon({ color: '#ffffff', vertexColors: true }),
      rocks.length,
    );
    rocks.forEach((s, i) => {
      const size = 0.6 + Math.pow(rand(), 2) * 3.2;
      _q.setFromEuler(_e.set(rand() * 3, rand() * 6, rand() * 3));
      _m.compose(
        _p.set(s.x, s.y + size * 0.15, s.z),
        _q,
        _s.set(size * (0.9 + rand() * 0.5), size * (0.55 + rand() * 0.3), size * (0.9 + rand() * 0.5)),
      );
      boulders.setMatrixAt(i, _m);
      boulders.setColorAt(i, _c.copy(BOULDER_TONES[Math.floor(rand() * BOULDER_TONES.length)]!));
    });

    for (const m of [trunks, canopies, boulders]) m.computeBoundingSphere();
    // The landscape is huge and always around the camera: skip per-frame culling tests.
    for (const m of [terrain, mountains, water]) m.frustumCulled = false;
    return [terrain, cliffs, water, mountains, trunks, canopies, boulders] as THREE.Mesh[];
  }, [high]);

  useEffect(
    () => () => {
      for (const o of objects) {
        o.geometry.dispose();
        (o.material as THREE.Material).dispose();
        if (o instanceof THREE.InstancedMesh) o.dispose();
      }
    },
    [objects],
  );

  useFrame((state) => {
    natureTime.value = state.clock.elapsedTime;
  });

  return (
    <>
      {objects.map((o) => (
        <primitive key={o.uuid} object={o} />
      ))}
    </>
  );
}
