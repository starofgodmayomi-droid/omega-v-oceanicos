import { WATER_SPIRAL_STAGES } from './water.ts';

export interface MirrorSnapshotSpec {
  readonly title: string;
  readonly heroAsset: '/Glober/hero.jpg';
  readonly fallbackHeroAsset: '/hero.jpg';
  readonly spiralLaw: string;
  readonly stages: typeof WATER_SPIRAL_STAGES;
}

export const MIRROR_SURFACE_SPEC: MirrorSnapshotSpec = {
  title: 'AVRØ HOUSE × OCEANICOS — GLOBER FULL STACK OS',
  heroAsset: '/Glober/hero.jpg',
  fallbackHeroAsset: '/hero.jpg',
  spiralLaw: 'Each step contains all steps. Every end is a new beginning. Every becoming is a returning.',
  stages: WATER_SPIRAL_STAGES,
};
