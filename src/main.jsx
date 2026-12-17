import { Component, StrictMode, lazy, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import baseStyles from './index.css?inline'
import appStyles from './stage6.css?inline'
import financeStyles from './finance-review.css?inline'
import recoveryStyles from './recovery.css?inline'
import App from './App.jsx'
import { seedFinanceDemo } from './utils/financeDemo'

seedFinanceDemo();
import { parseBridgeConfig } from './utils/relayCodec.mjs'

// Keep the WebView UI and its styles in the same versioned bundle.
const styles = document.createElement('style');
styles.textContent = [baseStyles, appStyles, financeStyles, recoveryStyles].join('\n');
document.head.appendChild(styles);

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
class StartupBoundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    if (!this.state.failed) return this.props.children;
    return <main className="app-container" role="alert">
      <h1>화면을 열 수 없습니다</h1>
      <p>학습 기록을 보호하려면 사이트 데이터를 삭제하지 마세요.</p>
      <button className="btn btn-secondary" onClick={() => location.replace(location.pathname + '?retry=' + Date.now())}>첫 화면 다시 열기</button>
    </main>;
  }
}
createRoot(document.getElementById('root')).render(<StrictMode><StartupBoundary>{content}</StartupBoundary></StrictMode>);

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
