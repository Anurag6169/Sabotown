# Wacky weapons: testing

**Updated:** 2026-12-17 · [Design](design.md) · [Implementation](implementation.md)

## Acceptance criteria
- [x] A loadout can change in the lobby, between rounds and while dead, but not while alive in a fight; unknown guns are refused; respawning refills the new gun's magazine. *(`server/src/match.test.ts` › a loadout can change)*
- [x] Eggs arc so they land on the aim point, rise above the straight line, hit a player in the way but never their owner, stop at walls and pop after their lifetime. *(`shared/src/weapons.test.ts` › eggs)*
- [x] Splash is strongest at the centre and zero outside the radius. *(`shared/src/weapons.test.ts` › weapons)*
- [x] A Clucker egg is not instant, hits for direct damage with knockback and uses up ammo; an egg on the floor beside a player splashes them, and the kill reads "egged". *(`server/src/match.test.ts` › the chicken gun lobs an egg; an egg on the floor)*
- [x] In two browsers, picking the Clucker in the lobby and firing at the friend hurts them and yolks their screen. *(`e2e/online.spec.ts` › the chicken gun lobs an egg)*
- [ ] Floor splats hatch a chick; the Clucker model shows in players' hands. *(not proven: checked by eye from screenshots on 2026-12-17)*

## Playtest checks
1. Pick the Clucker, lob eggs over a wall at a friend: does the arc feel readable?
2. Fire at a friend's feet point blank: does the splash on you feel fair or funny?
3. Clucker vs Blaster: who wins more? Is the yolk annoying in a good way?

## History
- 2026-12-17: criteria written.
