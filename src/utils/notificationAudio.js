// The web bundle and Android raw resource contain the same supplied chime.
export const NATIVE_CHIME = 'bell2';
export const CHIME_URL = new URL('../assets/bell2.mp3', import.meta.url).href;

let audioContext;
let decoded;
let loading;
let lastPlayedAt = -Infinity;
let playing = false;

export async function prepareNotificationAudio(context) {
  if (context) audioContext = context;
  if (!audioContext || decoded) return;
  if (!loading) {
    loading = (async () => {
      const response = await fetch(CHIME_URL);
      if (!response.ok) throw new Error('Notification audio unavailable');
      decoded = await audioContext.decodeAudioData(await response.arrayBuffer());
    })().catch(error => {
      console.warn('Notification audio preload failed:',error);
    }).finally(() => { loading = null; });
  }
  await loading;
}

export async function playNotificationAudio(context) {
  if (import.meta.env?.VITE_FINANCE_LOCAL_PREVIEW === '1' &&
      typeof location !== 'undefined' && ['localhost','127.0.0.1'].includes(location.hostname)) return;
  const now = Date.now();
  if (playing || now - lastPlayedAt < 2500) return;
  playing = true;
  lastPlayedAt = now;
  if (context) audioContext = context;
  try {
    const audio = new Audio(CHIME_URL);
    audio.volume = 1;
    audio.addEventListener('ended',()=>{ playing = false; },{once:true});
    await audio.play();
    audio.addEventListener('error',()=>{ playing = false; },{once:true});
    return; // Never start the Web Audio fallback after successful playback.
  } catch {
    // Some WebViews only allow the audio context unlocked by the user's gesture.
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!audioContext && AudioContext) audioContext = new AudioContext();
      if (audioContext?.state === 'suspended') await audioContext.resume();
      await prepareNotificationAudio();
      if (decoded && audioContext) {
        const source = audioContext.createBufferSource();
        source.buffer = decoded;
        source.connect(audioContext.destination);
        source.onended = ()=>{ playing = false; };
        source.start(0);
        return;
      }
    } catch (fallbackError) {
      console.warn('Notification audio failed:',fallbackError);
    }
    playing = false;
  }
}
