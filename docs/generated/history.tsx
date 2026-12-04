/* Generated from docs/INTEGRATED-HISTORY.md; do not edit. */
import {h, renderBody} from "../../scripts/history-core.mjs";
declare global { namespace JSX { interface IntrinsicElements { main: { class: string; children?: unknown } } } }
const data = {
  "title": "Dayreco — 통합 개발 기록 / Integrated development history / 統合開発記録",
  "sections": [
    {
      "id": "S01",
      "ko": [
        "행사와 회의를 같은 기기에서 녹음하고 저장하는 정적 웹 도구다. 최초 커밋 이후 UI 시안과 무서버 녹음 구현이 이어졌다. 기록을 보존하려는 요구에 브라우저 API와 로컬 저장소를 선택했다는 것은 코드 기반 해석이며, 개인의 기획 동기를 단정하지 않는다. [E01] [E02]"
      ],
      "en": [
        "Dayreco is a static web tool for recording events and meetings and saving them on the same device. The initial commit was followed by a UI draft and serverless recording implementation. The choice of browser APIs and local storage to preserve recordings is an interpretation of the code, not a claim about personal motives. [E01] [E02]"
      ],
      "ja": [
        "Dayrecoはイベントや会議を録音し、同じ端末に保存する静的ウェブツールである。最初のコミットに続いて画面案とサーバー不要の録音機能が実装された。記録を残すためにブラウザーAPIとローカル保存を選んだという説明はコードに基づく解釈であり、個人の動機を断定するものではない。 [E01] [E02]"
      ]
    },
    {
      "id": "S02",
      "ko": [
        "현재 src/app.mts는 마이크 권한을 안내한 뒤 getUserMedia와 MediaRecorder로 녹음을 시작하고, 일시 정지·종료·트랙 해제·저장을 별도 상태로 처리한다. src/format.mts의 청크 간격은 1500ms, 대기 한도는 4MiB와 8개다. 저장이 지연되면 무한히 메모리에 쌓는 대신 기록을 종료하는 설계다. 실제 장시간 안정성은 미검증이다. [E02] [E07]"
      ],
      "en": [
        "The current src/app.mts prompts for microphone permission, starts recording via getUserMedia and MediaRecorder, and handles pause, stop, track release and saving as separate states. In src/format.mts the chunk interval is 1500ms and the pending limits are 4MiB and 8 chunks. The design stops rather than buffering indefinitely when writes fall behind. Long-duration reliability remains unverified. [E02] [E07]"
      ],
      "ja": [
        "現在のsrc/app.mtsはマイク権限を案内し、getUserMediaとMediaRecorderで録音を開始し、一時停止・終了・トラック解放・保存を別の状態として扱う。src/format.mtsのチャンク間隔は1500ms、待機上限は4MiBと8個である。書き込みが遅れた場合は無制限に蓄積せず録音を終了する設計である。長時間の安定性は未検証である。 [E02] [E07]"
      ]
    },
    {
      "id": "S03",
      "ko": [
        "src/storage.mts는 IndexedDB의 sessions와 chunks를 같은 트랜잭션으로 갱신하고, 완료 플래그와 청크 수를 보존한다. src/app.mts는 이전 기록을 다시 열 수 있게 하며 누락 청크를 오류 처리한다. 파일 선택 API 미지원 시 Blob 다운로드를 사용하되 64MiB를 넘으면 대체 브라우저를 안내한다. 강제 종료 직전의 미저장 오디오까지 보장하지 않는다. [E02] [E06] [E07]"
      ],
      "en": [
        "src/storage.mts updates sessions and chunks in one IndexedDB transaction and preserves completion flags and chunk counts. src/app.mts reopens previous recordings and treats missing chunks as errors. Without a file picker it uses Blob downloads but directs users to an alternative browser above 64MiB. Unsaved audio immediately before a forced shutdown is not guaranteed. [E02] [E06] [E07]"
      ],
      "ja": [
        "src/storage.mtsはIndexedDBのsessionsとchunksを同一トランザクションで更新し、完了フラグとチャンク数を保持する。src/app.mtsは過去の記録を再び開き、欠落チャンクをエラーとして扱う。ファイル選択APIがなければBlobダウンロードを用いるが、64MiBを超える場合は別のブラウザーを案内する。強制終了直前の未保存音声は保証しない。 [E02] [E06] [E07]"
      ]
    },
    {
      "id": "S04",
      "ko": [
        "흑백 UI와 파도 모션은 별도의 변경 단계를 거쳤다. 현재 site/styles.css는 검은 배경, 흰 글자, 둥근 버튼, 키보드 포커스 표시를 사용한다. 파도는 녹음 상태를 보여주는 그래픽이지 음량 측정기가 아니다. 실제 과거 화면과 글꼴의 시각 검증은 남아 있다. [E03] [E04] [E07]"
      ],
      "en": [
        "The monochrome UI and wave motion evolved in separate changes. Current site/styles.css uses a black background, white text, rounded buttons and visible keyboard focus. The wave is a recording-state graphic, not a volume meter. Visual verification of historical screens and fonts remains outstanding. [E03] [E04] [E07]"
      ],
      "ja": [
        "モノクロUIと波のモーションは別々の変更段階を経た。現在のsite/styles.cssは黒い背景、白い文字、丸いボタン、キーボードフォーカス表示を用いる。波は録音状態を示す図形であり、音量計ではない。過去の画面とフォントの視覚検証は残っている。 [E03] [E04] [E07]"
      ]
    },
    {
      "id": "S05",
      "ko": [
        "전사 기능은 src/captions.mts에서 ko-KR 및 processLocally를 요구하며 클라우드 인식으로 자동 전환하지 않는다. src/checkpoint.mts는 선택한 폴더에 4개 청크 단위의 복구본과 확정 자막을 기록하고 종료 시 완성 파일을 만든다. 폴더 API, 음성팩, 권한이 없는 환경에서는 일부 기능이 제한된다. [E06] [E07]"
      ],
      "en": [
        "Transcription in src/captions.mts requires ko-KR and processLocally and does not automatically fall back to cloud recognition. src/checkpoint.mts writes recovery parts in batches of 4 chunks and committed captions to a chosen folder, then assembles final files on completion. Features are limited where folder APIs, speech packs or permissions are unavailable. [E06] [E07]"
      ],
      "ja": [
        "src/captions.mtsの文字起こしはko-KRとprocessLocallyを要求し、クラウド認識へ自動移行しない。src/checkpoint.mtsは選択したフォルダーに4チャンク単位の復旧データと確定字幕を保存し、終了時に完成ファイルを生成する。フォルダーAPI、音声パック、権限がない環境では一部機能が制限される。 [E06] [E07]"
      ]
    },
    {
      "id": "S06",
      "ko": [
        "Pages용 정적 배포 기록 이후 TypeScript 전환으로 src/*.mts와 esbuild 기반 번들이 도입됐다. 현재 원본은 Node 24 이상, TypeScript 5.9.3, esbuild 0.28.2를 지정한다. site/_headers에는 connect-src 'none' 및 마이크·카메라 권한 정책이 있다. 과거 배포·성능 기록과 이번 실행 검증은 구분한다. [E05] [E07]"
      ],
      "en": [
        "After the static Pages deployment record, the TypeScript transition introduced src/*.mts and an esbuild bundle. The current source specifies Node 24 or later, TypeScript 5.9.3 and esbuild 0.28.2. site/_headers contains connect-src 'none' and microphone and camera permission policies. Historical deployment and performance records are distinct from verification in this run. [E05] [E07]"
      ],
      "ja": [
        "Pages向け静的配信の記録の後、TypeScript移行によりsrc/*.mtsとesbuildによるバンドルが導入された。現在の原本はNode 24以上、TypeScript 5.9.3、esbuild 0.28.2を指定する。site/_headersにはconnect-src 'none'とマイク・カメラの権限ポリシーがある。過去の配信・性能記録と今回の実行検証は区別する。 [E05] [E07]"
      ]
    },
    {
      "id": "S07",
      "ko": [
        "2026-11-21 원본 main의 기준점까지 조회된 24개 커밋을 시간축으로 파악했다. 전수 parent diff, 모든 시각 자산, 협업 기록 및 실제 운영 검증은 미완료다. 코드에서 확인한 보호 의도는 실제 무전송이나 복구 성공의 실측 증명이 아니다. 이 문서는 사용자 최종 카피가 아닌 근거 기반 초안이다. [E01] [E07]"
      ],
      "en": [
        "The timeline identifies 24 commits returned through the original main cutoff on 2026-11-21. Exhaustive parent diffs, all visual assets, collaboration records and production verification remain incomplete. Protective intent observed in code is not empirical proof of zero transmission or successful recovery. This is an evidence-based draft, not final user-authored copy. [E01] [E07]"
      ],
      "ja": [
        "2026-11-21の元のmain基準点までに取得した24件のコミットを時系列で把握した。全親差分、全視覚素材、協業記録および本番検証は未完了である。コードで確認した保護の意図は、無送信や復旧成功の実測証明ではない。本稿は利用者の最終コピーではなく、根拠に基づく草案である。 [E01] [E07]"
      ]
    }
  ],
  "evidence": {
    "E01": "https://github.com/hslcrb/dayreco/commit/de915b488d9721ea67106fb0f1d2a7325cc4a1d6",
    "E02": "https://github.com/hslcrb/dayreco/commit/154bbc1178cdf1a116626167a2fc851458524581",
    "E03": "https://github.com/hslcrb/dayreco/commit/54c376364501b337ae28cc5d109ef8461645237e",
    "E04": "https://github.com/hslcrb/dayreco/commit/1f02dd37e856ba64160f12e33c9035f9d9999435",
    "E05": "https://github.com/hslcrb/dayreco/commit/43ed1bbec1875c7727de6702aabd2e62ee26da39",
    "E06": "https://github.com/hslcrb/dayreco/commit/22ce29e1ae14550b3e5f5a87e26ca802cc4afb8c",
    "E07": "https://github.com/hslcrb/dayreco/commit/ab1052b9be09283d85f7e3537cedd468c474dcb6"
  }
};
export default function History() { return <main class="history">{renderBody(data)}</main>; }
