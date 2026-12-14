import { storage } from './storage';
import { newPattern, newRound, updateFinance } from './financeReview.mjs';

const localPreview = import.meta.env.VITE_FINANCE_LOCAL_PREVIEW === '1' &&
  ['localhost','127.0.0.1'].includes(location.hostname);
const previewKey = 'human_os_finance_preview_lecture';
export function demoTarget() {
  if (!localPreview || new URLSearchParams(location.search).has('finance-empty')) return null;
  const lecture = storage.getLectures().find(item => item.id === localStorage.getItem(previewKey));
  const review = lecture?.reviews.find(item => item.dayOffset === 7);
  return review ? {lectureId:lecture.id, reviewId:review.id} : null;
}
export function seedFinanceDemo() {
  if (!localPreview || demoTarget() || new URLSearchParams(location.search).has('finance-empty')) return;
  storage.addSubject('재무');
  const lecture = storage.addLecture('재무','재무 2-3');
  updateFinance(lecture, item => {
    const asset = newPattern('Ch.02 유형자산','09','재평가모형');
    const bond = newPattern('Ch.06 복합금융상품','25','전환사채');
    Object.assign(asset,{held:true, objective:'진행 중', objectivePassed:true});
    Object.assign(bond,{objective:'진행 중', objectivePassed:true});
    item.patterns.push(asset,bond);
    item.progress.objective='진행 중';
    for (const review of lecture.reviews.filter(r => r.dayOffset <= 7)) {
      const round = item.rounds[review.id] = newRound(review.dayOffset);
      round.marks[asset.id] = review.dayOffset === 7 ? ['△','○'] : ['○','○'];
      round.marks[bond.id] = review.dayOffset === 1 ? ['△','○'] : ['○','○'];
      if (review.dayOffset <= 4) {
        round.completedAt = new Date().toISOString();
        round.timer.status = 'finished';
      }
    }
    return item;
  });
  localStorage.setItem(previewKey,lecture.id);
}
