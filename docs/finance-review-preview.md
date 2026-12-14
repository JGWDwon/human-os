# 재무 전용 복습 개발본

운영 기준은 main 4e5be75 및 gh-pages feac07e다. 로컬 브랜치 develop-finance-linked-timers에서 개발했다. 운영 게시와 기존 학습 데이터 변경은 수행하지 않았다.

## 미리보기

ZIP을 풀고 Node.js 22 이상이 설치된 Windows에서 Start-Finance-Preview.cmd를 실행한다. 창을 열어 둔 상태에서 http://127.0.0.1:42924/ 에 접속한다. 일반 터미널에서는 프로젝트 폴더에서 `node scripts/serve-finance.cjs`를 실행해도 된다. ZIP의 preview-web 폴더는 사전 빌드되어 패키지 설치와 인터넷 연결 없이 실행된다. 포트가 사용 중이면 실행 중인 미리보기의 URL을 먼저 확인한다.

재무 2-3의 Day 7이 처음 열린다. Day 1과 Day 4는 확정된 예시, Day 7은 재평가모형 보류 및 전환사채 진행 예시다. 테스트 기록은 브라우저의 로컬 주소에 저장된다. 빈 데이터로 직접 등록을 시험하려면 다른 브라우저 프로필에서 `http://127.0.0.1:42924/?finance-empty=1`을 사용한다.

나의 공부방 → 복습·자습 → 재무 → 집중 시작에서 에빙하우스 주간 일정이 열린다. 재무 과목으로 바로 필터되며, 이전·다음 주에서 등록된 회차를 고른다. 재무 복습 화면의 시작 버튼이 두 타이머를 같은 시각에 시작한다. 뽀모도로가 끝나면 재무 잔여 시간이 저장된다. 다음 회차를 새로 시작하거나 같은 회차를 이어갈 때는 전용 화면에서 다시 시작을 누른다. 뽀모도로의 설정 시간과 재무 잔여 시간 중 짧은 쪽을 집중 세션의 길이로 사용한다. 초기화는 해당 회차의 남은 제한 시간을 복원하고 누적 집중 및 마킹을 보존한다. 실행 중 내보낸 백업의 세션은 복원 시 일시정지 상태로 시작한다.

## 재빌드와 검사

Node.js 22 이상에서 `npm ci`로 잠금 파일에 맞춰 의존성을 설치한다. 미리보기 빌드에는 `VITE_FINANCE_LOCAL_PREVIEW=1` 및 `VITE_HUMANOS_RELAY_ENABLED=0`을 적용한 후 `npm run build -- --outDir .preview-finance`를 실행한다. 동봉된 미리보기 폴더보다 새 빌드를 먼저 쓰려면 패키지의 preview-web 폴더를 별도 위치에 옮긴다. 운영용 산출물 검증에서는 미리보기 플래그를 끄고 기존 릴레이 플래그를 사용했다.

- `node --experimental-vm-modules --test scripts/test*.mjs`
- `node scripts/verify_record_coverage.mjs`
- `node scripts/verify_anti_escape.cjs`
