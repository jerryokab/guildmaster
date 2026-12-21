// Interfaces only. Gameplay and persistence rules begin in MS1.
export interface Clock { now(): Date }
export interface RandomSource { next(): number }

export const systemClock: Clock = { now: () => new Date() };
