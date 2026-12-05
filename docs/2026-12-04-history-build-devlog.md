# 2026-12-04 · 통합 개발 기록 구축 개발기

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

## 후속 실측 · 동일 blob 문서 빌드와 제한된 브라우저 시험

- 원천 MD blob b50523506b5d37aece6bb20f23170dc820b46723을 로컬로 복원하여 GitHub 원본과 일치 확인. `node scripts/build-history.mjs` 및 `node scripts/build-history.mjs --check` 모두 exit 0. TSX 7f3b63555c3492ff0e6afbb8d05d97d87f7e3b32, HTML a4ba5b2fd56fe2a2dc23092fde10dfaf4933aeca로 원격 산출물과 동일. 이는 전체 MD의 실제 컴파일이며, Node 22/global TS 5.8.3 환경의 문서 한정 빌드다.
- Fixture MD 수정 후 `--check` exit 1 (`History output drift: docs/generated/history.tsx`); 재생성 exit 0, HTML의 수정 문장 확인, 재검사 exit 0. 언어 잘못 지정 시 exit 1 (`Unsupported Markdown structure`), 기존 산출물 해시 보존. 신규 `node --experimental-strip-types --test tests/history.test.mts`: 3/3 PASS, 테스트 blob aa3636cd31ba7d3480ce7a111eb2f94494d8b323. 이 시험은 실제 실행됐다.
- 원본 정적 앱 번들 f271c5f18016b2abad7559833400ee6bf75156d8, index 15cbbb717432543f4392ee7613423dddfb27e40d, CSS 326c1e5aa3c0e94e03660ed2835a669b9f453b1f, headers 8067ba6aee7fed3d72b117eec89776bf7eb5401b, WOFF2 b350cfd87d2620a19784a69968bbb9c9a3f3c876를 로컬에서 동일 blob으로 대조. 로컬 HTTP 서버를 띄우고 Chromium 144.0.7559.96 Playwright 합성 마이크 시험을 시도했으나 `Page.goto: net::ERR_BLOCKED_BY_ADMINISTRATOR at http://127.0.0.1:44873/` (exit 1)로 최초 페이지 이동에서 차단. 이후 계획된 실제 앱 녹음/권한/IndexedDB/다운로드/복구 시험은 NOT_RUN. Firefox/WebKit 실행 파일도 없음. 관리자 제한 우회 및 운영 배포는 하지 않음.
- 네트워크 없는 별도 Chromium fixture에서 실제 생성 HTML과 CSS(외부 링크/글꼴 규칙 제거)를 사용하여 375px, 1280px 폭, 3개 언어 섹션/21개 본문/7개 근거, 가로 넘침 없음과 키보드 포커스 표시를 확인. 실제 HTTP/CSP/글꼴/스크린리더 시험 아님.
- 별도 Chromium about:blank fixture: 440Hz Web Audio oscillator → 실제 MediaRecorder, pause/resume/stop 각각 paused/recording/inactive, 4 chunks, 12,766 bytes, audio/webm;codecs=opus, EBML 헤더 1a45dfa3. 합성 음원만 사용. 실제 앱의 마이크 권한/로컬 저장/파일 내보내기 E2E는 아님.
- 고정 원본 `src/format.mts`, `src/captions.mts`, `src/checkpoint.mts`, `tests/captions.test.mts`의 Git blob 일치 확인 후 `node --experimental-strip-types --test tests/captions.test.mts` exit 0, 3/3 PASS (클라우드 인식 폴백 차단 조건, 확정/중간 문장 분리, mock 폴더 복구 배치 및 최종 조립). 실제 디스크나 한국어 음성팩 검증은 아님. 전체 `npm ci/build/check`는 미실행.

제품과 중앙 PR은 Draft. 품질 전체는 PARTIAL; 역사 전수 의미·시각 검토, 전체 제품 빌드 및 실제 브라우저 기능/보호 검증은 남아 있다.

## 2026-12-05 P13 보완

- `npm ci` 후 `node scripts/build-history.mjs` 및 `node scripts/build-history.mjs --check`로 직접 실행 가능하도록 저장소 루트의 `node_modules/typescript/bin/tsc`를 `process.execPath`로 호출한다.
- 제품 번들은 `scripts/build.mts`의 esbuild 진입점 `src/app.mts`에서 시작하며 `tsconfig.json`의 include도 `src/**/*.mts`로 한정된다. 제품 HTML은 `site/js/app.mjs`만 모듈로 로드한다. 생성 TSX는 별도의 임시 디렉터리에서 컴파일되어 정적 `site/history/index.html`로 출력되며 제품 번들에 연결되지 않는다. 소스 및 빌드 설정 정적 검토이며 실제 esbuild 재실행은 미검증이다.
- 원천 MD를 수정한 생성기의 parse/emit/renderBody/shell로 재생성했다. 대상 6개 파일의 U+2014 잔여 0건. 로컬 TypeScript 5.9.3 컴파일 및 전체 npm check는 이 보완에서 미실행이다.
