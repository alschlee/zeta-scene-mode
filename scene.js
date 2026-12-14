// 바뀔 수 있는 값은 이 파일 위쪽에 모은다.

// 장면 넘기기 버튼을 누르면 대신 보내는 메타 요청 문구.
// 채팅에 그대로 보이므로, 플레이어 캐릭터의 행동과 말처럼 써서 흐름을 덜 깨게 했다.
// 어떤 후보가 나올지는 문구보다 그때그때의 상황에 따라 달랐다 (docs/DEV_LOG.md 2026-12-01).
const META_REQUEST = '*잠시 숨을 고르며 주위를 둘러본다.* 이 장면은 이쯤에서 마무리하고… 다음 장면으로 넘어가 보자. 다음 장면 후보 몇 가지만 번호로 보여 줘.';

// 지루할 때 새 사건으로 넘어가는 버튼. hook은 지문 끝에 붙는 사건의 첫 줄.
// 이야기 밖 요청을 거부하는 방도 이야기 안의 지문은 받아들였다.
const SCENE_EVENTS = [
  { label: '뜻밖의 만남', hook: '예상치 못한 사람이 나타났다' },
  { label: '비밀이 드러남', hook: '숨겨져 있던 비밀 하나가 드러났다' },
  { label: '일이 터짐', hook: '아무도 예상하지 못한 일이 벌어졌다' },
  { label: '낯선 곳으로', hook: '한 번도 가 본 적 없는 곳에 가게 됐다' },
];

// 짧게 건너뛰면 처음 장면의 장소로 돌아간 적이 있어서 며칠을 건너뛴다.
const EVENT_TIME = '며칠 뒤';

// 예: "*그렇게 그 장면은 끝났다. 며칠 뒤. 그리고 그날, 예상치 못한 사람이 나타났다.*"
function buildEventOpening(event) {
  return `*그렇게 그 장면은 끝났다. ${EVENT_TIME}. 그리고 그날, ${event.hook}.*`;
}

// 번호 목록 한 줄. 예: "1. 엘리베이터 사건이 해결되고 …"
const CHOICE_LINE = /^\s*(\d+)[.)]\s*(.+)$/;

// 번호만 있는 줄. 예: "1."
const NUMBER_ONLY_LINE = /^\s*(\d+)[.)]\s*$/;

// 답변 글자에서 "숫자."로 시작하는 줄을 골라 선택지로 만든다.
// AI가 답변 전체를 지문으로 쓰면 번호 목록이 <ol>이 아니라 글자로 와서 이렇게 읽는다.
// 번호와 내용이 다른 줄로 올 때도 있다. 예: "1." 다음 줄에 "(다음 날 아침, …)"
function parseChoiceLines(text) {
  const lines = text.split('\n').filter((line) => line.trim());
  const choices = [];

  lines.forEach((line, i) => {
    const sameLine = line.match(CHOICE_LINE);
    const numberOnly = line.match(NUMBER_ONLY_LINE);
    if (sameLine) {
      choices.push(makeLineChoice(sameLine[1], sameLine[2]));
    } else if (numberOnly && lines[i + 1] && !CHOICE_LINE.test(lines[i + 1])) {
      choices.push(makeLineChoice(numberOnly[1], lines[i + 1]));
    }
  });
  return choices;
}

// 굵은 제목이 따로 없으므로 줄 전체를 제목으로 쓴다. "( … )"로 감싸여 있으면 괄호를 벗긴다.
function makeLineChoice(number, text) {
  const title = text.trim().replace(/^\((.*)\)$/, '$1');
  return { number: Number(number), title, description: '' };
}
