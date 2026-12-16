import { useFrame } from '@react-three/fiber';
import { input } from '../systems/input';
import { useGame } from '../stores/game';
import { net } from './connection';

// The one per-frame driver of the network (Colyseus Predict): advance the fixed-step clock,
// then send exactly as many inputs as steps are due. The reconciler watches the input handle
// and predicts each sent step with shared/src/movement.ts stepMove, the same code the server runs.
// Runs before every other frame callback (priority -1) so renderers read fresh values.

export function NetDriver() {
  useFrame(() => {
    const { predict, input: handle } = net;
    if (!predict || !handle) return;
    const steps = predict.tick(performance.now());
    const game = useGame.getState();
    const control = game.phase === 'fight' && game.locked;
    for (let i = 0; i < steps; i++) {
      const d = handle.data;
      d.f = control ? (input.isDown('KeyW') ? 1 : 0) - (input.isDown('KeyS') ? 1 : 0) : 0;
      d.r = control ? (input.isDown('KeyD') ? 1 : 0) - (input.isDown('KeyA') ? 1 : 0) : 0;
      d.yaw = input.yaw;
      d.jump = control && input.jumpQueued;
      d.crouch = control && (input.isDown('KeyC') || input.isDown('ShiftLeft'));
      input.jumpQueued = false;
      handle.send();
    }
  }, -1);
  return null;
}
