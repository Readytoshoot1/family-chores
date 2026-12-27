import { createStore } from "./store.js";

const ROLES = { dad: "아빠", mom: "엄마", son: "아들", daughter: "딸" };
const FACES = { dad: "👨", mom: "👩", son: "👦", daughter: "👧" };
const MOODS = ["😢", "😕", "🙂", "😊", "🤩"];
// 업무 이름에 들어간 단어로 그림을 고름
const ICONS = [["분리", "♻️"], ["쓰레기", "🗑️"], ["청소기", "🤖"], ["화장실", "🛁"], ["설거지", "🍽️"], ["설겆이", "🍽️"],
  ["수건", "🧻"], ["빨래", "🧺"], ["신발", "👟"], ["화분", "🪴"], ["청소", "🧹"], ["요리", "🍳"]];
const icon = (name) => ICONS.find(([word]) => name.includes(word))?.[1] ?? "✨";
const CHILDREN = ["son", "daughter"];
const AUTHORS = ["son", "daughter", "dad", "mom"];
const PERIODS = [...Array.from({ length: 12 }, (_, i) => String(i + 1)), "y"];
const periodName = (p) => (p === "y" ? "연말 총평" : `${p}월`);

const $app = document.getElementById("app");
const now = new Date();
let store;
const state = {
  role: null, tab: null, loginRole: null,
  year: now.getFullYear(), period: String(now.getMonth() + 1), child: null,
  tasks: null, evals: [],
};

const isParent = () => state.role === "dad" || state.role === "mom";
const esc = (s) => String(s).replace(/[&<>"']/g, (c) =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

function toast(msg) {
  const t = document.getElementById("toast");
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => t.classList.remove("show"), 2000);
}

const findEval = (child, author, period = state.period) =>
  state.evals.find((e) => e.child === child && e.author === author && e.period === period);

// 5점 만점 평균을 100점으로 환산
function points(evals) {
  const scores = evals.filter(Boolean).flatMap((e) => Object.values(e.items).map((i) => i.score));
  return scores.length ? Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 20) : null;
}
const finalPoints = (child, period) =>
  points([findEval(child, "dad", period), findEval(child, "mom", period)]);
const show = (v) => (v ?? "-");

async function reload() {
  [state.tasks, state.evals] = await Promise.all([
    store.getTasks(), store.getEvals(state.role, state.year),
  ]);
}

/* ---------- 화면 ---------- */

const demoBanner = () => store.demo
  ? `<div class="banner">🧪 연습 모드: 점수가 이 기기에만 저장돼요. 가족끼리 공유하려면 Firebase 설정이 필요합니다.</div>` : "";

function loginView() {
  const picked = state.loginRole;
  return `<div class="hero"><div class="logo">🏡</div><h1>우리집 집안일 평가</h1>
    <p class="muted">올 한 해, 서로의 수고를 알아봐 주세요</p></div>${demoBanner()}
    <div class="roles">${Object.entries(ROLES).map(([k, v]) =>
      `<button data-act="pick" data-v="${k}" data-role="${k}" class="${picked === k ? "on" : ""}"><span>${FACES[k]}</span>${v}</button>`).join("")}</div>
    ${picked && !store.demo ? `<form id="login" class="card">
      <input class="full" type="password" name="pw" placeholder="${ROLES[picked]} 비밀번호" autocomplete="current-password" required>
      <p></p><button class="primary">로그인</button></form>` : ""}`;
}

function periodPicker() {
  const years = [now.getFullYear() - 1, now.getFullYear(), now.getFullYear() + 1];
  return `<div class="row">
    <select data-change="year" aria-label="연도">${years.map((y) =>
      `<option value="${y}" ${y === state.year ? "selected" : ""}>${y}년</option>`).join("")}</select>
    <select data-change="period" aria-label="평가 기간">${PERIODS.map((p) =>
      `<option value="${p}" ${p === state.period ? "selected" : ""}>${periodName(p)}</option>`).join("")}</select>
  </div>`;
}

const childSeg = (label) => `<div class="seg">${CHILDREN.map((c) =>
  `<button data-act="child" data-v="${c}" class="${state.child === c ? "on" : ""}">${label(c)}</button>`).join("")}</div>`;

function evalView() {
  const child = state.child;
  const tasks = state.tasks[child];
  const mine = findEval(child, state.role);
  // 부모에게는 자녀 평가와 배우자 점수를 참고용으로 보여줌
  const refs = isParent() ? AUTHORS.filter((a) => a !== state.role) : [];
  const rows = tasks.map((t) => {
    const score = mine?.items[t.id]?.score;
    const ref = refs.map((a) => `${ROLES[a]}${a === child ? "(본인)" : ""} ${show(findEval(child, a)?.items[t.id]?.score)}`).join(" · ");
    return `<div class="task" data-id="${esc(t.id)}" data-score="${score ?? ""}">
      <b>${icon(t.name)} ${esc(t.name)}</b>${ref ? `<p class="muted">${ref}</p>` : ""}
      <div class="scores">${[1, 2, 3, 4, 5].map((n) =>
        `<button data-act="score" data-v="${n}" class="${score === n ? "on" : ""}"><span>${MOODS[n - 1]}</span>${n}</button>`).join("")}</div>
    </div>`;
  }).join("");
  const comments = refs.map((a) => {
    const c = findEval(child, a)?.comment;
    return c ? `<p class="comment">💬 ${ROLES[a]}: ${esc(c)}</p>` : "";
  }).join("");

  return `${periodPicker()}
    ${childSeg((c) => isParent() ? ROLES[c] : (c === state.role ? "내 업무" : `${ROLES[c]}의 업무`))}
    <div class="card">
      <h2>${periodName(state.period)} · ${ROLES[child]} ${isParent() ? "점수 주기" : "평가하기"}</h2>
      <p class="muted">1 아쉬워요 · 3 보통 · 5 최고예요${mine ? " · 저장한 평가를 수정할 수 있어요" : ""}</p>
      ${tasks.length ? rows : `<p class="muted">등록된 업무가 없어요.</p>`}
      ${comments}
      ${tasks.length ? `<p></p><textarea id="comment" rows="3" maxlength="500" placeholder="한마디 (선택)">${esc(mine?.comment ?? "")}</textarea>
      <p></p><button class="primary" data-act="saveEval">저장하기</button>` : ""}
    </div>`;
}

function resultCard(child) {
  const tasks = new Map(state.tasks[child].map((t) => [t.id, t.name]));
  const evals = AUTHORS.map((a) => findEval(child, a));
  // 지금은 삭제된 업무라도 평가 기록이 있으면 표시
  evals.forEach((e) => e && Object.entries(e.items).forEach(([id, i]) => tasks.has(id) || tasks.set(id, i.name)));

  const months = PERIODS.map((p) => [p, finalPoints(child, p)]).filter(([, v]) => v !== null);
  const yearAvg = months.length ? Math.round(months.reduce((s, [, v]) => s + v, 0) / months.length) : null;

  const ring = (label, v) => `<div><div class="muted">${label}</div>
    <div class="ring" style="--p:${v ?? 0}"><strong>${show(v)}</strong></div></div>`;

  return `<div class="card" data-role="${child}">
    <h2>${FACES[child]} ${ROLES[child]}</h2>
    <div class="rings">${ring(`${periodName(state.period)} 최종`, finalPoints(child, state.period))}${ring(`${state.year}년 평균`, yearAvg)}</div>
    <table><tr><th>업무</th>${AUTHORS.map((a) => `<th>${ROLES[a]}</th>`).join("")}</tr>
      ${[...tasks].map(([id, name]) => `<tr><td>${icon(name)} ${esc(name)}</td>${evals.map((e) =>
        `<td>${show(e?.items[id]?.score)}</td>`).join("")}</tr>`).join("")}
    </table>
    ${evals.map((e) => e?.comment ? `<p class="comment">💬 ${ROLES[e.author]}: ${esc(e.comment)}</p>` : "").join("")}
    ${months.length ? `<p class="muted">월별 최종: ${months.map(([p, v]) => `${periodName(p)} ${v}점`).join(" · ")}</p>` : ""}
  </div>`;
}

const resultView = () => `${periodPicker()}
  ${(isParent() ? CHILDREN : [state.role]).map(resultCard).join("")}
  <p class="muted center">최종 점수 = 아빠·엄마 점수 평균 (100점 만점). 표의 점수는 5점 만점.</p>`;

const tasksView = () => CHILDREN.map((c) => `<div class="card">
  <h2>${ROLES[c]}의 업무</h2>
  ${state.tasks[c].map((t) => `<div class="row">
    <input value="${esc(t.name)}" data-rename="${c}" data-id="${esc(t.id)}" maxlength="30" aria-label="업무 이름">
    <button data-act="delTask" data-child="${c}" data-v="${esc(t.id)}">삭제</button></div>`).join("")}
  <div class="row"><input id="new-${c}" placeholder="새 업무" maxlength="30">
    <button data-act="addTask" data-v="${c}">추가</button></div>
</div>`).join("") + `<p class="muted center">이름은 고친 뒤 바깥을 누르면 저장돼요.</p>`;

function render() {
  document.body.dataset.role = state.role ?? "";
  if (!state.role) { $app.innerHTML = loginView(); return; }
  const tabs = isParent()
    ? { eval: "점수 주기", result: "결과 보기", tasks: "업무 관리" }
    : { eval: "평가하기", result: "결과 보기" };
  const views = { eval: evalView, result: resultView, tasks: tasksView };
  $app.innerHTML = `<header><div class="me"><span class="avatar">${FACES[state.role]}</span>${ROLES[state.role]}님, 안녕하세요</div>
      <button data-act="logout">로그아웃</button></header>${demoBanner()}
    <nav class="tabs">${Object.entries(tabs).map(([k, v]) =>
      `<button data-act="tab" data-v="${k}" class="${state.tab === k ? "on" : ""}">${v}</button>`).join("")}</nav>
    ${views[state.tab]()}`;
}

/* ---------- 동작 ---------- */

async function run(fn) {
  try { await fn(); }
  catch (err) {
    console.error(err);
    toast(String(err.code).startsWith("auth/") ? "비밀번호를 확인해 주세요" : "오류가 났어요. 다시 시도해 주세요");
  }
}

async function saveTasks() {
  await store.saveTasks(state.tasks);
  toast("업무를 저장했어요");
  render();
}

const actions = {
  async pick(v) {
    if (store.demo) await store.login(v);
    else { state.loginRole = v; render(); }
  },
  logout: () => store.logout(),
  async tab(v) { state.tab = v; await reload(); render(); },
  child(v) { state.child = v; render(); },
  score(v, btn) {
    // 화면을 다시 그리지 않아야 입력 중인 값이 유지됨
    btn.closest(".task").dataset.score = v;
    btn.parentElement.querySelectorAll("button").forEach((b) => b.classList.toggle("on", b === btn));
  },
  async saveEval() {
    const items = {};
    for (const el of document.querySelectorAll(".task")) {
      if (!el.dataset.score) return toast("모든 업무에 점수를 눌러 주세요");
      const task = state.tasks[state.child].find((t) => t.id === el.dataset.id);
      items[task.id] = { name: task.name, score: Number(el.dataset.score) };
    }
    await store.saveEval({
      year: state.year, period: state.period, child: state.child, author: state.role,
      items, comment: document.getElementById("comment").value.trim(), updatedAt: Date.now(),
    });
    await reload();
    render();
    toast("저장했어요 👍");
  },
  async addTask(child) {
    const name = document.getElementById(`new-${child}`).value.trim();
    if (!name) return toast("업무 이름을 적어 주세요");
    state.tasks = await store.getTasks(); // 배우자가 그사이 고친 내용을 덮어쓰지 않도록
    state.tasks[child].push({ id: `${child}-${Date.now()}`, name });
    await saveTasks();
  },
  async delTask(id, btn) {
    if (!confirm("이 업무를 삭제할까요? (지난 평가 기록은 남아요)")) return;
    const child = btn.dataset.child;
    state.tasks = await store.getTasks();
    state.tasks[child] = state.tasks[child].filter((t) => t.id !== id);
    await saveTasks();
  },
};

$app.addEventListener("click", (e) => {
  const btn = e.target.closest("[data-act]");
  if (btn) run(() => actions[btn.dataset.act](btn.dataset.v, btn));
});

$app.addEventListener("submit", (e) => {
  e.preventDefault();
  run(() => store.login(state.loginRole, e.target.pw.value));
});

$app.addEventListener("change", (e) => run(async () => {
  const { change, rename, id } = e.target.dataset;
  if (change) {
    state[change] = change === "year" ? Number(e.target.value) : e.target.value;
    await reload();
    render();
  } else if (rename) {
    const name = e.target.value.trim();
    state.tasks = await store.getTasks();
    const task = state.tasks[rename].find((t) => t.id === id);
    if (!task || !name) return render();
    task.name = name;
    await store.saveTasks(state.tasks); // 다시 그리지 않음: 바로 누른 버튼이 사라지지 않도록
    toast("업무를 저장했어요");
  }
}));

run(async () => {
  store = await createStore();
  store.onUser((role) => run(async () => {
    state.role = ROLES[role] ? role : null;
    state.loginRole = null;
    if (state.role) {
      state.tab = "eval";
      state.child = isParent() ? "son" : role;
      await reload();
    }
    render();
  }));
});
