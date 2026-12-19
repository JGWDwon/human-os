import { useCallback, useEffect, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { allowRecoveryNotifications } from './recoveryNotifications.js';
import { THOUGHT_OPEN_MESSAGE, cancelWebThoughtReminders, consumeThoughtRoute, listenForThoughtNotification,
  saveThoughtRemindersEnabled, syncThoughtReminders, thoughtRemindersEnabled } from './thoughtReminder.js';

export default function useThoughtReminders(setGuideOpen) {
  const [enabled,setEnabled] = useState(thoughtRemindersEnabled);
  const [result,setResult] = useState({permission:null,status:'checking'});
  const [requesting,setRequesting] = useState(false);
  const openGuide = useCallback(() => setGuideOpen(true),[setGuideOpen]);

  // Capacitor retains notification actions until the listener is registered, including cold starts.
  useEffect(() => {
    if (consumeThoughtRoute()) openGuide();
    const receive = event => { if (event.data?.type === THOUGHT_OPEN_MESSAGE) openGuide(); };
    navigator.serviceWorker?.addEventListener('message',receive);
    const nativeListener = Capacitor.isNativePlatform() ? listenForThoughtNotification(openGuide) : null;
    nativeListener?.catch(()=>{});
    return () => {
      navigator.serviceWorker?.removeEventListener('message',receive);
      nativeListener?.then(handle => handle.remove()).catch(()=>{});
    };
  },[openGuide]);

  const refresh = useCallback(async () => {
    try { setResult(await syncThoughtReminders(openGuide)); }
    catch { setResult(previous => ({...previous,status:'error'})); }
  },[openGuide]);

  useEffect(() => {
    const onVisible = () => { if (document.visibilityState === 'visible') void refresh(); };
    const onStorage = () => setEnabled(thoughtRemindersEnabled());
    const native = Capacitor.isNativePlatform();
    let midnight;
    const nextDay = () => {
      const date = new Date();
      date.setHours(24,0,0,250);
      midnight = setTimeout(() => { void refresh(); nextDay(); },+date-Date.now());
    };
    const interval = native ? null : setInterval(refresh,30_000);
    nextDay();
    void refresh();
    window.addEventListener('focus',refresh);
    window.addEventListener('storage',onStorage);
    document.addEventListener('visibilitychange',onVisible);
    return () => {
      clearTimeout(midnight);
      clearInterval(interval);
      window.removeEventListener('focus',refresh);
      window.removeEventListener('storage',onStorage);
      document.removeEventListener('visibilitychange',onVisible);
    };
  },[enabled,refresh]);

  const toggle = next => {
    try {
      saveThoughtRemindersEnabled(next);
      setEnabled(next);
      if (!next && !Capacitor.isNativePlatform()) void cancelWebThoughtReminders().catch(()=>{});
    } catch { setResult(previous => ({...previous,status:'error'})); }
  };
  const allow = async () => {
    setRequesting(true);
    try { await allowRecoveryNotifications(); await refresh(); }
    catch { setResult(previous => ({...previous,status:'error'})); }
    finally { setRequesting(false); }
  };
  return {enabled, ...result, requesting, toggle, allow};
}
