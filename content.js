// 제타 채팅은 frame.pingpong.ai iframe 안에 있다. 확장은 이 iframe 안에서 실행된다.
console.log('[장면 모드] 실행됨', location.href);

const END_BUTTON_ID = 'scene-mode-end-button';

// 장면 끝내기 버튼을 화면 오른쪽 위(제목 줄 아래)에 띄운다.
// 제타 화면 요소 안에 끼워 넣지 않고 따로 띄워서, 제타가 화면을 다시 그려도 사라지지 않게 한다.
// 아래쪽은 선택지 목록과 버튼 줄 때문에 높이가 자주 바뀌어 위쪽에 둔다.
function addEndButton() {
  if (document.getElementById(END_BUTTON_ID)) return;

  const button = document.createElement('button');
  button.id = END_BUTTON_ID;
  button.type = 'button';
  button.textContent = '장면 끝내기';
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

  // 3단계에서 메타 요청 전송을 연결한다. 지금은 눌렸는지만 확인한다.
  button.addEventListener('click', () => {
    console.log('[장면 모드] 장면 끝내기 버튼 누름');
  });

  document.body.appendChild(button);
}

addEndButton();
