# Wacky weapons: testing

**Updated:** 2026-12-24 · [Design](design.md) · [Implementation](implementation.md)

## Acceptance criteria
- [x] A loadout can change in the lobby, between rounds and while dead, but not while alive in a fight; unknown guns are refused; respawning refills the new gun's magazine. *(`server/src/match.test.ts` › a loadout can change)*
- [x] Eggs arc so they land on the aim point, rise above the straight line, hit a player in the way but never their owner, stop at walls and pop after their lifetime. *(`shared/src/weapons.test.ts` › eggs)*
- [x] Splash is strongest at the centre and zero outside the radius. *(`shared/src/weapons.test.ts` › weapons)*
- [x] A Clucker egg is not instant, hits for direct damage with knockback and uses up ammo; an egg on the floor beside a player splashes them, and the kill reads "egged". *(`server/src/match.test.ts` › the chicken gun lobs an egg; an egg on the floor)*
- [x] In two browsers, picking the Clucker in the lobby and firing at the friend hurts them and yolks their screen. *(`e2e/online.spec.ts` › the chicken gun lobs an egg)*
- [ ] Floor splats hatch a chick; the Clucker model shows in players' hands. *(not proven: checked by eye from screenshots on 2026-12-17)*
- [x] A beam tick hits straight like a hitscan shot (headshots count); when the straight ray misses, it clings to the player nearest the crosshair inside the cone, and never outside the cone, out of range or through cover. *(`shared/src/weapons.test.ts` › beams)*
- [x] The Zap-O-Matic ticks at its fire rate (plus the server's small allowance for jitter); every tick costs one charge, does body damage, pushes the victim back and is broadcast; a beam kill reads "zapped". *(`server/src/match.test.ts` › the ray gun zaps in small ticks; a ray gun kill is a zapping)*
- [x] In two browsers, holding the Zap-O-Matic with the crosshair 0.8 m beside the friend hurts them, the shooter sees them zapped, and the beam keeps ticking while held. *(`e2e/online.spec.ts` › the ray gun beam clings)*
- [x] Each signature weapon belongs to exactly one character, comes after the shared guns in that character's list, and no one else may use it. *(`shared/src/weapons.test.ts` › signature weapons › each belongs to one character)*
- [x] Pellets fan out inside the spread at the same speed, all in different directions, the same way every time; a weapon without splash does none; a muzzle offset turns with the player. *(`shared/src/weapons.test.ts` › signature weapons)*
- [x] Choosing a character equips its signature; another character's signature is refused by name; changing character drops a signature that isn't yours; mid-fight while alive a shared gun is kept. *(`server/src/match.test.ts` › a character comes with their signature weapon)*
- [x] A bajra throw launches every grain as its own projectile and each grain that hits does its own damage; a thrown sword kill reads "skewered". *(`server/src/match.test.ts` › a handful of bajra; a thrown sword skewers)*
- [ ] Each weapon's held model, flight, impact and screen effect look right. *(not proven: held models, auto-equip, rainbow paint splats and grain bursts checked by eye in a 4-browser arena on 2026-12-18; projectiles in flight and the screen effects not yet seen)*
- [ ] The beam bends, wobbles and ripples from the gun's tip; zapped players flicker violet and jitter; the Zap-O-Matic model shows in hands. *(not proven: checked by eye from screenshots on 2026-12-17)*

- [x] The throw arc ends where the server's flight ends (each pellet of a fan too), stops on other players but never the thrower, and pops at the end of the projectile's life. *(`client/src/systems/aim.test.ts` › sampleArc)*
- [x] Scoping zooms the Blaster most, the Zap-O-Matic less and throws least, slows mouse look by exactly the zoom, and eases in and out; the camera kick springs back to rest. *(`client/src/systems/aim.test.ts` › scope; camera kick)*
- [ ] In a real fight, a scoped throw lands on the arc's marker. *(not proven: checked in two browsers on 2026-12-24 for the Clucker, Rainbow Pop, Excalipurr and Ash Flick, 0.000 m off; not an automated test)*
- [ ] Every character holds every weapon in its own fist without clipping, and each weapon's fire and reload motion reads. *(not proven: checked by eye in the dev pose lab on 2026-12-24)*

## Playtest checks
1. Pick the Clucker, lob eggs over a wall at a friend: does the arc feel readable?
2. Fire at a friend's feet point blank: does the splash on you feel fair or funny?
3. Clucker vs Blaster: who wins more? Is the yolk annoying in a good way?
4. Zap-O-Matic vs Blaster: is the clinging beam too strong up close, or useless past its range?
5. Can you shove a friend into a trap with the beam? Does a zapped friend's flicker read at a glance?
6. Signature weapons: does each character's weapon feel like them? Are any too strong (bajra point blank, Excalipurr's 55) or too annoying (snot, dizzy, smoke)?
7. Scope a throw over cover: does the arc make lobs easy without making them free?

## History
- 2026-12-17: criteria written.
- 2026-12-17: Zap-O-Matic criteria added.
- 2026-12-18: signature weapon criteria added.
- 2026-12-24: scope, arc and animation criteria added.
