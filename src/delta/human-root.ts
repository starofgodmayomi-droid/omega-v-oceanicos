import { FLIP_SWITCH, requireHumanAuthorization } from '../flip-switch.ts';

export interface HumanRootState {
  readonly layer: 'Δ';
  readonly name: 'HUMAN_ROOT';
  readonly flipSwitchDefault: false;
  readonly daemonAutoWrite: false;
  readonly motto: string;
}

export const HUMAN_ROOT_CONTRACT: HumanRootState = {
  layer: 'Δ',
  name: 'HUMAN_ROOT',
  flipSwitchDefault: FLIP_SWITCH,
  daemonAutoWrite: false,
  motto: 'Each step contains all steps. Every end is a new beginning. Every becoming is a returning.',
};

export function authorizeFiniteStep(stepName: string, humanApproved = false): true {
  return requireHumanAuthorization(stepName, humanApproved);
}
