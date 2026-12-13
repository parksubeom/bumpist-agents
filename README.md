<h1 align="center"><img src="./assets/banner.svg" alt="bumpist-agents" width="100%"></h1>

<p align="center">
  <img alt="상태: v0.1" src="https://img.shields.io/badge/status-v0.1-4F46E5?style=flat-square">
  <img alt="Claude Code 플러그인" src="https://img.shields.io/badge/Claude%20Code-plugin-4F46E5?style=flat-square">
  <img alt="라이선스: MIT" src="https://img.shields.io/badge/license-MIT-555555?style=flat-square">
</p>

<p align="center">
  <a href="#써-보기">써 보기</a> · <a href="#사람이-하는-일">사람이 하는 일</a> · <a href="#이렇게-진행돼요">진행 순서</a> · <a href="#아직-없는-것">아직 없는 것</a> · <a href="#bumpist-저장소">다른 저장소</a>
</p>

아이디어 한 줄을 말하고 질문에 답하기만 하면, Claude Code가 기획부터 공개까지 서비스를 만들어 줘요. 코드를 몰라도 돼요.

## 왜 필요한가요

AI에게 "서비스 하나 만들어 줘"라고만 하면 이런 일이 생겨요.

- 무엇을 만들지 정하기도 전에 코드부터 써요.
- 할 때마다 순서와 품질이 들쭉날쭉해요.
- 대화가 끊기면 처음부터 다시 설명해야 해요.

bumpist-agents는 사람 팀처럼 순서를 지키고, Bumpist의 규칙과 디자인과 검사를 그대로 써요. 단계마다 결과를 파일로 남겨서, 중간에 끊겨도 그 자리부터 이어 가요.

## 써 보기

아래 명령은 터미널이 아니라 [Claude Code](https://claude.com/claude-code) 대화창에 입력해요.

1. bumpist와 화면 품질 도구 [impeccable](https://impeccable.style)을 설치해요. impeccable은 설치 범위를 **user**로 골라 주세요. 그래야 어느 폴더에서든 쓸 수 있어요.

   ```
   /plugin marketplace add parksubeom/bumpist-agents
   /plugin install bumpist@bumpist-agents
   /plugin marketplace add pbakaus/impeccable
   /plugin install impeccable@impeccable
   ```

2. 새 서비스용 **빈 폴더**에서 Claude Code를 열고 시작해요.

   ```
   /bumpist:start
   ```

3. 그다음부터는 질문에 답하고, 보여 주는 화면을 확인하면 돼요. 쉬어 가도 괜찮아요. 다시 열어서 `/bumpist:start` 또는 "이어서 해 줘"라고 하면 멈춘 곳부터 이어 가요.

> [!NOTE]
> 필요한 도구(Node.js, pnpm, git 등)가 없으면 단계마다 무엇을 어떻게 설치하는지 알려 줘요. 계정은 GitHub(코드 보관), Vercel(미리보기와 공개), Supabase(가입과 저장이 필요할 때)를 쓰고, 필요한 순간에 만드는 방법을 안내해요.

## 사람이 하는 일

결정만 해요. 질문은 누르기만 하면 되는 카드로 오고, 추천 답이 맨 앞에 있어요. "모르겠어요"라고 하면 추천대로 가고 그렇게 했다고 적어 둬요.

| 사람이 정해요 | 파이프라인이 정하고 알려 줘요 |
| --- | --- |
| 누구를 위한 서비스인지, 무엇이 성공인지 | 프레임워크와 폴더 구조, 라이브러리 |
| 첫 버전에 넣을 기능 | 데이터 표와 권한 |
| 휴대폰용인지 컴퓨터용인지, 색, 말투 | 부품, 간격, 글자 대비 |
| 화면마다 쓰는 문장 | 테스트, 검사, 커밋 메시지 |
| 저장소, 배포, 공개 여부 | 검사에서 나온 문제를 고치는 방법 |

모든 결정은 `.bumpist/decisions.json`에 남아서, 나중에 "색을 바꾸고 싶어요"라고 하면 그 결정부터 다시 이어 가요. 인터넷에 무언가를 올리는 일(저장소 만들기, 배포, 공개)은 그 대화에서 사람이 카드로 고른 뒤에만 해요.

## 이렇게 진행돼요

1. **인터뷰**: 누가 쓰는지, 무엇이 성공인지 정해요. 👤
2. **기획**: 기능의 우선순위와 데이터, 누가 무엇을 볼 수 있는지 정해요. 👤
3. **화면 설계**: 색과 화면, 화면마다 쓸 문장을 정하고 미리보기 페이지로 봐요. 👤
4. **세팅**: 프로젝트와 데이터베이스를 만들고 처음 띄워 봐요.
5. **작업 나누기**: 만들 것을 작은 작업으로 쪼개요.
6. **만들기**: 화면을 하나씩 만들어요. 핵심 화면은 먼저 보여 줘요.
7. **검사**: 코드, 테스트, 접근성, 데이터 권한, 디자인을 검사해요. 통과하지 못하면 6번으로 돌아가요.
8. **내보내기**: 나만 열 수 있는 미리보기 주소로 직접 써 보고, 공개할지 정해요. 👤
9. **회고**: 다음 버전과 Bumpist를 위한 교훈을 남겨요.

👤 표시가 있는 단계는 사람이 확인해야 다음으로 넘어가요.

<details>
<summary>같은 흐름을 그림으로 보기</summary>

```mermaid
flowchart TD
  idea(["아이디어 한 줄"]) --> s1["1 인터뷰"]
  s1 --> g0{{"사람 확인"}}
  g0 --> s2["2 기획"]
  s2 --> g1{{"사람 확인"}}
  g1 --> s3["3 화면 설계"]
  s3 --> g2{{"사람 확인<br/>미리보기 페이지"}}
  g2 --> s4["4 세팅"]
  s4 --> s5["5 작업 나누기"]
  s5 --> s6["6 만들기"]
  s6 --> s7{"7 검사"}
  s7 -- "고칠 점" --> s6
  s7 -- "통과" --> s8["8 내보내기"]
  s8 --> g3{{"사람 확인<br/>미리보기 주소"}}
  g3 -- "고칠 점" --> s6
  g3 -- "공개" --> s9["9 회고"]
```

</details>

<details>
<summary>단계별 명령과 남기는 파일</summary>

보통은 `/bumpist:start` 하나로 충분해요. 단계 명령은 한 단계만 다시 할 때 써요. 파일은 서비스 폴더의 `.bumpist/`에 모여요.

| 단계 | 명령 | 남기는 것 |
| --- | --- | --- |
| 시작·이어 하기 | `/bumpist:start` | `state.json`, `decisions.json` |
| 1 인터뷰 | `/bumpist:brief` | `brief.md` |
| 2 기획 | `/bumpist:spec` | `prd.md`, `data-model.json` |
| 3 화면 설계 | `/bumpist:design` | `PRODUCT.md`, `DESIGN.md`, `screens.json`, `catalog.json`, `tokens/`, `preview/` |
| 4 세팅 | `/bumpist:scaffold` | Next.js 프로젝트, `supabase/migrations/`, CI |
| 5 작업 나누기 | `/bumpist:plan` | `tasks.json` |
| 6 만들기 | `/bumpist:build` | 작업마다 커밋 하나 |
| 7 검사 | `/bumpist:verify` | `quality.json` |
| 8 내보내기 | `/bumpist:ship` | 미리보기 주소, PR, 공개 주소, `metrics.json` |
| 9 회고 | `/bumpist:retro` | `retro.md` |

</details>

## 품질은 이렇게 지켜요

- **코드**: [bumpist-code](https://github.com/parksubeom/bumpist-code)의 템플릿과 규칙을 프로젝트에 그대로 깔고, 그 규칙대로 써요.
- **디자인**: [bumpist-design](https://github.com/parksubeom/bumpist-design)의 토큰 빌드가 글자 대비(4.5:1)와 디자인 원칙을 통과한 색만 내보내요. 브랜드 색이 기준에 못 미치면 조금 진하게 맞추고 알려 드려요.
- **부품**: 버튼, 입력창, 대화상자 같은 부품 16개는 bumpist-design의 `@bumpist/ui`를 설치해서 써요. 키보드와 화면 낭독기 동작은 Radix가 맞춰요.
- **화면**: impeccable이 그 디자인 안에서 화면을 다듬고, 빈 화면과 오류 상태까지 챙기고, 검사 단계에서 점수를 매겨요.
- **데이터**: 기획에서 정한 "누가 무엇을 볼 수 있는지"가 그대로 데이터베이스 권한(행 단위 보안)이 돼요. 다른 사람의 데이터는 보이지 않아요.
- **검사**: 타입, 린트, 테스트, 빌드, 처음부터 끝까지 눌러 보는 테스트, 접근성, 데이터 권한, 규칙 기반 코드 리뷰를 모두 통과해야 미리보기를 보여 드려요. CI와 배포는 [bumpist-ship](https://github.com/parksubeom/bumpist-ship)의 공용 워크플로를 써요.

## 아직 없는 것

- 테마는 아직 bumpist-design의 paper 하나예요. 브랜드 색을 넣으면 그 위에서 서비스 전용 테마를 만들어요.
- GitHub 저장소 없이 진행하면 미리보기와 공개를 내 컴퓨터에서 Vercel CLI로 해요. 저장소가 있으면 bumpist-ship의 배포 워크플로가 PR마다 미리보기 주소를 달아 줘요.
- 디자인 점수(visual-qa)는 아직 참고용이에요. 사람 점수와 비교해 믿을 만해지면 막는 검사로 바꿀 거예요.

## 이런 경우엔 안 맞아요

- Claude Code를 쓰지 않아요.
- Next.js가 아닌 프레임워크로 만들고 싶어요.
- 사람 확인 없이 끝까지 자동으로 돌리고 싶어요.

<details>
<summary>다른 도구가 읽는 파일 형식</summary>

- C4 작업 기록: 단계, 승인, 결정, 화면, 작업, 지표 ([스키마](https://parksubeom.github.io/bumpist-agents/schemas/workspace/v0.json))
- C6 데이터·권한: 데이터 종류와 읽고 쓸 수 있는 사람 ([스키마](https://parksubeom.github.io/bumpist-agents/schemas/data/v0.json))
- 읽는 것: bumpist-design의 C1 테마와 C2 부품 목록, bumpist-ship의 C5 검사 결과

부품 목록 형식(C2)만 맞추면 다른 디자인 시스템도 쓸 수 있어요.

</details>

## Bumpist 저장소

하나만 골라 써도 되고, 함께 쓰면 서로 파일을 주고받아요.

| 저장소 | 하는 일 |
| --- | --- |
| [bumpist-design](https://github.com/parksubeom/bumpist-design) | 색만 바꾸면 되는 디자인 시스템 |
| **bumpist-agents (지금 보는 곳)** | 아이디어에서 공개까지 가는 작업 순서 |
| [bumpist-code](https://github.com/parksubeom/bumpist-code) | AI가 같은 방식으로 코드를 쓰게 하는 룰북 |
| [bumpist-ship](https://github.com/parksubeom/bumpist-ship) | 파일 하나로 붙이는 자동 검사 |
| [claude-distill](https://github.com/parksubeom/claude-distill) | Claude가 배운 것을 자동으로 기록 |

impeccable은 Paul Bakaus의 별도 프로젝트(Apache-2.0)로, 따로 설치해서 함께 써요.

## 라이선스

MIT
