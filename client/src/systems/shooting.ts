import * as THREE from 'three';
import type { RapierRigidBody, useRapier } from '@react-three/rapier';
import { BLASTER_DAMAGE_BODY, BLASTER_DAMAGE_HEAD, BLASTER_RANGE, HIT_KNOCKBACK, type BodyTag } from '@sabotown/shared';
import { damageFighter } from './fighters';
import { spawnTracer } from '../entities/Tracers';

type Rapier = ReturnType<typeof useRapier>;

/** A hit counts as a headshot above this height over the capsule centre (top of capsule = +0.9 m). */
const HEAD_ZONE = 0.6;

const _camDir = new THREE.Vector3();
const _aim = new THREE.Vector3();
const _shotDir = new THREE.Vector3();
const _end = new THREE.Vector3();
const _push = new THREE.Vector3();
let ray: InstanceType<Rapier['rapier']['Ray']> | null = null;

/**
 * Fires one hitscan shot (fps-shooter skill, third-person shot model):
 * 1. a ray from the camera finds what the crosshair points at;
 * 2. a ray from the muzzle to that point decides the hit, so cover in front of the gun blocks it.
 * In M2 this moves to the server; the client will only draw the tracer.
 */
export function fireShot(
  { world, rapier }: Rapier,
  shooterId: string,
  shooter: RapierRigidBody,
  camera: THREE.Camera,
  muzzle: THREE.Vector3,
): void {
  ray ??= new rapier.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 1 });

  camera.getWorldDirection(_camDir);
  setRay(camera.position, _camDir);
  const aimHit = world.castRay(ray, BLASTER_RANGE, true, undefined, undefined, undefined, shooter);
  _aim.copy(camera.position).addScaledVector(_camDir, aimHit ? aimHit.timeOfImpact : BLASTER_RANGE);

  _shotDir.subVectors(_aim, muzzle);
  const distance = _shotDir.length();
  if (distance < 1e-4) return;
  _shotDir.divideScalar(distance);
  setRay(muzzle, _shotDir);
  const hit = world.castRay(ray, distance + 0.5, true, undefined, undefined, undefined, shooter);
  _end.copy(muzzle).addScaledVector(_shotDir, hit ? hit.timeOfImpact : distance);
  spawnTracer(muzzle, _end);

  const body = hit?.collider.parent();
  const tag = body?.userData as BodyTag | undefined;
  if (body && tag?.kind === 'fighter' && tag.id !== shooterId) {
    const headshot = _end.y > body.translation().y + HEAD_ZONE;
    _push.set(_shotDir.x, 0, _shotDir.z).normalize().multiplyScalar(HIT_KNOCKBACK);
    damageFighter(tag.id, headshot ? BLASTER_DAMAGE_HEAD : BLASTER_DAMAGE_BODY, { by: shooterId, kind: 'weapon' }, _push);
  }
}

function setRay(origin: THREE.Vector3, dir: THREE.Vector3): void {
  if (!ray) return;
  ray.origin.x = origin.x;
  ray.origin.y = origin.y;
  ray.origin.z = origin.z;
  ray.dir.x = dir.x;
  ray.dir.y = dir.y;
  ray.dir.z = dir.z;
}
