# omp-deep-research

**Gajae Code의 autoresearch에서 착안한 Oh My Pi 전용 조사 확장입니다.** 웹과 로컬 파일에서 근거를 모아 구조화된 결론을 남깁니다. OMP 코어를 포크하지 않으며 기존 `/autoresearch` 명령을 변경하지 않습니다.

> 버전 0.8.0입니다. 단위·어댑터 계약 테스트와 OMP 실제 실행 결과는 [VERIFICATION.md](docs/VERIFICATION.md)에 기록했습니다.

조사 방식은 두 가지입니다. 말로 요청하면 에이전트가 스킬에 따라 바로 조사하고, `/deep-research` 명령은 근거 원장·예산·verdict를 남기는 미션을 엽니다.

```text
말로 하는 조사 요청 → 스킬을 읽고 바로 조사 (미션·승인·상태 표시 없음)
  → 원문 읽기 → 핵심 주장을 원문과 대조 → 답변
  → 인용한 주소 중 가져온 기록이 없는 것을 확장이 한 번 알려 줌

/deep-research [--mode …] → (모드 없으면) intake → deep_research start
  → 원문 읽기 (웹, 로컬 파일)
  → 도구 결과 영수증 → 근거 원장
  → conclusive / inconclusive verdict
  → 요청 시 report.md + mission.json + ledger.jsonl
```

## OMP autoresearch와의 차이

| | 기존 OMP `/autoresearch` | 이 확장 `/deep-research` |
|---|---|---|
| 목적 | 지표를 개선하는 코드 실험 | 근거를 수집해 질문에 답하기 |
| 결과 | 최적화 변경과 실험 결과 | 출처 기록과 구조화된 결론 |
| 명령·실험 실행 | 워크플로의 중심 | 하지 않음. 미션은 읽기만 함 |
| 제품 코드 수정 | 원래 최적화 워크플로의 일부 | 이 확장의 조사 범위 밖 |
| Git commit/revert | 원래 기능에 맡김 | 실행하지 않음 |

Gajae의 스킬이나 CLI를 그대로 복사한 호환 레이어는 아닙니다. `gjc`, `.gjc/` 상태, Gajae의 Python 커널, goal 명령에 의존하지 않습니다. 차이는 [호환성 문서](docs/COMPATIBILITY.md)에 정리했습니다.

## 1. 설치

OMP 18.6.1 이상이 필요합니다. 런타임 외부 의존성이 없어 빌드 없이 OMP 플러그인 관리자로 설치합니다. OMP는 git 플러그인을 `bun install`로 받으므로 `bun`이 `PATH`에 있어야 합니다(없으면 `Executable not found in $PATH: "bun"` 오류).

```bash
omp plugin install github:hoon-ch/omp-deep-research#v0.8.0
omp plugin list            # omp-deep-research 확인
```

설치할 때 OMP가 확장을 실제로 불러 초기화해 보고, 실패하면 설치를 되돌립니다. 새 버전은 새 태그로 다시 설치합니다(`#v0.8.0` 등). 태그 없이 `github:hoon-ch/omp-deep-research`로 설치하면 기본 브랜치를 따라가며 `omp plugin upgrade omp-deep-research`로 갱신합니다. 끄거나 지우려면 `omp plugin disable|uninstall omp-deep-research`를 씁니다. 설치·업그레이드 후에는 열린 `omp` 세션을 다시 시작해야 반영됩니다.

0.7.x에서 올리면 미션의 실험 실행(`--harness`, `--allow-exec`, `allow`, `deny`, `runs`, `--metric`), critic(`--critic`), 명세 파일 시작(`--spec`)이 없어집니다. 예전 세션의 원장은 그대로 읽히고, 없어진 기능의 기록은 재생할 때 건너뜁니다. 반대로 0.8.0에서 미션을 만든 세션은 0.7.x가 읽지 못하므로, 되돌린 뒤 그 세션에서는 `/deep-research reset-ledger`를 실행해야 합니다.

이 저장소를 고치면서 쓰는 개발 머신에서는 체크아웃을 그대로 연결합니다. 저장소를 수정한 뒤 `omp`만 다시 시작하면 반영됩니다.

```bash
git clone https://github.com/hoon-ch/omp-deep-research ~/repos/omp-deep-research
omp plugin link ~/repos/omp-deep-research
```

설치 없이 한 번만 써 보려면 `omp -e /absolute/path/to/omp-deep-research`로 실행합니다. 플러그인으로 설치한 상태에서 `-e`를 같이 쓰거나 `~/.omp/agent/extensions/`에 복사본을 두면 같은 확장이 두 번 로드되므로 하나만 쓰십시오. `skills/deep-research/SKILL.md`만 복사하면 상태 도구가 등록되지 않으므로 동작하지 않습니다.

## 2. 사용 예시

### 말로 요청하기

명령 없이 평소처럼 요청합니다.

```text
전기차 충전 요금제를 비교해줘. 집에 충전기는 없고 한 달에 1,500km쯤 타.
이 프로젝트의 가족 기능이 엉성한 것 같아. 어떻게 고치면 좋을지 리서치해줘.
```

에이전트는 `deep-research` 스킬을 읽고 바로 조사합니다. 미션을 만들지 않고, 모드나 실행 권한을 묻지 않으며, 상태 줄이나 위젯을 띄우지 않습니다. 스킬이 정하는 방식은 다음과 같습니다.

- 요청을 어떻게 이해했는지 한 문장으로 알리고 시작합니다. 답에 따라 조사 내용이 달라지고 사용자가 답할 수 있는 경우에만, 먼저 살펴본 뒤 질문 하나를 합니다.
- 요청에 "A 때문인 것 같다" 같은 짐작이 있으면 가설로 보고, 반대 근거와 다른 원인을 찾아본 뒤 결론을 냅니다.
- 질문의 크기에 맞춰 조사합니다. 검색 결과와 요약은 단서로만 쓰고, 인용할 페이지는 직접 엽니다.
- 기본은 혼자 조사하고, 서로 독립된 부분이 있을 때만 읽기 전용 scout에 맡깁니다.
- 답하기 전에 결론이 기대는 주장을 원문과 다시 대조하고, 틀린 문장만 고칩니다.
- 답을 먼저 쉬운 말로 쓰고, 근거와 출처, 확인하지 못한 점, 가정한 것을 이어서 적습니다.
- 앞선 답을 고쳐 달라고 하면 요청한 부분만 바꾸고, 나머지 문장과 출처는 그대로 둡니다.

조사 요청은 읽기만 허용합니다. 파일 수정이나 코드 실행을 함께 요청했다면 조사를 마친 뒤 그 작업만 합니다. 이 경로에는 확장의 도구 차단이 없으므로, 이 규칙은 스킬 지침과 OMP의 기존 승인 절차로 지켜집니다.

확장이 이 경로에서 하는 일은 하나입니다. 세션이 스킬을 읽은 뒤부터 가져온 페이지의 주소를 기록해 두었다가, 답변이 인용한 주소 중 가져온 기록이 없는 것이 있으면 요청당 한 번 그 목록을 에이전트에게 알립니다. 에이전트는 그 페이지를 열어 확인하거나 인용을 고칩니다. 답변을 막지 않고 반복하지도 않습니다. 주소만 비교하므로 페이지가 주장을 뒷받침하는지는 판단하지 않습니다. 코드 블록이나 백틱 안의 주소, 로컬 서비스 주소는 인용으로 보지 않습니다.

### 미션으로 조사하기

근거 원장, 예산, 구조화된 verdict, 내보내기가 필요하면 `/deep-research` 명령으로 미션을 엽니다. 미션은 이 명령으로만 시작하며, 말로 한 요청이 미션으로 바뀌지 않습니다. 이미 active/paused 미션이 있으면 덮어쓰지 않습니다.

각 패스를 시작하면 에이전트가 첫 자료 수집 전에 하위 질문과 확인할 출처를 3~5줄로 정리해 `deep_research(op:"notes")`로 저장하고, 계획을 한 문장으로 알립니다. 계획을 기록하기 전에는 자료 수집 도구를 차단합니다. 에이전트는 승인 응답을 기다리지 않고 조사를 계속합니다. 방향을 바꾸려면 진행 중에 중단하고 지시할 수 있습니다.

`--mode`를 주면 명시한 모드로 바로 시작합니다.

```text
/deep-research --mode web OMP와 Gajae Code의 최신 멀티프로바이더 지원을 공식 문서와 소스로 비교해줘
```

`--mode` 없이 실행하면 **intake**가 열립니다. 에이전트가 요청에서 목표·제약·결과물과 모드를 정해 `deep_research(op:"start")`로 미션을 만듭니다. 요청만으로 정해지면 어떻게 이해했는지 한 문장으로 알리고 바로 시작하며, 답에 따라 조사 내용이 달라질 때만 질문 하나를 합니다. 그 전에는 조사 도구가 모두 차단됩니다(스킬 읽기는 제외). 모드는 답하려면 무엇을 읽어야 하는지로 정하며, 파일 존재 여부로 추론하지 않습니다.

```text
/deep-research 이 프로젝트의 직렬화 방식 중 어느 쪽이 빠른지 알아봐줘
```

로컬 파일만 읽는 조사:

```text
/deep-research --mode data 이 프로젝트의 기존 벤치마크 결과 파일을 읽고 병목 가설을 검토해줘
```

미션은 읽기만 합니다. 어느 모드에서도 미션이 활성인 동안 `bash`·`eval`·파일 쓰기와 수정은 차단되며, 이를 허용하는 옵션이나 명령은 없습니다. 답하려면 명령 실행이나 실험이 필요하다고 판단하면 에이전트는 그 사실을 notes와 verdict의 caveat에 적습니다. 실험은 미션 밖에서 말로 요청하고, 지표를 개선하는 반복 실험이라면 OMP 기본 `/autoresearch`를 쓰세요. 일시정지했거나 끝난 미션은 도구를 막지 않습니다.

## 3. 명령과 예산

| 명령/옵션 | 동작 |
|---|---|
| `/deep-research <objective>` | intake 시작. 에이전트가 목표와 모드를 정해 `start` 호출. UI가 없으면 거부하므로 헤드리스 실행에서는 `--mode`를 지정 |
| `/deep-research -- <objective>` | `status`·`mode` 같은 명령어 또는 `--`로 시작하는 조사 목표를 intake로 전달. `start`는 선택적 별칭 |
| `/deep-research --mode … <objective>` | 명시한 모드로 미션 즉시 시작 |
| `/deep-research` 또는 `help` | 사용법만 표시. 자동으로 조사하지 않음 |
| `/deep-research status` | 목표, 상태·일시정지 이유, 근거·영수증 수, 현재 패스 예산·남은 시간·사용량, 마지막 결론과 다음 명령을 일반 텍스트로 표시 |
| `/deep-research mode web\|data\|mixed` | 열린 미션의 모드 변경(사용자 전용). 기존 근거는 유지 |
| `/deep-research pause` | 현재 패스를 일시중지하고 중단 요청 |
| `/deep-research resume` | 근거와 이전 결론을 유지하며 새 예산의 패스 시작 |
| `/deep-research cancel` | 미션 또는 intake 취소. 자동 재시작 없음 |
| `/deep-research clear` | 현재 미션(또는 intake)을 논리적으로 정리. 원장은 삭제하지 않음 |
| `/deep-research export` | 새로운 로컬 폴더에 Markdown·JSON·JSONL을 저장하고 `report.md` 경로 표시 |
| `/deep-research reset-ledger` | 읽을 수 없는 원장(버전 불일치·손상)을 재생 대상에서 제외. 기록은 세션에 남음 |
| `--mode web\|data\|mixed` | 생략하면 intake. 파일 존재 여부로 모드를 추론하지 않음 |
| `--budget 0..8` | 패스당 추가 자동 이어가기 요청 수. 기본 6 |
| `--max-tools 1..1000` | 패스당 부모 세션의 자료 수집 도구 호출 한도. 기본 60 |
| `--max-children 0..32` | 패스당 생성할 수 있는 scout 수. `task` 항목 하나가 1. 기본 8 |
| `--max-minutes 1..240` | 패스의 경과 시간 제한. 기본 20분. 패스의 첫 자료 수집부터 셈 |
| `--max-tokens N`, `--max-cost USD` | 패스당 모델 사용량(토큰, 제공자 보고 비용) 한도. 메인 세션과 scout 사용량 합계 |
| `--constraint "..."` | 제약 추가. 반복 지정 가능 |
| `--deliverable "..."` | 산출물 요구 추가. 반복 지정 가능 |

`--budget`은 전체 모델 호출 횟수가 아닙니다. 시간·도구·토큰·비용 예산은 부모 도구 호출/종료 경계에서 검사하며, 실행 중인 긴 명령을 강제 종료하지 않습니다. 토큰·비용은 메인 세션의 어시스턴트 응답과, 미션이 띄운 서브에이전트의 응답을 합산합니다. 미션이 중단되거나 예산을 소진했을 때 결론을 저장하지 못했다면, 이를 완료로 위장하지 않고 `paused`로 남깁니다.

자동 일시정지는 알림에 이유와 근거 보존 여부, `/deep-research resume`·`/deep-research export`를 표시합니다. 미션은 상태 줄이나 위젯을 띄우지 않습니다. 목표, 예산 사용량, 남은 시간은 `/deep-research status`로 확인합니다. 상태 줄은 사용자가 조치해야 풀리는 두 경우에만 나타납니다: intake가 열려 있을 때와 원장을 읽을 수 없을 때입니다.

`resume`으로 시작한 새 패스에도 첫 자료 수집 전 `op:"notes"` 계획 기록이 필요합니다. 계획 기록, 미션 조회, 스킬(`skill://`) 읽기는 자료 수집 예산을 사용하지 않고 패스의 시계도 시작하지 않습니다.

패스의 시간 한도는 그 패스의 첫 자료 수집 호출부터 셉니다. 미션을 만든 뒤 계획을 세우거나 사용자의 답을 기다리는 시간은 한도에 들어가지 않습니다.

verdict를 저장하면 에이전트가 채팅에 판정·신뢰도, 각 finding의 근거 ID와 출처, 모든 caveat를 전달합니다. `inconclusive`는 미션을 일시정지하며 `/deep-research resume`으로 후속 패스를 시작합니다. 보고서는 자동으로 내보내지 않습니다.

헤드리스 실행은 `omp --mode rpc --no-ui`를 씁니다. `/deep-research --mode … <objective>`를 `prompt` 명령으로 보내고 `session_settled` 프레임까지 기다리면 미션이 끝까지 실행됩니다. OMP 18.6.1의 `omp -p`는 명령이 예약한 후속 턴을 실행하지 않고 종료하므로, 미션을 시작·재개하는 명령은 기록 전에 거부합니다. UI가 없을 때 `status`·`export`·`help` 출력과 오류는 stderr로 나갑니다.

`resume`은 사용자의 명시적인 새 실행 요청입니다. 기존 패스의 자동 무한 연장이나 OMP 종료 후 백그라운드 실행이 아닙니다.

### 역할 분담: 출처 탐색 필요에 따라 scout 배정

메인 에이전트는 하위 질문 개수만으로 scout를 생성하지 않습니다. 알려진 권위 출처나 저렴한 로컬 조회로 답할 수 있으면 직접 확인하고, 같은 출처를 조사하는 질문은 묶습니다. 상당한 불확실성이 있는 탐색에는 scout 하나를, 실질적으로 독립적인 탐색 작업에는 여러 scout를 고려합니다. 필요하면 집중 조사로 시작한 뒤 남은 근거 공백에 따라 확대합니다.

판단 기준은 정보 획득 기대와 **전체 작업량**입니다. 싼 모델의 가격이나 `task` 한 번의 도구 계수뿐 아니라 자식의 문맥·검색·응답, 결과 전달, 부모의 원문 재검증을 함께 고려합니다. 남은 토큰·비용·시간·도구·자식 예산도 확인하도록 안내합니다. 이는 모델 행동 지침이며, 최적 scout 수를 코드가 보장하는 것은 아닙니다.

위임할 때는 `deep_research(op:"read", view:"explore")` 브리프를 받고 서로 다른 탐색 작업을 native `scout`에 전달합니다. `model`을 지정하지 않으므로 OMP의 scout 역할(`@smol`, 사용자 설정 `task.agentModelOverrides.scout`)이 적용됩니다. scout는 고정된 3–6개가 아니라 질문을 검증하기에 충분한 최소 출처 단서를 돌려줍니다. 메인 에이전트는 원문을 직접 읽어야 근거로 등록할 수 있습니다.

[실험 보고서](docs/SCOUT_ALLOCATION.md)에 고정 스위트, native autoresearch 기록, 실제 제공자 토큰, 재현 명령과 한계를 정리했습니다. 벤치마크는 전체 체크아웃에서 실행하며 배포 플러그인의 명령이나 도구 계약을 추가하지 않습니다.

미션이 활성일 때 생성된 scout는 미션에 묶입니다.
- `data` 모드면 scout의 웹 접근도 막힙니다.
- 미션이 일시중지·취소되거나 시간·토큰·비용 예산을 넘으면 scout의 다음 도구 호출이 막힙니다.
- scout의 토큰·비용은 메인 세션이 다음 이벤트에서 원장에 기록하며, `/deep-research status`에 `tok (scouts N)`으로 따로 보입니다.

이 연결은 OMP 18.6.1이 서브에이전트를 같은 프로세스에서 실행하고 확장을 자식 세션에 다시 바인딩하는 동작에 기대고 있습니다.

### 근거 충분성과 조사 종료

추가 자료를 수집하기 전에 필수 질문·섹션의 충족 여부, 주장별 근거, 출처의 권위와 적용 범위, 필요한 독립 검증, 모순 해결, 최신성, 추가 정보의 가치를 판단합니다. 문서상 사실은 적용 가능한 공식 출처 하나로 충분할 수 있지만, 경험적·비교·논쟁적 주장에는 추가 검증이 필요할 수 있습니다. 모든 질문에 같은 최소 출처 수나 신뢰도 임계값을 적용하지 않습니다.

근거가 충분하면 수집을 멈추고 구조화된 verdict를 저장합니다. 해결 가능한 중요한 정보 공백이 있으면 그 공백만 조사합니다. 필수 근거가 없거나 모순을 해결할 수 없거나 예산이 부족하면 구체적인 제약을 적은 `inconclusive`가 올바른 결과입니다. 어려운 질문을 피하려고 `inconclusive`를 쓰지는 않습니다.

이는 에이전트의 판단을 안내하는 정책이며 자동 진실 판정기나 자동 완료 기능이 아닙니다. Evidence Ledger·verdict 스키마·provenance 검사·예산은 바뀌지 않습니다. `session_stop`도 새 검색부터 강요하지 않고 충분성 판단부터 요청하며, 기존 일시중지·취소·재개 규칙을 유지합니다.

`--max-tools`는 기존처럼 부모 도구 예산입니다. `task` 한 번의 예산 차감과 실제 조사량은 다릅니다. [종료 정책 벤치마크](bench/stopping/README.md)는 하위 세션의 검색·읽기까지 별도로 합산합니다. [실험 보고서](bench/stopping/REPORT.ko.md)에 유지·폐기 결과와 고정 scorer 오탐을 포함한 평가 한계를 기록했습니다.

## 4. 에이전트가 사용하는 도구

등록되는 도구 이름은 충돌을 줄이기 위해 `deep_research` 하나입니다.

| `op` | 내용 |
|---|---|
| `read` | 요약, 전체 미션, 최근 도구 영수증, scout용 탐색 브리프. `view: "summary"\|"full"\|"receipts"\|"explore"` |
| `start` | `/deep-research` 명령이 연 intake를 미션으로 전환. 목표·모드·제약·결과물을 받음. 예산은 변경 불가. intake 없이 호출하면 거부하므로 도구만으로는 미션을 열 수 없음 |
| `evidence` | 원문 읽기 결과와 연결된 근거 추가. 출처 종류는 `web`·`file`·`listing`. 같은 출처·주장·stance는 중복 제거 |
| `notes` | 계획·가설·관찰·다음 시도를 보존 |
| `verdict` | 출처에 연결된 findings와 caveats를 갖춘 결론 저장. 반대 근거는 인용하거나 caveat에서 ID로 다뤄야 함 |
| `export` | 로컬 산출물 명시적 생성 |

웹 근거에는 그 URL을 실제로 연 `read` 영수증이 필요합니다. 요청한 URL에서 읽기 선택자(`:120-140`, `:raw`, `:10-20:raw` 등)를 제거한 주소와 호스트가 보고한 URL·최종 URL(리다이렉트 결과)만 인정하며, 근거의 locator도 선택자를 제거한 URL로 저장합니다. URL의 포트는 그대로 유지합니다. URL을 대상으로 한 `grep`·`web_search`·`github` 결과와 본문에 등장한 링크는 단서일 뿐입니다. `grep`으로 필요한 줄을 찾았다면 `read https://example.org/page:120-140`처럼 해당 URL의 줄 범위를 읽고 그 `read` 영수증을 인용하세요. `web` 미션에서는 URL의 줄 범위를 읽었더라도 모든 근거의 `source`를 `"web"`으로 기록합니다. 본문의 링크는 `links`에 따로 저장됩니다.

파일 근거는 실제로 본 줄 범위를 인용합니다(`src/a.ts:10-20,30; docs/b.md:4`, `N+K`, `#L5-L9`도 가능). 각 범위는 그 영수증이 보여 준 줄 안에 있어야 하며, 파일 전체를 보여 준 `read`라도 표시하지 않은 줄 번호(예: 3줄 파일의 `:999-1000`)는 거부합니다. 파일을 읽은 `read`의 표시 줄, 또는 그 파일에서 매치를 반환한 `grep`·`ast_grep`의 매치·문맥 줄이 기준입니다. 범위 없이 파일만 적으면 파일 전체를 인용한 것으로 보며, 파일 전체를 보여 준 `read`가 필요합니다. 줄 정보 없이 전체를 읽은 비텍스트 파일(PDF·이미지 등)은 범위 없이 파일만 인용할 수 있습니다. 근거 위치는 `경로[:범위]` 항목과 선택적 `(메모)`만 `;`로 이어 적을 수 있고, `a.ts and b.ts`나 `server.js lines 2-4`처럼 다른 텍스트가 섞이면 검사되지 않은 파일이 숨을 수 있으므로 거부합니다. 여러 파일을 한 번에 읽은 `read`(`a;b`)는 호스트가 파일별 줄 정보를 주지 않으므로 줄 범위 근거로 쓸 수 없습니다. 디렉터리 읽기, 매치가 없는 검색, scout 보고서(`agent://<id>`를 읽은 것), `task` 요약, 검색 스니펫, `github` 결과는 단서일 뿐 근거로 기록되지 않습니다.

이미 있는 실험 결과 파일이나 로그도 다른 파일과 똑같이 파일 근거로 인용합니다.

경로가 존재한다는 사실만 기록하려면 `glob`·`find` 영수증으로 `"source": "listing"` 근거를 남깁니다. 줄 범위 없이 목록에 나온 경로만 인용할 수 있고, 파일 내용에 대한 주장의 근거가 되지는 않습니다. 이 구분은 보고서에 출처 종류로 드러납니다. 실제 출처의 진실성이나 주장과의 논리적 부합성까지 자동 증명하는 것은 아닙니다.

미션이 활성인 동안 부모 세션 도구 정책(OMP 18.6.x 기준 이름). 말로 요청한 조사에는 이 정책이 적용되지 않습니다.

| 분류 | 도구 |
|---|---|
| 항상 허용, 예산 미차감 | `deep_research`, `ask`, `todo`, `wait`, `think`, `skill://` 경로의 `read` |
| 허용, 예산 차감 | `read`, `grep`, `find`, `glob`, `ast_grep`, `web_search`, `recall`, 읽기 전용 `github` op, `agent:"scout"` `task`, `duet_delegate`의 공개 위임(`kind`가 `task`·`review`·`research`) |
| `data` 모드에서 차단 | `web_search`, `github`, `duet_delegate`, URL 경로를 가진 모든 도구 호출(`read`, `grep` 등은 URL을 직접 가져옴) |
| 그 외 전부 차단. 허용하는 옵션 없음 | `bash`, `eval`, `write`, `edit`, `ast_edit`, `lsp`, `goal`, scout가 아닌 `task`, `duet_delegate`의 `code` 위임, 알 수 없는 도구 등 |

intake 중에는 위 표와 무관하게 `deep_research`, `ask`, `todo`, `wait`, `think`와 `skill://` 읽기만 허용됩니다.

쓰기에 `requestId`를 지정하면 동일 입력 재시도가 멱등 처리됩니다. 이미 결론을 저장한 뒤 응답이 유실되어 같은 요청을 반복해도 결론을 중복 저장하지 않습니다. 다른 입력에 같은 ID를 재사용하면 거부합니다.

## 5. 상태와 파일

권위 있는 원장은 OMP 세션의 활성 브랜치에 기록되는 custom entry입니다.

```text
io.github.hoon-ch.omp-deep-research.event.v1
```

이벤트를 읽을 때마다 현재 `getBranch()`에서 복원하므로 세션 전환·브랜치 이동·compaction 뒤에도 다른 브랜치의 근거를 섞지 않습니다. 같은 브랜치 끝에서는 복원 결과를 캐시합니다. 원장을 읽을 수 없으면(예: 더 새로운 버전이 쓴 이벤트) 조사 정책 상태를 알 수 없으므로 `deep_research` 외 도구 호출을 막고, `/deep-research reset-ledger`로 이전 이벤트를 재생 대상에서 제외할 수 있습니다. 내부 상태를 전역 변수나 별도 `.gjc/` 파일에 저장하지 않습니다. 영구 보관 여부는 OMP 세션 저장 방식에 따릅니다.

0.8.0에서 없앤 기능의 이벤트(`execution_set`, `segment_started`, `run_logged`, `run_flagged`, `critic_recorded`)는 예전 세션에 그대로 남지만 재생할 때 건너뜁니다. 예전 미션 설정에 들어 있던 실행 권한·지표·critic·명세 값도 읽지 않습니다.

말로 요청한 조사의 인용 주소 점검은 별도 entry에 가져온 페이지의 주소 키만 기록합니다. 세션이 `deep-research` 스킬을 읽은 뒤부터 기록하고, 스킬을 읽지 않은 세션에는 아무것도 남기지 않습니다.

```text
io.github.hoon-ch.omp-deep-research.fetched.v1
```

내보내기를 요청하면 작업 디렉터리에 아래 파일이 생깁니다.

```text
.omp/deep-research/<mission-id>-<export-id>/
  report.md
  mission.json
  ledger.jsonl
```

`/deep-research export`는 저장한 `report.md`의 전체 경로와 `mission.json`·`ledger.jsonl`도 함께 저장했음을 알립니다.

기존 파일을 덮어쓰지 않으며 심볼릭 링크로 된 내보내기 상위 디렉터리를 거부합니다. 세션 기록과 보고서에는 비공개 내용이 포함될 수 있습니다. 자동 commit·전송·텔레메트리는 없습니다. `clear`는 보안 삭제 기능이 아닙니다.

## 6. 테스트

런타임 외부 의존성이 없으므로 테스트 자체는 Node.js 22.6 이상에서 바로 실행됩니다.

```bash
npm test
```

타입 검사까지 포함한 개발 검증:

```bash
npm ci --ignore-scripts
npm run verify
npm pack --dry-run
```

GitHub Actions는 Node 22/24에서 `npm run verify`와 `npm pack --dry-run`을 실행합니다. 실제 검증 범위와 남은 OMP 실기 테스트는 [VERIFICATION.md](docs/VERIFICATION.md)를 확인하십시오.

## 설계 문서

- [아키텍처](docs/ARCHITECTURE.md)
- [OMP API 호환성과 원본 매핑](docs/COMPATIBILITY.md)
- [실행한 검증과 남은 검증](docs/VERIFICATION.md)
- [보안·개인정보 경계](SECURITY.md)
- [원본 출처와 MIT 고지](THIRD_PARTY_NOTICES.md)
