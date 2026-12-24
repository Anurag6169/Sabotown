import * as THREE from 'three';

// Throw smears (docs/features/characters/design.md rule 6): a cartoon swoosh along the path the
// hand took. Throws leave the moment the trigger is pulled (no wind-up delay), so the avatar is
// posed at the release and follows through; the smear draws the wind-up that "just happened",
// from behind the head (overhand), from out wide (side-arm) or round the wrist (flick), then
// retracts toward the hand. A screen-facing ribbon so it reads from any angle, two flat cel
// tones, hard edges (no transparency to sort).

export type SmearStyle = 'over' | 'side' | 'flick';

/** Which throws smear, and how. */
export const SMEAR: Record<string, SmearStyle> = {
  sword: 'over',
  ears: 'over',
  bajra: 'side',
  lollipop: 'flick',
  syringe: 'flick',
  cigarette: 'flick',
};

/** How long a smear lasts, s. */
export const SMEAR_S = 0.17;
/** Ribbon width at the hand end, m. */
const SMEAR_WIDTH = 0.12;
/** Arcs: start and end angle (rad) for each style. */
const ARCS: Record<SmearStyle, [number, number]> = {
  over: [2.5, 0.3],
  side: [1.75, -0.05],
  flick: [1.9, 0],
};

const VERT = /* glsl */ `
  uniform vec3 uA;
  uniform vec3 uB;
  uniform float uFrom;
  uniform float uTo;
  uniform float uR;
  uniform float uW;
  uniform float uTail;
  varying float vU;
  varying float vAcross;
  void main() {
    float u = uv.x;
    float a = mix(uFrom, uTo, u);
    vec3 dir = uA * cos(a) + uB * sin(a);
    vec3 tangent = -uA * sin(a) + uB * cos(a);
    vec4 mv = modelViewMatrix * vec4(dir * uR, 1.0);
    vec3 tv = normalize((modelViewMatrix * vec4(tangent, 0.0)).xyz);
    vec3 side = normalize(cross(tv, normalize(mv.xyz)));
    float across = uv.y * 2.0 - 1.0;
    // Thick at the hand, thin at the tail, and thinning as the tail retracts.
    float k = clamp((u - uTail) / max(1e-3, 1.0 - uTail), 0.0, 1.0);
    float w = uW * (0.15 + 0.85 * u) * (0.35 + 0.65 * k);
    mv.xyz += side * across * w;
    vU = u;
    vAcross = across;
    gl_Position = projectionMatrix * mv;
  }
`;

const FRAG = /* glsl */ `
  uniform float uTail;
  uniform vec3 uCore;
  uniform vec3 uEdge;
  varying float vU;
  varying float vAcross;
  void main() {
    if (vU < uTail) discard;
    // Taper the ribbon's tip to a point at the tail.
    float t = (vU - uTail) / max(1e-3, 1.0 - uTail);
    if (abs(vAcross) > 0.25 + 0.75 * sqrt(t)) discard;
    vec3 c = abs(vAcross) < 0.45 ? uCore : uEdge;
    gl_FragColor = vec4(c, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export const smearGeometry = new THREE.PlaneGeometry(1, 1, 28, 1);

export function makeSmearMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uA: { value: new THREE.Vector3(0, 0, -1) },
      uB: { value: new THREE.Vector3(0, 1, 0) },
      uFrom: { value: 0 },
      uTo: { value: 1 },
      uR: { value: 0.4 },
      uW: { value: SMEAR_WIDTH },
      uTail: { value: 0 },
      uCore: { value: new THREE.Color('#ffffff') },
      uEdge: { value: new THREE.Color('#cfe3f7') },
    },
    vertexShader: VERT,
    fragmentShader: FRAG,
    side: THREE.DoubleSide,
  });
}

const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _y = new THREE.Vector3(0, 1, 0);

/**
 * Poses the smear mesh (a child of the avatar root): hidden unless a throw of `style` happened
 * less than SMEAR_S ago. `centre` is the shoulder (or, for flicks, the hand) in root space;
 * `twist` turns the throw with the chest; `side` is +1 for the right arm, -1 for the left.
 */
export function poseSmear(mesh: THREE.Mesh, style: SmearStyle | undefined, since: number, centre: THREE.Vector3, radius: number, twist: number, side: number): void {
  const on = !!style && since >= 0 && since < SMEAR_S;
  mesh.visible = on;
  if (!on || !style) return;
  const u = (mesh.material as THREE.ShaderMaterial).uniforms as Record<string, THREE.IUniform>;
  _a.set(0, 0, -1).applyAxisAngle(_y, twist);
  if (style === 'side') _b.set(side, -0.18, 0.15).normalize().applyAxisAngle(_y, twist);
  else _b.set(0.12 * side, 1, 0).normalize().applyAxisAngle(_y, twist);
  (u.uA!.value as THREE.Vector3).copy(_a);
  (u.uB!.value as THREE.Vector3).copy(_b);
  const [from, to] = ARCS[style];
  u.uFrom!.value = from;
  u.uTo!.value = to;
  u.uR!.value = radius;
  u.uW!.value = SMEAR_WIDTH * (style === 'flick' ? 0.6 : 1);
  // The tail chases the hand: slow at first, then all at once.
  const k = since / SMEAR_S;
  u.uTail!.value = k * k * 0.98;
  mesh.position.copy(centre);
  mesh.updateMatrix();
}
