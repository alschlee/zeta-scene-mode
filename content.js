// 제타 채팅은 frame.pingpong.ai iframe 안에 있다. 확장은 이 iframe 안에서 실행된다.
// scene.js(문구), zeta-dom.js(제타 화면 읽기)가 먼저 실행되고 이 파일이 마지막에 실행된다 (manifest.json).
console.log('[장면 모드] 실행됨', location.href);

const NEXT_BUTTON_ID = 'scene-mode-next-button';
const NEXT_BUTTON_TEXT = '✦ 장면 넘기기';
const WAITING_TEXT = '다음 장면 준비 중…';
const CHOICE_PANEL_ID = 'scene-mode-choice-panel';
const REOPEN_BUTTON_ID = 'scene-mode-reopen-button';

// 장면 넘기기 버튼을 화면 오른쪽 위(제목 줄 아래)에 띄운다.
// 제타 화면 요소 안에 끼워 넣지 않고 따로 띄워서, 제타가 화면을 다시 그려도 사라지지 않게 한다.
// 아래쪽은 버튼 줄(↻ 등)을 가려서 위쪽에 두고, 광고가 뜨면 제목 줄이 내려와 덮어서 조금 내려 둔다.
function addNextButton() {
  if (document.getElementById(NEXT_BUTTON_ID)) return;

  const button = document.createElement('button');
  button.id = NEXT_BUTTON_ID;
  button.type = 'button';
  button.textContent = NEXT_BUTTON_TEXT;
  button.style.cssText = [
    'position: fixed',
    'top: 100px',
    'right: 16px',
    'z-index: 9999',
    'padding: 8px 14px',
    'border: 1px solid rgba(109, 93, 252, 0.5)',
    'border-radius: 999px',
    'background: rgba(31, 31, 36, 0.85)',
    'backdrop-filter: blur(6px)',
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
  closeChoicePanel();
  removeReopenButton();
  sendMessage(META_REQUEST);
  console.log('[장면 모드] 메타 요청 전송');
  setWaiting(true);
  waitForAnswer();
}

// 메타 요청을 보내고 후보를 기다리는 중인지. 기다리는 동안 버튼에 "다음 장면 준비 중…"을 보여 준다.
// 답변이 나오는 동안 아무 표시가 없으면 패널이 갑자기 뜨는 것처럼 느껴져서 넣었다.
let waiting = false;

function setWaiting(value) {
  waiting = value;
  resetButtonText();
}

function resetButtonText() {
  document.getElementById(NEXT_BUTTON_ID).textContent = waiting ? WAITING_TEXT : NEXT_BUTTON_TEXT;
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

// 답변이 끝나면 선택지를 읽어 버튼 패널로 보여 준다.
function onAnswerDone() {
  setWaiting(false);
  const choices = readLastChoices();
  console.log('[장면 모드] 선택지', choices);
  showChoicePanel(choices);
}

// 입력창 바로 위 가운데에 후보 패널을 띄운다. 후보마다 버튼 하나.
// 유저의 눈이 있는 화면 아래쪽이고, 제타 선택지도 이 자리에 후보를 보여 준다.
// 장면 넘기기 버튼과 같은 이유로, 제타 화면 안에 끼워 넣지 않고 따로 띄운다.
function showChoicePanel(choices) {
  closeChoicePanel();
  removeReopenButton();
  shownChoices = choices;

  // 입력창(아래쪽 영역)을 가리지 않게 그 윗변에서 8px 위에 띄운다. 못 찾으면 80px.
  const bottom = (getBottomDockHeight() ?? 72) + 8;

  const panel = document.createElement('div');
  panel.id = CHOICE_PANEL_ID;
  panel.style.cssText = [
    'position: fixed',
    `bottom: ${bottom}px`,
    'left: 50%',
    'z-index: 9999',
    'width: 480px',
    'max-width: calc(100vw - 32px)',
    'max-height: 50vh',
    'overflow-y: auto',
    'padding: 12px',
    'border-radius: 16px',
    'background: #1f1f24',
    'box-shadow: 0 -4px 20px rgba(0, 0, 0, 0.5)',
    'color: #fff',
    'font-size: 13px',
    // 아래에서 살짝 올라오며 나타난다. 처음엔 12px 아래, 투명한 상태로 시작한다.
    'opacity: 0',
    'transform: translate(-50%, 12px)',
    'transition: opacity 0.2s ease, transform 0.2s ease',
  ].join(';');

  panel.appendChild(createPanelHeader());

  if (choices.length === 0) {
    const message = document.createElement('p');
    message.textContent = 'AI가 후보를 주지 않았어요. 새로운 사건으로 넘어가 보세요.';
    message.style.cssText = 'margin: 8px 0 0; color: rgba(255, 255, 255, 0.7); line-height: 1.4';
    panel.appendChild(message);
  }

  for (const choice of choices) {
    panel.appendChild(createChoiceButton(choice));
  }
  panel.appendChild(createEventRow());

  document.body.appendChild(panel);

  // 화면에 붙인 다음 프레임에 제자리로 옮겨야 transition이 움직임으로 보인다.
  requestAnimationFrame(() => {
    panel.style.opacity = '1';
    panel.style.transform = 'translate(-50%, 0)';
  });
}

// 패널 맨 위 줄: 제목과 닫기(✕) 버튼.
// 고르지 않고 대화를 그냥 이어 가고 싶을 때 닫을 수 있게 한다.
function createPanelHeader() {
  const header = document.createElement('div');
  header.style.cssText = 'display: flex; justify-content: space-between; align-items: center';

  const title = document.createElement('span');
  title.textContent = '다음 장면 고르기';
  title.style.cssText = 'font-weight: 600';

  const closeButton = document.createElement('button');
  closeButton.type = 'button';
  closeButton.textContent = '✕';
  closeButton.style.cssText = 'border: none; background: none; color: #fff; font-size: 14px; cursor: pointer';
  closeButton.addEventListener('click', onPanelCloseClick);

  header.append(title, closeButton);
  return header;
}

// 후보 하나를 버튼으로 만든다. 설명이 있으면 제목은 굵게, 설명은 다음 줄에 흐리게 보여 준다.
// AI가 만든 글자라서 innerHTML이 아니라 textContent로 넣는다. 글자 속에 태그가 있어도 실행되지 않는다.
function createChoiceButton(choice) {
  const button = document.createElement('button');
  button.type = 'button';

  const title = document.createElement('div');
  title.textContent = `${choice.number}. ${choice.title}`;
  button.appendChild(title);

  // 지문 안 글자로 온 후보는 설명이 따로 없어서 제목 한 줄만 보여 준다.
  if (choice.description) {
    title.style.fontWeight = '600';
    const description = document.createElement('div');
    description.textContent = choice.description;
    description.style.cssText = 'margin-top: 2px; color: rgba(255, 255, 255, 0.6)';
    button.appendChild(description);
  }

  button.style.cssText = [
    'display: block',
    'width: 100%',
    'margin-top: 6px',
    'padding: 8px 10px',
    // 제타 선택지 후보 상자처럼 보라빛 테두리와 배경을 쓴다.
    'border: 1px solid rgba(109, 93, 252, 0.35)',
    'border-radius: 12px',
    'background: rgba(109, 93, 252, 0.14)',
    'color: #fff',
    'font-size: 13px',
    'line-height: 1.4',
    'text-align: left',
    'cursor: pointer',
  ].join(';');

  button.addEventListener('click', () => onChoiceClick(choice));
  return button;
}

// 후보를 누르면 "N번"을 보낸다. 직접 플레이할 때 "2번"을 보내 장면이 넘어가는 것을 확인했다.
function onChoiceClick(choice) {
  // <ol>로 온 후보는 제목이 "공방전"처럼 짧아서, 이야기처럼 읽히는 설명 문장을 보여 준다.
  sendSceneMessage(`${choice.number}번`, choice.description || choice.title);
}

// 후보 버튼과 사건 버튼이 함께 쓴다.
// 보낼 수 없는 상황이면 장면 넘기기 버튼에 안내를 띄우고, 다시 고를 수 있게 패널은 그대로 둔다.
function sendSceneMessage(text, transitionText) {
  if (isGenerating()) {
    showNotice('답변이 끝나면 눌러 주세요');
    return;
  }
  if (!findInput()) {
    showNotice('직접 입력을 눌러 주세요');
    return;
  }
  sendMessage(text);
  console.log('[장면 모드] 전송', text);
  closeChoicePanel();
  playSceneTransition(transitionText);
}

// 후보가 지루하거나 없을 때 새 사건으로 넘어가는 버튼 줄.
function createEventRow() {
  const row = document.createElement('div');
  row.style.cssText = 'margin-top: 12px; padding-top: 10px; border-top: 1px solid rgba(255, 255, 255, 0.1)';

  const label = document.createElement('div');
  label.textContent = '새로운 사건으로';
  label.style.cssText = 'margin-bottom: 6px; font-size: 12px; color: rgba(255, 255, 255, 0.6)';
  row.appendChild(label);

  for (const event of SCENE_EVENTS) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = event.label;
    button.style.cssText = [
      'margin: 0 6px 6px 0',
      'padding: 6px 12px',
      'border: 1px solid rgba(109, 93, 252, 0.35)',
      'border-radius: 999px',
      'background: rgba(109, 93, 252, 0.14)',
      'color: #fff',
      'font-size: 12px',
      'cursor: pointer',
    ].join(';');
    button.addEventListener('click', () => sendSceneMessage(buildEventOpening(event), `${EVENT_TIME}, ${event.hook}`));
    row.appendChild(button);
  }
  return row;
}

// 후보 패널이 떠 있을 때 리롤하거나 ◀ ▶로 다른 답변으로 넘기면, 뒤의 답변이 바뀌어 패널의 번호가 어긋난다.
// 옛 패널을 닫고, 바뀐 답변의 후보로 다시 띄운다.
// 버튼은 답변마다 제타가 새로 그려서, 버튼이 아니라 document에서 클릭을 듣는다.
// 마지막 인자 true(캡처 단계)는 제타가 클릭 전달을 멈추더라도 먼저 알기 위해서다.
document.addEventListener('click', (event) => {
  if (!document.getElementById(CHOICE_PANEL_ID)) return;
  if (isRegenerateButton(event.target)) {
    // 리롤: 새 답변이 끝나면 후보를 다시 읽는다.
    closeChoicePanel();
    setWaiting(true);
    waitForAnswer();
  } else if (isAnswerNavButton(event.target)) {
    // 넘기기: 제타가 슬라이드를 넘긴 다음에 읽어야 해서, 잠깐 뒤에 보이는 답변의 후보로 다시 띄운다.
    closeChoicePanel();
    setTimeout(onAnswerDone, 300);
  }
}, true);

// ── 장면 전환 연출 ──
// 후보를 고르면 뒤의 채팅이 흐려지고 색이 빠지며, 가운데에 고른 장면이 떠오른다.
// 웹소설 챕터가 넘어가듯 "여기서 장면이 바뀐다"를 보여 준다. 검은 막 대신 흐리게 해서 이야기 위에 겹쳐진 느낌을 준다.
// 막은 정해진 시간이 아니라, AI의 새 답변 칸이 생기는 순간에 걷힌다. 그래서 걷히면 바로 새 장면이 이어진다.
// pointer-events: none으로 두어, 연출이 떠 있는 동안에도 화면 클릭을 막지 않는다.
const TRANSITION_MIN_MS = 800; // 너무 빨리 걷히지 않게 최소로 보여 주는 시간
const TRANSITION_MAX_MS = 2000; // AI가 늦어도 이 시간이 지나면 걷는다
const TRANSITION_FADE_MS = 400;

function playSceneTransition(text) {
  const overlay = createTransitionOverlay(text);
  document.body.appendChild(overlay);
  const shownAt = Date.now();

  // 다음 프레임에 값을 바꿔야 transition이 움직임으로 보인다.
  requestAnimationFrame(() => {
    overlay.style.opacity = '1';
    overlay.querySelector('[data-role="content"]').style.cssText += ';opacity: 1; transform: translateY(0)';
  });

  // 새 장면이 시작됐는지 지켜본다.
  // 보낸 직후에는 마지막 상자가 아직 이전 답변(후보 목록)이라, 바로 보면 "AI 답변이 있다"고 착각한다.
  // 그래서 먼저 내 "N번" 메시지가 마지막에 붙는 걸 보고, 그다음 그 아래 AI 답변 칸이 생기는 걸 본다.
  let sawMyMessage = false;
  let lifted = false;

  const lift = () => {
    if (lifted) return;
    lifted = true;
    observer.disconnect();
    clearTimeout(maxTimer);
    const wait = Math.max(0, TRANSITION_MIN_MS - (Date.now() - shownAt));
    setTimeout(() => {
      overlay.style.opacity = '0';
      setTimeout(() => overlay.remove(), TRANSITION_FADE_MS);
    }, wait);
  };

  const observer = new MutationObserver(() => {
    const last = findLastTurn();
    if (!sawMyMessage) {
      sawMyMessage = isUserTurn(last);
      return;
    }
    if (!isUserTurn(last)) lift();
  });
  observer.observe(document.body, { childList: true, subtree: true });

  const maxTimer = setTimeout(lift, TRANSITION_MAX_MS);
}

// 연출 화면: 흐려진 배경 위에 장식선, 장면 문장, 장식선.
function createTransitionOverlay(text) {
  const overlay = document.createElement('div');
  overlay.style.cssText = [
    'position: fixed',
    'inset: 0',
    'z-index: 10000',
    'display: flex',
    'align-items: center',
    'justify-content: center',
    'padding: 0 32px',
    // 검은 막 대신 뒤의 채팅을 흐리게, 색을 빼고, 조금 어둡게 한다.
    'background: rgba(21, 21, 22, 0.35)',
    'backdrop-filter: blur(6px) grayscale(70%) brightness(0.7)',
    'pointer-events: none',
    'opacity: 0',
    `transition: opacity ${TRANSITION_FADE_MS}ms ease`,
  ].join(';');

  // 문장 묶음은 배경보다 조금 늦게, 아래에서 살짝 떠오르며 나타난다.
  const content = document.createElement('div');
  content.dataset.role = 'content';
  content.style.cssText = [
    'display: flex',
    'flex-direction: column',
    'align-items: center',
    'gap: 14px',
    'color: #fff',
    'text-align: center',
    'opacity: 0',
    'transform: translateY(10px)',
    'transition: opacity 400ms ease 100ms, transform 400ms ease 100ms',
  ].join(';');

  // AI가 만든 글자라서 textContent로 넣는다.
  const heading = document.createElement('div');
  heading.textContent = text;
  heading.style.cssText = [
    'max-width: 400px',
    'font-size: 17px',
    'font-weight: 600',
    'line-height: 1.6',
    'text-shadow: 0 2px 12px rgba(0, 0, 0, 0.6)',
  ].join(';');

  content.append(createOrnament(), heading, createOrnament());
  overlay.appendChild(content);
  return overlay;
}

// ─── ✦ ─── 모양의 장식선.
function createOrnament() {
  const ornament = document.createElement('div');
  ornament.style.cssText = 'display: flex; align-items: center; gap: 10px; color: rgba(255, 255, 255, 0.45); font-size: 10px';

  const line = () => {
    const el = document.createElement('div');
    el.style.cssText = 'width: 48px; height: 1px; background: rgba(255, 255, 255, 0.3)';
    return el;
  };
  const star = document.createElement('span');
  star.textContent = '✦';

  ornament.append(line(), star, line());
  return ornament;
}

function closeChoicePanel() {
  document.getElementById(CHOICE_PANEL_ID)?.remove();
}

// ── 후보 다시 보기 ──
// ✕로 닫으면 패널을 다시 열 방법이 없어서, 장면 넘기기 버튼 아래에 다시 보기 버튼을 남긴다.
let shownChoices = [];

const STACKED_CARDS_ICON =
  '<svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round">' +
  '<rect x="5" y="2" width="9" height="9" rx="2"/>' +
  '<path d="M11 11v1a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h1"/>' +
  '</svg>';

function onPanelCloseClick() {
  closeChoicePanel();
  showReopenButton();
}

function showReopenButton() {
  removeReopenButton();

  const button = document.createElement('button');
  button.id = REOPEN_BUTTON_ID;
  button.type = 'button';
  // AI가 만든 글자가 아니라 고정된 그림이라 innerHTML로 넣어도 안전하다.
  button.innerHTML = `${STACKED_CARDS_ICON}<span>후보 다시 보기</span>`;
  button.style.cssText = [
    'position: fixed',
    'top: 144px',
    'right: 16px',
    'z-index: 9999',
    'display: flex',
    'align-items: center',
    'gap: 6px',
    'padding: 6px 12px',
    'border: 1px solid rgba(255, 255, 255, 0.15)',
    'border-radius: 999px',
    'background: rgba(31, 31, 36, 0.85)',
    'color: rgba(255, 255, 255, 0.8)',
    'font-size: 12px',
    'cursor: pointer',
  ].join(';');

  button.addEventListener('click', onReopenClick);
  document.body.appendChild(button);
}

// 대화가 이어지거나 리롤해서 후보가 바뀌었으면 옛 후보를 띄우지 않는다.
// 답변 번호(data-key)는 바뀔 수 있어서 후보 글자로 비교한다.
function onReopenClick() {
  removeReopenButton();
  if (JSON.stringify(readLastChoices()) === JSON.stringify(shownChoices)) {
    showChoicePanel(shownChoices);
  } else {
    showNotice('후보가 바뀌었어요');
  }
}

function removeReopenButton() {
  document.getElementById(REOPEN_BUTTON_ID)?.remove();
}

// 안내 문구를 버튼에 2초 동안 보여 준다.
// 채팅 iframe의 sandbox에 팝업 허용이 없어 alert 대신 버튼 글자를 쓴다.
// 2초 뒤에는 기다리는 중인지에 따라 "장면 넘기기" 또는 "다음 장면 준비 중…"으로 돌아간다.
function showNotice(text) {
  document.getElementById(NEXT_BUTTON_ID).textContent = text;
  setTimeout(resetButtonText, 2000);
}

addNextButton();
