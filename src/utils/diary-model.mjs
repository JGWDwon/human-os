// Structured entries plus a legacy text projection for existing analysis engines.
export function diaryParts(log = {}) {
  log = log || {};
  const entries = Array.isArray(log.quickEntries) ? log.quickEntries.filter(e => e && typeof e.text === 'string').map(e => ({...e})) : [];
  if (typeof log.reflection === 'string') return {reflection:log.reflection,entries};
  const lines = String(log.diary || log.note || '').split('\n');
  // Remove only exact copies of already structured entries, one occurrence each.
  for (const e of entries) { const i=lines.indexOf(`[${e.time}] ${e.text}`); if(i>=0) lines.splice(i,1); }
  // Legacy unstructured text remains intact; do not fabricate creation timestamps.
  return {reflection:lines.join('\n').trim(),entries};
}
export function diaryPayload(reflection, entries) {
  const sorted=[...entries].sort((a,b)=>String(a.createdAt||'').localeCompare(String(b.createdAt||'')));
  const text=[reflection.trim(),...sorted.map(e=>`[${e.time || '시각 미상'}] ${e.text}`)].filter(Boolean).join('\n');
  return {reflection,quickEntries:sorted,diary:text,note:text};
}
export function updateDiaryEntry(entries,id,text,now) {
  return entries.map(e=>e.id===id?{...e,text,updatedAt:now}:e);
}
