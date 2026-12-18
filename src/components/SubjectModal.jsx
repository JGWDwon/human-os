import { useState, useEffect } from 'react';
import { ArrowDown, ArrowUp, BookOpen, Plus, X } from 'lucide-react';
import { storage, getSubjectColor } from '../utils/storage';

export default function SubjectModal({ isOpen, onClose }) {
  const [subjects, setSubjects] = useState([]);
  const [colors, setColors] = useState({});
  const [newSubjectInput, setNewSubjectInput] = useState('');

  useEffect(() => {
    if (isOpen) {
      setSubjects(storage.getSubjects());
      setColors(storage.getSubjectColors());
      setNewSubjectInput('');
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleAdd = (e) => {
    e?.preventDefault();
    const trimmed = newSubjectInput.trim();
    if (!trimmed) return;
    if (subjects.includes(trimmed)) {
      alert('이미 등록된 과목입니다.');
      return;
    }
    const updated = [...subjects, trimmed];
    storage.saveSubjects(updated);
    setSubjects(updated);
    setNewSubjectInput('');
  };

  const handleDelete = (name) => {
    if (subjects.length <= 1) {
      alert('최소 1개 이상의 과목이 필요합니다.');
      return;
    }
    const updated = subjects.filter(s => s !== name);
    storage.saveSubjects(updated);
    setSubjects(updated);
  };

  const handleColor = (subject, color) => {
    if (storage.saveSubjectColor(subject, color)) setColors(storage.getSubjectColors());
  };

  return (
    <div style={{
      position: 'fixed', inset: 0,
      background: 'rgba(10,16,25,.68)', backdropFilter: 'blur(5px)',
      display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 10001, padding: '1rem'
    }}>
      <div className="glass-panel animate-fade-in hos-dialog" role="dialog" aria-modal="true" aria-labelledby="hos-subject-title" style={{
        maxHeight: '88dvh', overflowY: 'auto', maxWidth: '550px', width: '100%', background: "var(--hos-subtle)", border: '1px solid #38bdf8',
        borderRadius: '16px', padding: '1rem', boxShadow: "none"
      }}>
        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
          <h3 id="hos-subject-title" style={{ margin: 0, fontSize: '1.15rem', color: "var(--hos-blue)", display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
            <BookOpen size={20} /> 공부 과목 등록 및 관리
          </h3>
          <button type="button" aria-label="과목 관리 닫기" onClick={onClose} className="btn btn-secondary" style={{ padding: '0.25rem 0.5rem' }}>
            <X size={16} />
          </button>
        </div>

        {/* Current Subjects List */}
        <div style={{ marginBottom: '1.25rem' }}>
          <label style={{ display: 'block', fontSize: "0.875rem", color: "var(--text-muted)", marginBottom: '0.4rem', fontWeight: 'bold' }}>
            등록된 과목 목록 ({subjects.length}개)
          </label>
          <div className="hos-subject-color-list">
            {subjects.map((subject, index) => {
              const color = getSubjectColor(subject, subjects);
              const custom = Object.hasOwn(colors, subject);
              return (
                <div key={subject} className="hos-subject-color-row">
                  <strong>{subject}</strong>
                  <div className="hos-subject-order-controls">
                    <button type="button" className="btn btn-secondary" title="위로 이동" aria-label={subject + ' 위로 이동'}
                      disabled={index === 0} onClick={() => setSubjects(storage.moveSubject(subject, -1))}><ArrowUp size={18} aria-hidden="true" /></button>
                    <button type="button" className="btn btn-secondary" title="아래로 이동" aria-label={subject + ' 아래로 이동'}
                      disabled={index === subjects.length - 1} onClick={() => setSubjects(storage.moveSubject(subject, 1))}><ArrowDown size={18} aria-hidden="true" /></button>
                  </div>
                  <input type="color" title={subject + ' 색상 선택'} aria-label={subject + ' 색상 선택'}
                    value={color} onChange={event => handleColor(subject,event.target.value)} />
                  <button type="button" className="btn btn-secondary" disabled={!custom}
                    aria-label={subject + ' 기본 색상으로'} onClick={() => handleColor(subject,null)}>기본색</button>
                  <button type="button" className="btn btn-secondary" aria-label={subject + ' 삭제'}
                    onClick={() => handleDelete(subject)}><X size={16} aria-hidden="true" /></button>
                </div>
              );
            })}
          </div>
        </div>

        {/* Add New Subject Form */}
        <form onSubmit={handleAdd} style={{ display: 'flex', gap: '0.5rem', marginBottom: '1.25rem' }}>
          <input
            type="text"
            placeholder="새 과목명 입력 (예: 세법, 회계학)"
            value={newSubjectInput}
            onChange={(e) => setNewSubjectInput(e.target.value)}
            style={{
              flex: 1, minWidth: 0,
              padding: '0.5rem 0.75rem',
              background: "var(--hos-subtle)",
              color: "var(--text-primary)",
              border: "1px solid var(--panel-border)",
              borderRadius: '8px',
              fontSize: '0.85rem'
            }}
          />
          <button
            type="submit"
            className="btn btn-primary"
            style={{ padding: '0.5rem 0.9rem', fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: '0.3rem' }}
          >
            <Plus size={16} /> 과목 추가
          </button>
        </form>

        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <button
            type="button"
            onClick={onClose}
            className="btn btn-secondary"
            style={{ padding: '0.45rem 1.25rem', fontSize: '0.85rem' }}
          >
            완료
          </button>
        </div>
      </div>
    </div>
  );
}
