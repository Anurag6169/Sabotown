import { useFrame, useThree } from '@react-three/fiber';
import { useGame } from '../stores/game';
import { getFighter, isAlive } from '../systems/fighters';
import { PLAYER_ID } from '../systems/roster';

// Overhead build camera for every moment the player isn't fighting: lobby, pick, place,
// score, match over, and while dead. During a fight Player.tsx owns the camera.
const BUILD_POSITION = [0, 25, 19] as const;

export function CameraRig() {
  const camera = useThree((s) => s.camera);
  useFrame(() => {
    const fighting = useGame.getState().phase === 'fight' && isAlive(getFighter(PLAYER_ID));
    if (fighting) return;
    camera.position.set(BUILD_POSITION[0], BUILD_POSITION[1], BUILD_POSITION[2]);
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld();
  });
  return null;
}
