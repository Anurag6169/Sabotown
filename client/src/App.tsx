import { Suspense, useEffect } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import { StatsGl } from '@react-three/drei';
import { Leva, useControls } from 'leva';
import { Arena } from './scene/Arena';
import { Lighting } from './scene/Lighting';
import { Sky } from './scene/Sky';
import { Nature } from './scene/Nature';
import { Post } from './scene/Post';
import { gradedRenderer } from './scene/grade';
import { CameraRig } from './scene/CameraRig';
import { Placement } from './scene/Placement';
import { Avatars } from './entities/player/Avatars';
import { FightControls } from './entities/player/FightControls';
import { Traps } from './entities/traps/Traps';
import { Tracers } from './entities/Tracers';
import { Projectiles } from './entities/Projectiles';
import { Dust } from './entities/Dust';
import { Beams } from './entities/Beams';
import { AimArc } from './entities/AimArc';
import { Hud } from './ui/Hud';
import { NetDriver } from './net/NetDriver';
import { initSim } from './net/connection';
import { attachInput } from './systems/input';
import { useGame } from './stores/game';
import { debugView } from './debug/testHook';

/** Connects keyboard, mouse and pointer lock to the canvas. The mouse locks only in fights. */
function InputBinder() {
  const gl = useThree((s) => s.gl);
  const camera = useThree((s) => s.camera);
  const scene = useThree((s) => s.scene);
  useEffect(() => {
    debugView.renderer = gl;
    debugView.camera = camera;
    debugView.scene = scene;
    return attachInput(
      gl.domElement,
      (locked) => useGame.getState().set({ locked }),
      () => useGame.getState().phase === 'fight',
    );
  }, [gl, camera, scene]);
  return null;
}

export function App() {
  const { stats } = useControls('Debug', { stats: true });
  const dev = import.meta.env.DEV;

  useEffect(() => {
    void initSim();
  }, []);

  return (
    <>
      <Canvas shadows="percentage" dpr={[1, 1.5]} camera={{ fov: 70, near: 0.1, far: 300, position: [0, 25, 19] }} onCreated={gradedRenderer}>
        <NetDriver />
        <InputBinder />
        <CameraRig />
        <FightControls />
        <Suspense fallback={null}>
          <Lighting />
          <Sky />
          <Arena />
          <Nature />
          <Traps />
          <Avatars />
          <Placement />
          <Tracers />
          <Projectiles />
          <Dust />
          <Beams />
          <AimArc />
        </Suspense>
        <Post />
        {dev && stats && <StatsGl className="stats-gl" />}
      </Canvas>
      <Hud />
      <Leva hidden={!dev} collapsed />
    </>
  );
}
