import { useEffect, useRef } from 'react';
import { Compass, ArrowRight, X } from 'lucide-react';
import QuickDiaryComposer from './QuickDiaryComposer';

const responses = [
  ['더 좋은 공부법이 떠오른다', '새로운 방법을 탐색한다', '풀던 문제를 마치고 나중에 검토한다.'],
  ['현재 방법이 틀린 것 같다', '계획을 변경한다', '충분히 실행했는지 먼저 확인한다.'],
  ['시간을 낭비하는 것 같다', '효율성을 계속 고민한다', '실제 결과를 확인할 때까지 판단을 보류한다.'],
  ['합격할 수 있을지 불안하다', '합격 가능성을 계속 예측한다', '합격 여부보다 오늘의 학습에 집중한다.'],
  ['AI 발전으로 미래가 불안하다', '수험생활의 의미를 재검토한다', '진로 판단과 오늘의 공부를 분리한다.'],
  ['계획대로 하지 못했다', '계획 전체를 포기한다', '지금 가능한 행동 하나부터 재개한다.'],
  ['확신이 들지 않는다', '확신이 생길 때까지 미룬다', '확신이 없는 상태에서 작은 행동을 시작한다.'],
  ['불안한 생각이 반복된다', '생각을 없애려고 애쓴다', '생각은 허용하되 행동은 유지한다.'],
];

export function ActionPrinciple({ onOpen }) {
  return (
    <section className="hos-action-principle" aria-labelledby="hos-action-principle-title">
      <div className="hos-principle-heading">
        <span>행동 원칙</span>
        <h2 id="hos-action-principle-title">확신이 없어도 시작할 수 있다.</h2>
      </div>
      <p className="hos-principle-copy">
        <span>생각만으로는 알 수 없는 답이 있다.</span>
        <strong>행동하고, 결과를 확인하고, 그때 판단하자.</strong>
        <span>충분히 해보지 않고 내린 결론은 판단이 아니라 예상일 뿐이다.</span>
      </p>
      <button type="button" className="btn btn-secondary hos-principle-button" aria-haspopup="dialog" onClick={onOpen}>
        <Compass size={19} aria-hidden="true" /> 생각이 많아질 때 <ArrowRight size={17} aria-hidden="true" />
      </button>
    </section>
  );
}

export function ThoughtGuide({ onClose, reminders }) {
  const dialog = useRef(null);

  useEffect(() => {
    const node = dialog.current;
    if (!node.open) node.showModal();
    return () => { if (node.open) node.close(); };
  }, []);

  function dismiss() {
    dialog.current?.close();
    onClose();
  }

  return (
    <dialog ref={dialog} className="hos-thought-dialog" aria-labelledby="hos-thought-title"
      onCancel={event => { event.preventDefault(); dismiss(); }}>
      <header className="hos-thought-header">
        <div>
          <h2 id="hos-thought-title"><Compass size={23} aria-hidden="true" /> 불확실성 대응 가이드</h2>
          <p>생각에서 행동으로 돌아올 수 있도록 돕는 가이드예요.</p>
        </div>
        <button type="button" className="btn btn-secondary" aria-label="대응 가이드 닫기" onClick={dismiss}><X size={21} aria-hidden="true" /></button>
      </header>
      <div className="hos-thought-body">
        <table className="hos-thought-table">
          <colgroup><col className="hos-thought-situation-col"/><col className="hos-thought-reaction-col"/><col/></colgroup>
          <thead><tr><th scope="col">상황</th><th scope="col">기존 반응</th><th scope="col">연습할 반응</th></tr></thead>
          <tbody>
            {responses.map(([situation, reaction, practice]) => (
              <tr key={situation}>
                <th scope="row">{situation}</th>
                <td><span className="hos-thought-mobile-label">기존 반응</span>{reaction}</td>
                <td className="hos-thought-practice"><span className="hos-thought-mobile-label">연습할 반응</span>{practice}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="hos-thought-reflection">
        <section className="hos-thought-questions" aria-labelledby="hos-thought-questions-title">
          <h3 id="hos-thought-questions-title">지금 스스로에게 물어볼 세 가지</h3>
          <ul>
            <li>지금 해결해야 할 실제 문제인가, 아직 일어나지 않은 일에 대한 예상인가?</li>
            <li>충분히 실행한 뒤 내린 판단인가?</li>
            <li>지금 당장 할 수 있는 가장 작은 행동은 무엇인가?</li>
          </ul>
          <p><strong>판단할 시점</strong> 공부법이나 계획에 관한 판단은 학습을 마친 뒤 또는 주간 분석 때 검토해요.</p>
        </section>
          <section className="hos-diary-quick-column hos-thought-diary" aria-label="오늘 한 줄 기록">
            <QuickDiaryComposer />
          </section>
        </div>
      </div>
      <footer className="hos-thought-footer">
        <div className="hos-thought-reminder-controls">
          <label><input type="checkbox" checked={reminders.enabled} onChange={event => reminders.toggle(event.target.checked)} /> 하루 2회 불규칙 알림</label>
          {reminders.enabled && <div className="hos-thought-reminder-notice">
            <span>오전 9~12시 · 오후 2~8시</span>
            {reminders.permission && !['granted','unavailable'].includes(reminders.permission) &&
              <button type="button" className="btn btn-secondary" disabled={reminders.requesting} onClick={reminders.allow}>기기 알림 허용</button>}
            {reminders.permission === 'unavailable' && <span>이 브라우저에서는 기기 알림을 사용할 수 없어요.</span>}
            {reminders.status === 'error' && <span>알림 설정을 확인해 주세요.</span>}
          </div>}
        </div>
        <button type="button" className="btn btn-primary" onClick={dismiss}>공부로 돌아가기 <ArrowRight size={17} aria-hidden="true" /></button>
      </footer>
    </dialog>
  );
}
