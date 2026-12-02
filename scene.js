// 바뀔 수 있는 값은 이 파일 위쪽에 모은다.

// 장면 넘기기 버튼을 누르면 대신 보내는 메타 요청 문구.
// 채팅에 그대로 보이므로, 플레이어 캐릭터의 행동과 말처럼 써서 흐름을 덜 깨게 했다.
// 어떤 후보가 나올지는 문구보다 그때그때의 상황에 따라 달랐다 (docs/DEV_LOG.md 2026-12-01).
const META_REQUEST = '*잠시 숨을 고르며 주위를 둘러본다.* 이 장면은 이쯤에서 마무리하고… 다음 장면으로 넘어가 보자. 다음 장면 후보 몇 가지만 번호로 보여 줘.';

// 번호 목록 한 줄. 예: "1. 엘리베이터 사건이 해결되고 …"
const CHOICE_LINE = /^\s*(\d+)[.)]\s*(.+)$/;

// 답변 글자에서 "숫자."로 시작하는 줄을 골라 선택지로 만든다.
// AI가 답변 전체를 지문으로 쓰면 번호 목록이 <ol>이 아니라 글자로 와서 이렇게 읽는다.
// 굵은 제목이 따로 없으므로 줄 전체를 제목으로 쓴다.
function parseChoiceLines(text) {
  return text
    .split('\n')
    .map((line) => line.match(CHOICE_LINE))
    .filter(Boolean)
    .map((match) => ({ number: Number(match[1]), title: match[2].trim(), description: '' }));
}
