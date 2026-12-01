// 제타 채팅은 frame.pingpong.ai iframe 안에 있다. 확장은 이 iframe 안에서 실행된다.
// scene.js(문구), zeta-dom.js(제타 화면 읽기)가 먼저 실행되고 이 파일이 마지막에 실행된다 (manifest.json).
console.log('[장면 모드] 실행됨', location.href);

const NEXT_BUTTON_ID = 'scene-mode-next-button';
const NEXT_BUTTON_TEXT = '장면 넘기기';

// 장면 넘기기 버튼을 화면 오른쪽 위(제목 줄 아래)에 띄운다.
// 제타 화면 요소 안에 끼워 넣지 않고 따로 띄워서, 제타가 화면을 다시 그려도 사라지지 않게 한다.
// 아래쪽은 선택지 목록과 버튼 줄 때문에 높이가 자주 바뀌어 위쪽에 둔다.
function addNextButton() {
  if (document.getElementById(NEXT_BUTTON_ID)) return;

  const button = document.createElement('button');
  button.id = NEXT_BUTTON_ID;
  button.type = 'button';
  button.textContent = NEXT_BUTTON_TEXT;
  button.style.cssText = [
    'position: fixed',
    'top: 72px',
    'right: 16px',
    'z-index: 9999',
    'padding: 8px 14px',
    'border: none',
    'border-radius: 999px',
    'background: #6d5dfc',
    'color: #fff',
    'font-size: 13px',
    'font-weight: 600',
    'box-shadow: 0 2px 8px rgba(0, 0, 0, 0.4)',
    'cursor: pointer',
  ].join(';');

  button.addEventListener('click', onNextButtonClick);
  document.body.appendChild(button);
}

// 버튼을 누르면 메타 요청을 대신 보낸다. 보낼 수 없는 상황이면 버튼 글자로 안내한다.
// 답변 중인지를 먼저 본다. 선택지가 켜져 있어도 답변 중이면 끝날 때까지 기다리게 한다.
function onNextButtonClick() {
  if (isGenerating()) {
    showNotice('답변이 끝나면 눌러 주세요');
    return;
  }
  if (!findInput()) {
    showNotice('직접 입력을 눌러 주세요');
    return;
  }
  sendMessage(META_REQUEST);
  console.log('[장면 모드] 메타 요청 전송');
  waitForAnswer();
}

// 메타 요청을 보낸 뒤 답변이 끝날 때까지 기다렸다가 선택지를 읽는다.
// 보낸 직후에는 이전 답변의 버튼 줄이 아직 남아 있어서, 바로 확인하면 "이미 끝났다"고 착각한다.
// 그래서 "답변 시작(생성 중이 됨)"을 먼저 보고, 그다음 "답변 끝(생성 중이 아님)"을 본다.
let answerObserver = null;

function waitForAnswer() {
  if (answerObserver) answerObserver.disconnect();

  let started = false;
  answerObserver = new MutationObserver(() => {
    if (!started) {
      started = isGenerating();
      return;
    }
    if (isGenerating()) return;

    answerObserver.disconnect();
    answerObserver = null;
    onAnswerDone();
  });
  // 화면 어디가 바뀌든 알 수 있게 body 전체를 지켜본다. 답변이 끝나면 바로 그만 지켜본다.
  answerObserver.observe(document.body, { childList: true, subtree: true, attributes: true });
}

// 4단계: 읽은 선택지를 콘솔에 출력만 한다. 5단계에서 버튼으로 바꾼다.
function onAnswerDone() {
  const choices = readLastChoices();
  console.log('[장면 모드] 선택지', choices);
}

// 안내 문구를 버튼에 2초 동안 보여 준다.
// 채팅 iframe의 sandbox에 팝업 허용이 없어 alert 대신 버튼 글자를 쓴다.
function showNotice(text) {
  const button = document.getElementById(NEXT_BUTTON_ID);
  button.textContent = text;
  setTimeout(() => {
    button.textContent = NEXT_BUTTON_TEXT;
  }, 2000);
}

addNextButton();
