export interface BrainEndpointStub {
  readonly layer: 'Ψ';
  readonly primaryPythonCompanion: 'http://127.0.0.1:8088';
  readonly secondaryOllama: 'http://127.0.0.1:11434';
  readonly liveStatus: 'UNVERIFIED_OPTIONAL';
}

export const BRAIN_ENDPOINT_STUB: BrainEndpointStub = {
  layer: 'Ψ',
  primaryPythonCompanion: 'http://127.0.0.1:8088',
  secondaryOllama: 'http://127.0.0.1:11434',
  liveStatus: 'UNVERIFIED_OPTIONAL',
};
