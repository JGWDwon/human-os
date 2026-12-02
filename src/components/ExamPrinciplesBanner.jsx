import React from 'react';

export default function ExamPrinciplesBanner() {
  const steps = [
    '① 셈회 강의(일부 남김)',
    '② 운동·식사',
    '③ 셈회 잔여 강의',
    '④ 셈회 1일차(2h 컷)',
    '⑤ 세법학 강의',
    '⑥ 세법학 1일차(20m 컷)',
    '⑦ 셈회 4·7·14·30',
    '⑧ 세법학 4·7·14·30',
    '⑨ 행소'
  ];

  return (
    <div style={{
      margin: '0.25rem 0 0.55rem 0',
      padding: '0.55rem 0.9rem',
      borderRadius: '10px',
      background: 'linear-gradient(90deg, rgba(56, 189, 248, 0.08) 0%, rgba(139, 92, 246, 0.08) 100%)',
      border: '1px solid rgba(56, 189, 248, 0.22)',
      display: 'flex',
      alignItems: 'center',
      flexWrap: 'wrap',
      gap: '0.35rem 0.45rem',
      fontSize: '0.76rem',
      color: '#e2e8f0',
      lineHeight: 1.5,
      boxShadow: '0 2px 6px rgba(0, 0, 0, 0.15)'
    }}>
      <div style={{
        display: 'flex',
        alignItems: 'center',
        gap: '0.3rem',
        color: '#38bdf8',
        fontWeight: 'bold',
        flexShrink: 0,
        fontSize: '0.78rem',
        marginRight: '0.2rem'
      }}>
        <span style={{ fontSize: '0.95rem' }}>🧭</span>
        <span style={{ whiteSpace: 'nowrap' }}>오늘 루틴</span>
        <span style={{ opacity: 0.35, marginLeft: '0.15rem' }}>|</span>
      </div>

      {steps.map((step, idx) => (
        <React.Fragment key={step}>
          <span style={{
            color: '#f1f5f9',
            fontWeight: 600,
            background: 'rgba(255, 255, 255, 0.05)',
            border: '1px solid rgba(255, 255, 255, 0.1)',
            padding: '0.12rem 0.45rem',
            borderRadius: '6px',
            whiteSpace: 'nowrap'
          }}>
            {step}
          </span>
          {idx < steps.length - 1 && (
            <span style={{ color: '#38bdf8', fontWeight: 'bold', fontSize: '0.74rem' }}>➔</span>
          )}
        </React.Fragment>
      ))}
    </div>
  );
}
