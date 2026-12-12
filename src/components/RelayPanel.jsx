import {useEffect,useState,useRef} from 'react';
import { storage } from '../utils/storage';
import {backupCounts} from '../utils/relayCodec.mjs';
import * as cloud from '../utils/relayCloud';
const dateText=s=>s?new Date(s).toLocaleString('ko-KR',{timeZone:'Asia/Seoul'}):'없음';
function Note({note,label}){return <section className="hos-relay-note" style={{marginTop:'0.75rem',padding:'0.8rem',background:'var(--hos-subtle)',borderRadius:8}}><strong>{label}</strong>{note?<><div style={{fontSize:'0.8rem',opacity:.8}}>{note.kind==='analysis'?`${note.start} ~ ${note.end} · 검토한 공유본`:note.releaseVersion+' · 사용자가 완료 확인'} · {dateText(note.createdAt)}</div><p style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere',maxHeight:'28rem',overflow:'auto'}}>{note.text}</p></>:<p>저장된 공유 내용 없음</p>}</section>}
export default function RelayPanel({openRequest=0}){
  const detailsRef=useRef(null);
  useEffect(()=>{if(openRequest && detailsRef.current) detailsRef.current.open=true;},[openRequest]);
  const [user,setUser]=useState(null),[ready,setReady]=useState(false),[busy,setBusy]=useState(false),[status,setStatus]=useState(''),[meta,setMeta]=useState(null),[notes,setNotes]=useState(null);
  const gate=useRef(false),epoch=useRef(0),current=useRef(null);
  useEffect(()=>{return cloud.watchAccount(u=>{epoch.current++;current.current=u;setUser(u);setReady(true);setMeta(null);setNotes(null);setStatus('');});},[]);
  async function action(fn){if(gate.current)return;gate.current=true;setBusy(true);setStatus('');const e=epoch.current;try{await fn(e);}catch(err){if(e===epoch.current)setStatus(cloud.safeError(err));}finally{gate.current=false;setBusy(false);}}
  async function refresh(e,u){const [m,a,r]=await Promise.all([cloud.readSnapshotMeta(u),cloud.readNote(u,'analysis'),cloud.readNote(u,'release')]);if(epoch.current===e){setMeta(m);setNotes({analysis:a,release:r});setStatus('서버에서 확인했습니다.');}}
  useEffect(()=>{if(!user)return;let active=true;const u=user,e=epoch.current;Promise.all([cloud.readSnapshotMeta(u),cloud.readNote(u,'analysis'),cloud.readNote(u,'release')]).then(([m,a,r])=>{if(active&&e===epoch.current&&!gate.current){setMeta(m);setNotes({analysis:a,release:r});}}).catch(err=>{if(active&&e===epoch.current&&!gate.current)setStatus(cloud.safeError(err));});return()=>{active=false;};},[user]);
  return <details ref={detailsRef} className="glass-panel" style={{padding:'0.85rem',marginBottom:'1rem',border:'1px solid rgba(56,189,248,.3)'}}><summary style={{cursor:'pointer',fontWeight:700}}>PC 연결 · 코칭 결과 및 개발 완료 알림 {notes?.analysis||notes?.release?'(공유 내용 있음)':''}</summary>
    <p style={{fontSize:'0.85rem'}}>두 프로그램은 독립적으로 유지합니다. 전송 버튼을 누를 때만 현재 기기의 백업 사본을 Firebase에 저장하며, 원본 학습기록을 수정하지 않습니다.</p>
    {!ready?<p>계정 확인 중…</p>:!user?<button type="button" className="btn btn-primary" disabled={busy} onClick={()=>action(()=>cloud.signIn())}>Google 계정 연결</button>:<><p style={{overflowWrap:'anywhere',fontSize:'0.85rem'}}>연결 계정: {user.email}</p><div style={{display:'flex',gap:'0.5rem',flexWrap:'wrap'}}><button type="button" className="btn btn-primary" disabled={busy} onClick={()=>action(async e=>{const u=current.current;const backup=storage.getAllData(),counts=backupCounts(backup);if(!Object.values(counts).some(x=>x>0))throw Error('전송할 학습기록이 확인되지 않습니다. 갤럭시탭에서 실행하세요.');const prepared=await cloud.prepareSnapshot(backup);if(e!==epoch.current)return;if(!window.confirm(`${u.email}\n이 기기의 백업 사본(${prepared.meta.rawBytes.toLocaleString()} bytes)을 PC 연동용으로 전송할까요? 학습일지 및 생활기록도 포함됩니다. 기존 전송용 사본만 대체하고 원본은 변경하지 않습니다.\n공부 세션 ${counts.studySessions}개 항목 · 강의 ${counts.lectures}개 항목 · 일일기록 ${counts.dailyLogs}개 항목`))return;const saved=await cloud.sendSnapshot(u,prepared);if(e===epoch.current){setMeta(saved);setStatus('PC 연동용 기록 전송 확인. PC에서 최신 기록 불러오기를 실행하세요.');}})}>PC에 학습기록 보내기</button>
    <button type="button" className="btn btn-secondary" disabled={busy} onClick={()=>action(e=>refresh(e,current.current))}>결과 및 알림 새로고침</button>
    <button type="button" className="btn btn-secondary" disabled={busy} onClick={()=>action(()=>cloud.signOutAccount())}>연결 해제</button></div>
    <p style={{fontSize:'0.8rem'}}>마지막 전송용 사본: {dateText(meta?.createdAt)} {meta?`(${meta.rawBytes.toLocaleString()} bytes)`:''}</p>
    {meta&&<button type="button" className="btn btn-secondary" disabled={busy} onClick={()=>action(async e=>{if(!window.confirm('Firebase 전송용 학습기록 사본만 삭제할까요? 학습기록 원본과 코칭 결과는 유지됩니다. 다시 불러오려면 새 사본을 전송하세요.'))return;await cloud.removeSnapshot(current.current);if(e===epoch.current){setMeta(null);setStatus('전송용 사본 삭제 확인.');}})}>전송용 사본 삭제</button>}
    {notes&&<div className="hos-relay-notes"><Note note={notes.analysis} label="최신 AI 분석 결과"/><Note note={notes.release} label="최신 개발 완료 알림"/></div>}
    </>}
    <p role="status" style={{fontSize:'0.85rem'}}>{busy?'서버 확인 중… ':''}{status}</p><small>실시간 동기화 또는 백그라운드 푸시가 아닙니다. 전체 리포트와 코치 기억은 PC에 남습니다.</small>
  </details>;
}
