import { Suspense, useEffect } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import { StatsGl } from '@react-three/drei';
import { Physics } from '@react-three/rapier';
import { Leva, useControls } from 'leva';
import { GRAVITY, PHYSICS_STEP } from '@sabotown/shared';
import { Arena } from './scene/Arena';
import { Player } from './entities/player/Player';
import { Dummies } from './entities/dummy/Dummies';
import { Tracers } from './entities/Tracers';
import { Hud } from './ui/Hud';
import { attachInput } from './systems/input';
import { useGame } from './stores/game';
import { debugView } from './debug/testHook';

/** Connects keyboard, mouse and pointer lock to the canvas. */
function InputBinder() {
  const gl = useThree((s) => s.gl);
  useEffect(() => {
    debugView.renderer = gl;
    return attachInput(gl.domElement, (locked) => useGame.getState().setLocked(locked));
  }, [gl]);
  return null;
}

export function App() {
  const { physicsDebug, stats } = useControls('Debug', { physicsDebug: false, stats: true });
  const dev = import.meta.env.DEV;

  return (
    <>
      <Canvas shadows="percentage" dpr={[1, 1.5]} camera={{ fov: 75, near: 0.1, far: 300, position: [0, 6, 12] }}>
        <InputBinder />
        <Suspense fallback={null}>
          <Physics gravity={[0, -GRAVITY, 0]} timeStep={PHYSICS_STEP} debug={dev && physicsDebug}>
            <Arena />
            <Player />
            <Dummies />
          </Physics>
          <Tracers />
        </Suspense>
        {dev && stats && <StatsGl className="stats-gl" />}
      </Canvas>
      <Hud />
      <Leva hidden={!dev} collapsed />
    </>
  );
}
