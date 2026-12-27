# 어떻게 동작하나요

[README로 돌아가기](../README.md)

## 준비물

- [Claude Code](https://claude.com/claude-code)
- Node.js, pnpm, git, GitHub CLI: 단계마다 시작하기 전에 있는지 확인하고, 없으면 설치하는 법을 알려 줘요.
- 계정: GitHub(코드 보관), Vercel(미리보기와 공개), Supabase(가입이나 저장이 필요한 서비스일 때). 필요한 단계에서 만드는 법을 알려 줘요.

## 설치와 시작

설치 명령은 [README](../README.md#써-보기)에 있어요. Claude Code 대화창에서 `/plugin`으로 설치해도 돼요. 그때는 impeccable의 설치 범위를 user로 골라야 어느 폴더에서든 쓸 수 있어요.

화면 설계 단계에는 [oh-my-design](https://github.com/kwakseongjae/oh-my-design)도 필요해요. 핵심 화면을 그리고 검사하는 스킬과 리뷰 역할이 들어 있어요. README의 설치 명령은 내 사용자 폴더(`~/.claude`)에만 설치해요. 서비스 폴더에는 파일을 만들지 않아요. 설치한 뒤에는 Claude Code를 다시 열어요.

`/bumpist:start`를 입력하면 처음에 개발을 해 본 적이 있는지 물어요. 처음이라고 답하면 기술 용어 없이 설명해요. 중간에 멈춰도 다시 열어서 `/bumpist:start`나 "이어서 해 줘"라고 하면 멈춘 단계부터 이어 가요. 진행 상황은 서비스 폴더의 `.bumpist/`에 파일로 남아요.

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
7. **검사**: [검사 항목](#무엇을-따라-만드나요)을 돌려요. 통과하지 못하면 고칠 작업을 만들어 6단계로 돌아가요.
8. **내보내기**: 나만 열 수 있는 미리보기 주소로 직접 써 보고, 공개할지 정해요. (사람 확인)
9. **회고**: 무엇이 다시 돌아갔는지, 다음 버전에 무엇을 할지 적어요.

(사람 확인)이 붙은 단계는 사람이 결과를 보고 넘기겠다고 해야 다음으로 가요. 보통은 `/bumpist:start` 하나로 충분하고, 단계 명령은 한 단계만 다시 할 때 써요.

## 단계별 명령과 남기는 파일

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

## 다른 도구와 주고받는 파일 형식

- C4 작업 기록: 단계, 승인, 결정, 화면, 작업, 지표 ([스키마](https://parksubeom.github.io/bumpist-agents/schemas/workspace/v0.json))
- C6 데이터와 권한: 데이터 종류와 읽고 쓸 수 있는 사람 ([스키마](https://parksubeom.github.io/bumpist-agents/schemas/data/v0.json))
- 읽는 것: bumpist-design의 C1 테마와 C2 부품 목록, bumpist-ship의 C5 검사 결과

C2 부품 목록 형식에 맞춘 다른 디자인 시스템도 쓸 수 있어요.

## 함께 쓰는 도구

impeccable은 Paul Bakaus의 별도 프로젝트(Apache-2.0)예요. 이 저장소에 들어 있지 않고 따로 설치해요.

oh-my-design(kwakseongjae)과 awesome-design-md(VoltAgent)도 각자의 MIT 프로젝트예요. 이 저장소에는 들어 있지 않아요. oh-my-design은 README의 설치 명령으로 따로 설치해요. 고른 서비스의 DESIGN.md는 화면 설계 단계에서 두 저장소에서 받아 와요.
