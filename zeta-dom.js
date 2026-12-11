// 제타 화면 구조(선택자, DOM 읽기)는 이 파일에만 둔다. 제타 화면이 바뀌면 이 파일만 고친다.
// 선택자의 근거는 docs/EXPERIMENT.md "요소를 찾는 기준".

const SELECTORS = {
  input: '[data-testid="composer-input-box"] textarea[name="message"]',
  sendButton: '[data-testid="chat-send-button"]',
  // 입력창이나 제타 선택지가 들어가는 아래쪽 영역. 선택지를 켜든 끄든 있다.
  bottomDock: '[data-testid="chat-bottom-dock"]',
  // 마지막 답변 아래 버튼 줄의 리롤 버튼. 모양(↻, ▶)이 바뀌어도 이름은 같다.
  regenerateButton: '[aria-label="Regenerate answers"]',
  // 내 메시지 말풍선. AI 답변 말풍선에는 없는 class다.
  userBubble: '.bg-bubble-user',
  // 답변 한 번(턴)을 감싸는 상자. 내 메시지와 AI 답변 모두 있다.
  // data-key는 "message-MESSAGE-…"일 때도, 막 생성된 답변처럼 "local-reply-…"일 때도 있어서 모양은 따지지 않는다.
  messageTurn: '[data-index][data-key]',
  // 리롤한 답변들은 한 상자 안에 옆으로 넘기는 슬라이드로 들어 있다. 지금 보이는 답변이 이 칸이다.
  activeSlide: '.swiper-slide-active',
  // 리롤한 답변 사이를 넘기는 ◀ ▶ 버튼. 마지막 답변에서는 ▶가 리롤 버튼(Regenerate answers)으로 바뀐다.
  answerNavButton: '[aria-label="Previous answer"], [aria-label="Next answer"]',
};

// 입력창. 제타 선택지가 "사용 중"이면 입력창이 화면에 없어서 null이 나온다.
function findInput() {
  return document.querySelector(SELECTORS.input);
}

function findSendButton() {
  return document.querySelector(SELECTORS.sendButton);
}

// 아래쪽 영역의 윗변이 화면 맨 아래에서 몇 px 위에 있는지. 패널을 그 바로 위에 띄울 때 쓴다.
// 선택지를 켜면 이 영역이 높아지므로 숫자로 고정하지 않고 그때그때 잰다. 못 찾으면 null.
function getBottomDockHeight() {
  const dock = document.querySelector(SELECTORS.bottomDock);
  if (!dock) return null;
  return window.innerHeight - dock.getBoundingClientRect().top;
}

// 답변이 생성되는 동안에는 전송 버튼에 disabled가 붙고, 버튼 줄(🔔 ✏️ 🪄 ↻)이 사라진다.
// 전송 버튼이 있으면 그것만 본다. 대화 첫 화면에는 원래 버튼 줄이 없어서, 버튼 줄로만 보면 답변 중으로 착각한다.
// 제타 선택지가 켜져 있으면 전송 버튼이 없어서, 그때만 버튼 줄로 판단한다.
function isGenerating() {
  const sendButton = findSendButton();
  if (sendButton) return sendButton.disabled;
  return !document.querySelector(SELECTORS.regenerateButton);
}

// 누른 곳이 리롤 버튼인지.
function isRegenerateButton(target) {
  return Boolean(target.closest(SELECTORS.regenerateButton));
}

// 누른 곳이 이미 만든 답변 사이를 넘기는 ◀ ▶ 버튼인지.
function isAnswerNavButton(target) {
  return Boolean(target.closest(SELECTORS.answerNavButton));
}

// 입력창에 글자를 넣고 전송한다.
// 제타 입력창은 value만 바꾸면 제타가 바뀐 줄 모를 수 있어서, input 이벤트를 함께 보내 입력했다고 알린다.
function sendMessage(text) {
  const input = findInput();
  const sendButton = findSendButton();
  if (!input || !sendButton) return false;

  input.value = text;
  input.dispatchEvent(new Event('input', { bubbles: true }));

  // 제타가 입력을 반영할 시간을 잠깐 준 뒤 전송 버튼을 누른다.
  setTimeout(() => sendButton.click(), 100);
  return true;
}

// 마지막 답변에 들어 있는 선택지 목록을 읽는다. 못 찾으면 빈 배열.
// 메타 요청의 답은 ≡ 블록으로 오는데, 번호 목록의 모양이 두 가지다.
// - <ol> 목록: 항목마다 제목이 <strong>에 있다.
// - 지문 안의 글자 "1. …": AI가 답변 전체를 지문으로 쓸 때. 글자는 scene.js에서 나눈다.
function readLastChoices() {
  const turn = findLastTurn();
  if (!turn) return [];

  // 리롤한 적이 있으면 이전 답변들도 옆 슬라이드에 남아 있어서, 보이는 슬라이드에서만 읽는다.
  // 슬라이드가 없으면 상자 전체에서 읽는다.
  const answer = turn.querySelector(SELECTORS.activeSlide) ?? turn;

  const list = answer.querySelector('ol');
  if (list) return readListChoices(list);

  // innerText는 화면에 보이는 줄바꿈을 그대로 살려 준다. 문단(<p>)이 바뀌는 곳도 줄이 나뉜다.
  return parseChoiceLines(answer.innerText);
}

function readListChoices(list) {
  return [...list.querySelectorAll('li')].map((item, index) => {
    // 번호("1.")는 화면용 span에 따로 있다. 못 읽으면 순서로 정한다.
    const numberText = item.querySelector('span')?.textContent ?? '';
    const number = parseInt(numberText, 10) || index + 1;

    const body = item.querySelector('div') ?? item;
    const title = body.querySelector('strong')?.textContent.trim() ?? '';
    const description = body.textContent.replace(title, '').trim();

    return { number, title, description };
  });
}

// 이 상자가 내 메시지인지.
function isUserTurn(turn) {
  return Boolean(turn?.querySelector(SELECTORS.userBubble));
}

// 화면에 그려진 답변 상자 중 가장 마지막 것.
// 제타는 화면 근처 메시지만 그려서 DOM 순서가 대화 순서와 다를 수 있어, data-index가 가장 큰 것을 고른다.
function findLastTurn() {
  let last = null;
  for (const turn of document.querySelectorAll(SELECTORS.messageTurn)) {
    if (!last || Number(turn.dataset.index) > Number(last.dataset.index)) last = turn;
  }
  return last;
}
