import { StrictMode, lazy, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import { parseBridgeConfig } from './utils/relayCodec.mjs'

const relayRequested = new URLSearchParams(location.search).get('pc-relay') === '1';
let content = <App />;
if (relayRequested) {
  let config = null, error = '';
  try { config = parseBridgeConfig(location.href); } catch (e) { error = e.message; }
  // One-time capability is never persisted or placed in a query string.
  history.replaceState(null, '', location.pathname + location.search);
  if (import.meta.env.VITE_HUMANOS_RELAY_ENABLED !== '1') error = 'PC 연동 후보가 아직 활성화되지 않았습니다.';
  const PCRelay = lazy(() => import('./components/PCRelay.jsx'));
  content = error || !config ? <main className="app-container"><h1>PC 연결 불가</h1><p>{error || 'Desktop에서 연결을 다시 시작하세요.'}</p></main> : <Suspense fallback={<p>PC 연결 준비 중…</p>}><PCRelay config={config} /></Suspense>;
}
createRoot(document.getElementById('root')).render(<StrictMode>{content}</StrictMode>);

// Register Service Worker for mobile push notifications & auto-update
if (!relayRequested && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    const swUrl = `${import.meta.env.BASE_URL}sw.js`;
    navigator.serviceWorker.register(swUrl).then(reg => {
      // Force checking for updated SW on every app launch
      reg.update();
    }).catch(err => {
      console.log('SW registration failed: ', err);
    });
  });
}
