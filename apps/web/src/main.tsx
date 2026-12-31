import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.tsx';
import { FrontierObsidianSurface } from './components/FrontierObsidianSurface.tsx';
import { OneUIMirrorPortal } from './components/OneUIMirrorPortal.tsx';
import { StandaloneVerifier } from './StandaloneVerifier.tsx';
import './App.css';
import './tokens.css';
import './verifier.css';

const pathname = window.location.pathname;
const params = new URLSearchParams(window.location.search);
const isVerifierRoute = pathname === '/verify' || pathname === '/verifier';
const isFrontierRoute = pathname === '/frontier' || params.get('frontier') === '1';
const isOneUiRoute = pathname === '/oneui' || params.get('oneui') === '1';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    {isVerifierRoute ? (
      <StandaloneVerifier onBack={() => { window.location.href = '/'; }} />
    ) : isFrontierRoute ? (
      <FrontierObsidianSurface onExitFrontier={() => { window.location.href = '/'; }} />
    ) : isOneUiRoute ? (
      <OneUIMirrorPortal
        onExitClassic={() => { window.location.href = '/'; }}
        onOpenFrontier={() => { window.location.href = '/?frontier=1'; }}
      />
    ) : (
      <App />
    )}
  </React.StrictMode>
);
