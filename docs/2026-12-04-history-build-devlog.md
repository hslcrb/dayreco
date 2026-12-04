# 2026-12-04 — 통합 개발 기록 구축 개발기

## 원본과 결정

원본 main `ab1052b9be09283d85f7e3537cedd468c474dcb6`, 2026-11-21의 도달 가능한 main 커밋 목록 24개 조회. 원본 README, package.json, tsconfig, scripts/build.mts, site/index.html, site/styles.css, site/_headers, src/app.mts, storage.mts, checkpoint.mts, captions.mts, format.mts를 읽고 초기 녹음·전사·TypeScript 전환의 주요 패치 일부를 검토했다. 전체 부모별 diff, 과거 시각 자료와 PR 외 협업 자료는 아직 미완료다.

원래 제품은 React가 아닌 정적 HTML + TypeScript/esbuild이다. 따라서 새로운 클라이언트 런타임 없이 제한된 Markdown 구조를 읽는 `scripts/history-core.mjs`, TSX 컴파일 및 정적 HTML을 만드는 `scripts/build-history.mjs`, `docs/generated/history.tsx`, `site/history/index.html`을 추가했다. `npm run build:history` 및 `npm run check:history`를 기존 build/check에 연결했다. 본문은 `docs/INTEGRATED-HISTORY.md`만 편집한다. 기존 녹음 소스·번들·보호 헤더를 수정하지 않았다. 공개 문서에는 원본 공개 GitHub 링크만 인용한다.

## 실제 검증 / 한계

- Connector에서 실제 원천을 parse하여 7개 절 / 21개 언어 본문 / 7개 근거를 생성했다. 언어 누락, 잘못된 근거 ID, raw HTML 입력 3개는 예외 처리되었다. TSX/HTML을 생성하고 브랜치에 저장했다.
- sandbox `git clone https://github.com/hslcrb/dayreco.git source`: exit 128, `fatal: unable to access 'https://github.com/hslcrb/dayreco.git/': Could not resolve host: github.com`. Node v22.16.0 / npm 10.9.2 / global tsc 5.8.3; 원본은 Node >=24, TS 5.9.3, esbuild 0.28.2를 요구한다.
- 동일 Git blob의 generator 파일을 로컬에 복원했다: core `c1060c397efd2bd2787ea21b806a97e1e4d1eece`, build `90497f13f9ce3f290fe54d4a2591ae6377a13e28`. 작은 삼언어 fixture에서 `node scripts/build-history.mjs` exit 0 (`History TSX and HTML generated`), `node scripts/build-history.mjs --check` exit 0 (`History artifacts match`). 이는 실제 TSX 컴파일 및 HTML 생성 시험이지만 전체 원본 checkout/npm ci/product build 성공이 아니다.
- 제품 기능의 권한, 녹음, 저장, 복구, 브라우저 호환성은 실제 제품 전체 실행 전까지 PASS하지 않는다. 사용자 녹음이나 음성팩을 수집·전송하지 않는다. Node 계약을 충족한 환경에서 full build/check 및 합성 오디오 브라우저 테스트 필요.

## 재개

원천의 전체 내용을 동일 blob으로 로컬에 복원해 출력 SHA를 비교하고, 역사 조사 24개 커밋의 각 부모별 patch, 다른 refs/tags/releases/PR/issue를 완료한다. 새 문서 디자인은 원본의 흑백과 포커스 토큰을 재사용했으나 실제 화면 접근성 및 장시간 녹음 검증은 미완료다. 운영 배포와 병합은 하지 않았다.
