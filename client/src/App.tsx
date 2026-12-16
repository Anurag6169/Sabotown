import { Suspense, useEffect } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { StatsGl } from '@react-three/drei';
import { Physics } from '@react-three/rapier';
import { Leva, useControls } from 'leva';
import { GRAVITY, PHYSICS_STEP } from '@sabotown/shared';
import { Arena } from './scene/Arena';
import { CameraRig } from './scene/CameraRig';
import { Placement } from './scene/Placement';
import { Player } from './entities/player/Player';
import { Dummies } from './entities/dummy/Dummies';
import { Traps } from './entities/traps/Traps';
import { Tracers } from './entities/Tracers';
import { Hud } from './ui/Hud';
import { attachInput } from './systems/input';
import { advanceIfDue } from './systems/round';
import { useGame } from './stores/game';
import { debugView } from './debug/testHook';

/** Connects keyboard, mouse and pointer lock to the canvas. The mouse locks only in fights. */
function InputBinder() {
  const gl = useThree((s) => s.gl);
  const camera = useThree((s) => s.camera);
  useEffect(() => {
    debugView.renderer = gl;
    debugView.camera = camera;
    return attachInput(
      gl.domElement,
      (locked) => useGame.getState().setLocked(locked),
      () => useGame.getState().phase === 'fight',
    );
  }, [gl, camera]);
  return null;
}

/** Runs the round timers and the dummies' picks and placements every frame. */
function RoundDirector() {
  useFrame(advanceIfDue);
  return null;
}

export function App() {
  const { physicsDebug, stats } = useControls('Debug', { physicsDebug: false, stats: true });
  const dev = import.meta.env.DEV;

  return (
    <>
      <Canvas shadows="percentage" dpr={[1, 1.5]} camera={{ fov: 75, near: 0.1, far: 300, position: [0, 25, 19] }}>
        <InputBinder />
        <RoundDirector />
        <CameraRig />
        <Suspense fallback={null}>
          <Physics gravity={[0, -GRAVITY, 0]} timeStep={PHYSICS_STEP} debug={dev && physicsDebug}>
            <Arena />
            <Traps />
            <Player />
            <Dummies />
          </Physics>
          <Placement />
          <Tracers />
        </Suspense>
        {dev && stats && <StatsGl className="stats-gl" />}
      </Canvas>
      <Hud />
      <Leva hidden={!dev} collapsed />
    </>
  );
}
