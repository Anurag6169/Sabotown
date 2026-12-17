export * from './constants';
export * from './arena';
export * from './items';
export * from './physics';
export * from './placement';
export * from './trapLogic';
export * from './scoring';
export * from './sim';
export * from './movement';

/** Round phases (docs/features/round-flow/design.md). */
export type Phase = 'pick' | 'place' | 'fight' | 'score';
export * from './characters';
export * from './weapons';
