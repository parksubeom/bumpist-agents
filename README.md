<h1 align="center"><img src="./assets/banner.svg" alt="bumpist-agents" width="100%"></h1>

<p align="center">
  <img alt="버전 0.2.0" src="https://img.shields.io/badge/version-0.2.0-4F46E5?style=flat-square">
  <img alt="라이선스: MIT" src="https://img.shields.io/badge/license-MIT-555555?style=flat-square">
</p>

만들고 싶은 서비스를 한 줄로 말하면 Claude Code가 질문을 하면서 기획, 화면, 코드, 배포를 차례로 진행해요. 사람은 질문에 답하고 화면을 보고 골라요. 처음에 개발 경험을 물어요. 처음이라고 답하면 기술 용어 없이 설명해요.

> [!NOTE]
> 0.2.0이에요. 실제 서비스 하나를 4단계(세팅)까지 만들어 봤어요. 처음부터 끝까지 만들어 본 적은 아직 없어요. 막히면 [이슈](https://github.com/parksubeom/bumpist-agents/issues)로 알려 주세요.

## 써 보기

1. [Claude Code](https://claude.com/claude-code)를 설치해요.
2. 터미널에 아래 다섯 줄을 붙여 넣어요. Bumpist와 화면 도구 두 개(impeccable, oh-my-design)가 설치돼요. 끝나면 Claude Code를 다시 열어요.

   ```sh
   claude plugin marketplace add parksubeom/bumpist-agents
   claude plugin install bumpist@bumpist-agents
   claude plugin marketplace add pbakaus/impeccable
   claude plugin install impeccable@impeccable
   npx oh-my-design-cli@latest install-skills --agent claude-code --all --global
   ```

3. 새 서비스용 빈 폴더를 만들고, 그 폴더에서 Claude Code를 열어 입력해요.

   ```
   /bumpist:start
   ```

4. 질문에 답해요. 중간에 멈췄으면 다시 열고 "이어서 해 줘"라고 하면 돼요.

Node.js나 git이 없으면 필요한 단계에서 설치하는 법을 알려 줘요. GitHub, Vercel, Supabase 계정도 마찬가지예요.

## 질문은 보기로 와요

추천하는 보기가 맨 앞에 있어요. 잘 모르겠으면 "추천대로 해 줘"라고 하면 돼요.

```
수집한 이메일은 얼마나 보관할까요?
● 출시 메일 발송 후 30일 뒤 삭제 (추천)
○ 1년 보관, 다음 소식도 보냄
```

프레임워크, 데이터 권한, 테스트 같은 기술 선택은 플러그인이 정하고 이유를 남겨요. 저장소 만들기, 배포, 공개처럼 인터넷에 올리는 일은 사람이 고른 뒤에만 해요.

## 화면은 보고 골라요

Toss, Linear, Stripe 같은 실제 서비스의 디자인 시스템으로 시안 3개를 만들어 브라우저에 띄워요. 마음에 드는 시안을 고르고 보내면 그 시안으로 화면을 만들어요.

![시안 고르기 페이지. 검사 결과 화면 시안 3개가 나란히 있다. 어둡게를 누르자 세 시안이 어두운 화면으로 바뀌고, A 시안을 고른 뒤 메모를 써서 보내면 '보냈어요'가 나온다](assets/process/choose-flow.png)

## 진행 순서

1. **인터뷰**: 누가 쓰는지, 무엇이 되면 성공인지 정해요. (사람 확인)
2. **기획**: 첫 버전에 넣을 기능을 정해요. (사람 확인)
3. **화면 설계**: 화면과 문구를 정하고 시안을 골라요. (사람 확인)
4. **세팅**: 프로젝트를 만들고 처음 띄워 봐요.
5. **작업 나누기**: 만들 것을 작은 작업으로 쪼개요.
6. **만들기**: 작업을 하나씩 만들어요.
7. **검사**: 테스트와 접근성 검사를 돌려요. 실패하면 6단계로 돌아가 고쳐요.
8. **내보내기**: 나만 열 수 있는 주소로 써 보고 공개할지 정해요. (사람 확인)
9. **회고**: 다음 버전에 할 일을 적어요.

(사람 확인)이 붙은 단계는 사람이 넘기겠다고 해야 다음으로 가요.

## 맞지 않는 경우

- Next.js, Supabase, Vercel이 아닌 조합으로 만들고 싶어요.
- 사람 확인 없이 끝까지 자동으로 돌리고 싶어요.
- 참고할 서비스 없이 디자인을 처음부터 새로 만들고 싶어요.

## 더 알아보기

- [실제로 만든 과정](docs/process.md): 쇼츠 프리플라이트를 4단계까지 만든 기록과 화면
- [어떻게 동작하나요](docs/how-it-works.md): 사람과 플러그인이 각각 정하는 것, 단계별 명령과 남는 파일, 검사 항목

| 다른 Bumpist 저장소 | 들어 있는 것 |
| --- | --- |
| [bumpist-code](https://github.com/parksubeom/bumpist-code) | Claude Code가 작업 전에 읽는 프론트엔드 규칙 |
| [bumpist-design](https://github.com/parksubeom/bumpist-design) | 색, 간격 같은 디자인 값과 버튼 같은 부품 |
| [bumpist-ship](https://github.com/parksubeom/bumpist-ship) | 저장소에 자동 검사와 배포를 붙이는 설정 |
| [claude-distill](https://github.com/parksubeom/claude-distill) | Claude Code가 작업하며 알게 된 것과 함정을 기록하는 훅 |

## 라이선스

MIT. impeccable(Apache-2.0), oh-my-design(MIT), awesome-design-md(MIT)는 각자의 프로젝트이고 이 저장소에 들어 있지 않아요.
