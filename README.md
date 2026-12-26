<h1 align="center"><img src="./assets/banner.svg" alt="bumpist-agents" width="100%"></h1>

<p align="center">
  <img alt="버전 0.2.0" src="https://img.shields.io/badge/version-0.2.0-4F46E5?style=flat-square">
  <img alt="라이선스: MIT" src="https://img.shields.io/badge/license-MIT-555555?style=flat-square">
</p>

만들고 싶은 서비스를 한 줄로 말하면, Claude Code가 질문을 하나씩 하면서 기획서, 화면 설계, Next.js 코드, 검사, 배포를 순서대로 진행하는 플러그인이에요. 사람은 질문에 답하고, 정해진 네 지점에서 결과를 보고 다음으로 넘길지 정해요.

> [!NOTE]
> 0.2.0이에요. 단계별 스킬 10개와 검사 스크립트가 들어 있고, 스크립트 테스트 45개가 통과해요. 실제 서비스 하나를 4단계(세팅)까지 만들어 봤어요. 그 과정은 [아래](#실제로-만든-과정)에 있어요. 처음부터 끝까지 만들어 본 적은 아직 없어요. 쓰다가 막히면 [이슈](https://github.com/parksubeom/bumpist-agents/issues)로 알려 주세요.

## 실제로 만든 과정

[쇼츠 프리플라이트](https://github.com/parksubeom/shorts-preflight)를 이 플러그인으로 4단계(세팅)까지 만들었어요. 쇼츠를 올리기 전에 검은 화면, 소리 빠짐, 멈춘 화면을 찾아 주는 브라우저 검사기예요. 4단계까지 한국 시간으로 2026년 12월 18일부터 19일까지 걸렸어요.

결정은 지금까지 52개가 남아 있어요. 24개는 사람이 보기에서 골랐고, 28개는 플러그인이 정하고 이유를 남겼어요. 아래 질문과 보기는 그 저장소의 `.bumpist/decisions.json`에 있는 그대로예요. `●`가 고른 보기예요.

### 1. 인터뷰

아이디어 한 줄과 미리 써 둔 메모로 시작했어요. 플러그인은 성공 기준을 숫자로 정하는 질문 세 개를 했어요.

```
언어별 소개 페이지에서 방문 대비 출시 알림 신청이 몇 % 나오면 수요가 있다고 볼까요?
● 방문 100명당 5명 이상 (추천)
○ 방문 100명당 10명 이상
○ 방문 100명당 2명 이상
```

### 2. 기획

```
수집한 이메일은 얼마나 보관할까요?
● 출시 메일 발송 후 30일 뒤 삭제 (추천)
○ 1년 보관, 다음 소식도 보냄
```

로그인하지 않는 방문자의 신청을 어떻게 저장할지는 플러그인이 정했어요. 데이터 권한 규칙(C6)에 익명 쓰기가 없어서 Supabase 익명 로그인을 쓰기로 했고, 그 이유도 같이 기록했어요.

### 3. 화면 설계

사람 확인을 세 번 했어요. 첫 시안은 에이전트가 기본 테마로 직접 그린 화면이었고, 돌려보냈어요.

| 확인 | 고른 보기 | 다음에 한 일 |
| --- | --- | --- |
| 1차 | 화면을 바꾸고 싶어요 | 비교할 서비스로 토스와 Descript·Frame.io를 고르고 다시 그림 |
| 2차 | 색이나 말투를 바꾸고 싶어요 | 어두운 화면, 짧고 담백한 말투로 바꿈 |
| 3차 | 이대로 좋아요 | 승인 |

![쇼츠 프리플라이트의 승인된 소개 화면 시안. 어두운 바탕에 큰 제목과 출시 알림 신청 칸이 있고, 아래에 60초 시험 영상의 타임라인과 검사 결과 목록이 있다](assets/process/shorts-preflight-design.png)

이 경험으로 0.2.0에서는 에이전트가 화면을 직접 그리지 않게 바꿨어요. 실제 서비스의 DESIGN.md 값으로 스크립트가 시안 3개를 만들고, 사람이 브라우저에서 보고 골라요. 고른 시안은 oh-my-design이 실제 화면으로 그려요. 아래는 다음 버전의 핵심 화면인 검사 결과 화면으로 돌린 장면이에요. Toss, Linear, Stripe의 DESIGN.md를 참고했어요.

![0.2.0의 시안 고르기 페이지. Toss, Linear, Stripe를 참고한 검사 결과 화면 시안 3개가 있다. 어둡게를 누르자 세 시안이 어두운 화면으로 바뀌고, 원래 밝기를 누르자 돌아온다. A 시안의 '이 시안 고르기'를 누르고 메모 칸에 'A로 할게요.'를 쓴 뒤 '이 시안으로 보내기'를 누르면 '보냈어요'가 나온다](assets/process/choose-flow.png)

1. 시안마다 참고한 서비스와 그 DESIGN.md의 값(색, 제목 크기, 버튼 높이, 둥글기)이 위에 적혀 있어요.
2. 세 시안은 배치가 같아요. DESIGN.md에서 온 값만 달라서 나란히 비교할 수 있어요.
3. 위의 원래 밝기, 밝게, 어둡게 버튼은 세 시안을 한꺼번에 바꿔요.
4. 마음에 드는 시안의 "이 시안 고르기"를 누르고 메모를 쓸 수 있어요. 셋 다 아니면 "다시 만들어 주세요"를 눌러요.
5. 보내면 Claude Code가 고른 시안과 메모를 받아요. 고른 시안의 테마로 DESIGN.md를 만들고, oh-my-design이 그 DESIGN.md로 핵심 화면을 그려요.

아래는 고른 A 시안을 oh-my-design(`omd:apply`)이 고친 화면이에요. 7분이 걸렸어요. oh-my-design의 화면 검사와 글자 대비 검사에서 실패는 0개였어요. 리뷰에서는 1차에 막는 문제가 1개 나왔고, 고친 뒤 2차에서 0개가 됐어요. 화면의 글자는 모두 screens.json에 정해 둔 문구예요. 영상 미리보기와 소리 파형은 아직 자리 표시예요.

![oh-my-design이 그린 검사 결과 화면. 위에 '확인할 곳 4개' 제목과 파일 정보가 있고, 그 아래 화면과 소리 두 줄의 60초 타임라인에 문제 구간 4곳이 번호로 표시돼 있다. 왼쪽에는 26.5초 멈춘 화면 미리보기 자리가, 오른쪽에는 항목별 통과와 확인 필요 목록과 검사 못 함 항목이 있다](assets/process/omd-result.png)

### 4. 세팅

```
코드는 어디에 보관할까요?
○ GitHub에 비공개 저장소 만들기 (추천)
● GitHub에 공개 저장소 만들기
○ 지금은 이 컴퓨터에만
```

추천과 다른 보기를 고르면 그대로 따라요. 이 단계에서 플러그인은 18개를 정했어요. 예를 들어 첫 커밋 메시지 `chore: Bumpist로 프로젝트 세팅`이 commitlint 규칙에 걸리자 `chore: 프로젝트 세팅 (Bumpist)`로 바꾸고 이유를 남겼어요.

5단계(작업 나누기)부터는 아직 진행하지 않았어요.

## 준비물

- [Claude Code](https://claude.com/claude-code)
- Node.js, pnpm, git, GitHub CLI: 단계마다 시작하기 전에 있는지 확인하고, 없으면 설치하는 법을 알려 줘요.
- 계정: GitHub(코드 보관), Vercel(미리보기와 공개), Supabase(가입이나 저장이 필요한 서비스일 때). 필요한 단계에서 만드는 법을 알려 줘요.

## 설치

터미널에서 네 줄을 실행해요. 뒤의 두 줄은 화면을 다듬고 점수를 매기는 [impeccable](https://impeccable.style) 플러그인이에요.

```sh
claude plugin marketplace add parksubeom/bumpist-agents
claude plugin install bumpist@bumpist-agents
claude plugin marketplace add pbakaus/impeccable
claude plugin install impeccable@impeccable
```

Claude Code 대화창에서 `/plugin`으로 설치해도 돼요. 그때는 impeccable의 설치 범위를 user로 골라야 어느 폴더에서든 쓸 수 있어요.

화면 설계 단계에는 [oh-my-design](https://github.com/kwakseongjae/oh-my-design)도 필요해요. 핵심 화면을 그리고 검사하는 스킬과 리뷰 역할이 들어 있어요. 아래 명령은 내 사용자 폴더(`~/.claude`)에만 설치해요. 서비스 폴더에는 파일을 만들지 않아요. 설치한 뒤에는 Claude Code를 다시 열어요.

```sh
npx oh-my-design-cli@latest install-skills --agent claude-code --all --global
```

## 시작

새 서비스용 빈 폴더에서 Claude Code를 열고 입력해요.

```
/bumpist:start
```

처음에 개발을 해 본 적이 있는지 물어요. 처음이라고 답하면 기술 용어 없이 설명해요. 중간에 멈춰도 다시 열어서 `/bumpist:start`나 "이어서 해 줘"라고 하면 멈춘 단계부터 이어 가요. 진행 상황은 서비스 폴더의 `.bumpist/`에 파일로 남아요.

## 사람이 정하는 것

질문은 고를 수 있는 보기로 오고, 추천하는 보기가 맨 앞에 있어요. "모르겠어요"라고 하면 추천대로 정하고 그렇게 정했다고 기록해요.

| 사람이 정해요 | 플러그인이 정하고 알려 줘요 |
| --- | --- |
| 누구를 위한 서비스인지, 무엇이 되면 성공인지 | 프레임워크, 폴더 구조, 라이브러리 |
| 첫 버전에 넣을 기능 | 데이터 표와 권한 |
| 휴대폰용인지 컴퓨터용인지, 참고할 서비스와 시안, 말투 | 부품, 간격, 글자 대비 |
| 화면마다 쓰는 문장 | 테스트, 검사, 커밋 메시지 |
| 저장소를 만들지, 배포할지, 공개할지 | 검사에서 나온 문제를 고치는 방법 |

결정은 모두 `.bumpist/decisions.json`에 남아요. 나중에 "색을 바꾸고 싶어요"라고 하면 그 결정부터 다시 진행해요. 저장소 만들기, 배포, 공개처럼 인터넷에 무언가를 올리는 일은 그 대화에서 사람이 직접 고른 뒤에만 해요.

## 아홉 단계

1. **인터뷰**: 누가 쓰는지, 무엇이 되면 성공인지 정해요. (사람 확인)
2. **기획**: 기능의 우선순위, 데이터, 누가 무엇을 볼 수 있는지 정해요. (사람 확인)
3. **화면 설계**: 화면과 화면마다 쓸 문장을 정해요. 핵심 화면은 실제 서비스의 디자인 시스템으로 만든 시안 여러 개를 브라우저에서 나란히 보고 하나를 골라요. 밝은 화면과 어두운 화면도 그 자리에서 바꿔 봐요. 고른 시안으로 oh-my-design이 핵심 화면을 그리고 스스로 검사해요. (사람 확인)
4. **세팅**: Next.js 프로젝트와 데이터베이스를 만들고 처음 띄워 봐요.
5. **작업 나누기**: 만들 것을 작은 작업으로 쪼개요.
6. **만들기**: 작업을 하나씩 만들고, 작업마다 커밋해요. 핵심 화면은 먼저 보여 줘요.
7. **검사**: 아래 검사를 돌려요. 통과하지 못하면 고칠 작업을 만들어 6단계로 돌아가요.
8. **내보내기**: 나만 열 수 있는 미리보기 주소로 직접 써 보고, 공개할지 정해요. (사람 확인)
9. **회고**: 무엇이 다시 돌아갔는지, 다음 버전에 무엇을 할지 적어요.

(사람 확인)이 붙은 단계는 사람이 결과를 보고 넘기겠다고 해야 다음으로 가요. 보통은 `/bumpist:start` 하나로 충분하고, 단계 명령은 한 단계만 다시 할 때 써요.

<details>
<summary>단계별 명령과 남기는 파일</summary>

파일은 서비스 폴더의 `.bumpist/`에 모여요.

| 단계 | 명령 | 남기는 것 |
| --- | --- | --- |
| 시작·이어 하기 | `/bumpist:start` | `state.json`, `decisions.json` |
| 1 인터뷰 | `/bumpist:brief` | `brief.md` |
| 2 기획 | `/bumpist:spec` | `prd.md`, `data-model.json` |
| 3 화면 설계 | `/bumpist:design` | `PRODUCT.md`, `DESIGN.md`, `screens.json`, `catalog.json`, `references/`, `comps/`, `tokens/`, `preview/` |
| 4 세팅 | `/bumpist:scaffold` | Next.js 프로젝트, `supabase/migrations/`, CI |
| 5 작업 나누기 | `/bumpist:plan` | `tasks.json` |
| 6 만들기 | `/bumpist:build` | 작업마다 커밋 하나 |
| 7 검사 | `/bumpist:verify` | `quality.json` |
| 8 내보내기 | `/bumpist:ship` | 미리보기 주소, PR, 공개 주소, `metrics.json` |
| 9 회고 | `/bumpist:retro` | `retro.md` |

</details>

## 무엇을 따라 만드나요

- **코드**: 4단계에서 [bumpist-code](https://github.com/parksubeom/bumpist-code)의 Next.js 규칙과 스킬을 프로젝트에 설치하고, 그 뒤의 코드는 그 규칙대로 써요.
- **색, 글꼴, 배치**: 사람이 고른 참고 서비스의 DESIGN.md에서 가져와요. DESIGN.md는 [oh-my-design](https://github.com/kwakseongjae/oh-my-design)과 [awesome-design-md](https://github.com/VoltAgent/awesome-design-md)에서 받고, 받은 커밋을 기록해요. 색은 [bumpist-design](https://github.com/parksubeom/bumpist-design) 테마의 자리에 옮긴 뒤 글자 대비(4.5:1)와 디자인 원칙 검사를 통과할 때까지 밝기만 조정해요. 값마다 어디서 왔는지 시안 폴더의 `SOURCE.md`에 남아요. 시안 HTML은 에이전트가 쓰지 않아요. 스크립트가 참고 서비스의 값으로 만들고, 핵심 화면은 oh-my-design이 그려요. 참고 서비스의 로고, 이름, 전용 글꼴은 가져오지 않아요.
- **부품**: 버튼, 입력창, 대화상자 같은 부품 16개는 `@bumpist/ui`를 설치해서 써요. npm에서 받을 수 없으면 같은 16개를 앱 안에 만들어요.
- **데이터 권한**: 2단계에서 정한 "누가 무엇을 볼 수 있는지"를 Supabase의 행 단위 보안 정책으로 만들어요. 0.1.0을 만들 때 생성한 정책을 Postgres(PGlite)에서 돌려, 다른 사람이나 다른 팀의 행에 닿지 않는 것을 시나리오 15개로 확인했어요([#15](https://github.com/parksubeom/bumpist-agents/pull/15)).
- **배포**: GitHub 저장소가 있으면 [bumpist-ship](https://github.com/parksubeom/bumpist-ship)의 워크플로가 PR마다 미리보기 주소를 만들고, 없으면 내 컴퓨터에서 Vercel CLI로 배포해요.

7단계 검사는 이래요. 마지막 하나를 빼고는 모두 통과해야 미리보기로 넘어가요.

| 검사 | 확인하는 것 |
| --- | --- |
| typecheck, lint, test, build | 타입, 코드 규칙, 단위 테스트, 빌드 |
| schemas | `.bumpist/`의 파일 형식 |
| db-policy | 데이터 권한이 2단계의 데이터 모델과 같은지 |
| e2e | 처음부터 끝까지 눌러 보는 테스트 (Playwright) |
| a11y | 키보드와 화면 낭독기로 쓸 수 있는지 |
| review | bumpist-code 규칙에 맞는지 코드 리뷰 |
| visual-qa | impeccable의 디자인 점수. 참고용이라 막지 않아요 |

## 맞지 않는 경우

- Next.js, Supabase, Vercel이 아닌 조합으로 만들고 싶어요.
- 사람 확인 없이 끝까지 자동으로 돌리고 싶어요. 네 번의 확인을 건너뛰는 설정은 없어요.
- 참고 서비스 없이 테마를 처음부터 새로 만들고 싶어요. 지금은 두 아카이브에 있는 디자인 시스템이나 paper 테마에서 시작하는 것만 돼요.

<details>
<summary>다른 도구와 주고받는 파일 형식</summary>

- C4 작업 기록: 단계, 승인, 결정, 화면, 작업, 지표 ([스키마](https://parksubeom.github.io/bumpist-agents/schemas/workspace/v0.json))
- C6 데이터와 권한: 데이터 종류와 읽고 쓸 수 있는 사람 ([스키마](https://parksubeom.github.io/bumpist-agents/schemas/data/v0.json))
- 읽는 것: bumpist-design의 C1 테마와 C2 부품 목록, bumpist-ship의 C5 검사 결과

C2 부품 목록 형식에 맞춘 다른 디자인 시스템도 쓸 수 있어요.

</details>

## Bumpist 저장소

따로 써도 되고, 함께 쓰면 위의 파일 형식으로 서로 이어져요.

| 저장소 | 들어 있는 것 |
| --- | --- |
| [bumpist-code](https://github.com/parksubeom/bumpist-code) | Claude Code가 작업 전에 읽는 프론트엔드 규칙과 스킬 (Vue, React, Next.js) |
| [bumpist-design](https://github.com/parksubeom/bumpist-design) | 디자인 토큰과 React 부품 (`@bumpist/tokens`, `@bumpist/ui`) |
| **bumpist-agents** (여기) | 아이디어를 Next.js 서비스로 만드는 Claude Code 플러그인 |
| [bumpist-ship](https://github.com/parksubeom/bumpist-ship) | GitHub Actions 재사용 워크플로: 검사, Vercel 배포, npm 배포 |
| [claude-distill](https://github.com/parksubeom/claude-distill) | Claude Code 세션에서 알게 된 것과 함정을 기록하는 훅 |

impeccable은 Paul Bakaus의 별도 프로젝트(Apache-2.0)예요. 이 저장소에 들어 있지 않고 따로 설치해요.

oh-my-design(kwakseongjae)과 awesome-design-md(VoltAgent)도 각자의 MIT 프로젝트예요. 이 저장소에는 들어 있지 않아요. oh-my-design은 위의 명령으로 따로 설치해요. 고른 서비스의 DESIGN.md는 화면 설계 단계에서 두 저장소에서 받아 와요.

## 라이선스

MIT
