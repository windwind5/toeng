const STORAGE_KEY = "gseek-todos";

const listEl = document.getElementById("list");
const countEl = document.getElementById("count");
const clearBtn = document.getElementById("clear-done");
const todayEl = document.getElementById("today-label");
const template = document.getElementById("item-template");
const openAddBtn = document.getElementById("open-add");
const dialog = document.getElementById("todo-dialog");
const formEl = document.getElementById("todo-form");
const modalTitle = document.getElementById("modal-title");
const modalSubmit = document.getElementById("modal-submit");
const fieldTitle = document.getElementById("field-title");
const fieldDetail = document.getElementById("field-detail");
const fieldDate = document.getElementById("field-date");

let todos = load();
let filter = "all";
let editingId = null;

todayEl.textContent = new Intl.DateTimeFormat("ko-KR", {
  weekday: "long",
  month: "long",
  day: "numeric",
}).format(new Date());

openAddBtn.addEventListener("click", () => openModal());
document.getElementById("modal-close").addEventListener("click", () => dialog.close());
document.getElementById("modal-cancel").addEventListener("click", () => dialog.close());

dialog.addEventListener("click", (event) => {
  if (event.target === dialog) dialog.close();
});

dialog.addEventListener("close", () => {
  editingId = null;
  formEl.reset();
});

formEl.addEventListener("submit", (event) => {
  event.preventDefault();
  const text = fieldTitle.value.trim();
  const detail = fieldDetail.value.trim();
  const due = fieldDate.value;
  if (!text || !due) return;

  if (editingId) {
    const todo = todos.find((entry) => entry.id === editingId);
    if (todo) {
      todo.text = text;
      todo.detail = detail;
      todo.due = due;
    }
  } else {
    todos.unshift({
      id: crypto.randomUUID(),
      text,
      detail,
      due,
      done: false,
      createdAt: Date.now(),
    });
  }

  persist();
  dialog.close();
  render(); 
});

document.querySelector(".filters").addEventListener("click", (event) => {
  const button = event.target.closest("[data-filter]");
  if (!button) return;
  filter = button.dataset.filter;
  document.querySelectorAll(".filter").forEach((el) => {
    const active = el === button;
    el.classList.toggle("is-active", active);
    el.setAttribute("aria-selected", String(active));
  });
  render();
});

clearBtn.addEventListener("click", () => {
  todos = todos.filter((todo) => !todo.done);
  persist();
  render();
});

listEl.addEventListener("click", (event) => {
  const item = event.target.closest(".item");
  if (!item) return;
  const todo = todos.find((entry) => entry.id === item.dataset.id);
  if (!todo) return;

  if (event.target.closest(".delete-btn")) {
    todos = todos.filter((entry) => entry.id !== todo.id);
    persist();
    render();
    return;
  }

  if (event.target.closest(".edit-btn")) {
    openModal(todo);
  }
});

listEl.addEventListener("change", (event) => {
  if (!event.target.classList.contains("check-input")) return;
  const item = event.target.closest(".item");
  const todo = todos.find((entry) => entry.id === item.dataset.id);
  if (!todo) return;
  todo.done = event.target.checked;
  persist();
  render();
});

function openModal(todo) {
  editingId = todo ? todo.id : null;
  modalTitle.textContent = todo ? "할일 수정" : "새 할일";
  modalSubmit.textContent = todo ? "저장" : "추가";
  fieldTitle.value = todo ? todo.text : "";
  fieldDetail.value = todo ? todo.detail : "";
  fieldDate.value = todo ? todo.due : todayISO();
  dialog.showModal();
  fieldTitle.focus();
}

function visibleTodos() {
  if (filter === "active") return todos.filter((todo) => !todo.done);
  if (filter === "done") return todos.filter((todo) => todo.done);
  return todos;
}

function render() {
  const shown = visibleTodos();
  const remaining = todos.filter((todo) => !todo.done).length;
  const doneCount = todos.length - remaining;

  listEl.replaceChildren();

  if (shown.length === 0) {
    const empty = document.createElement("li");
    empty.className = "empty";
    const title = document.createElement("strong");
    const note = document.createElement("span");
    if (todos.length === 0) {
      title.textContent = "아직 할 일이 없습니다";
      note.textContent = "새 할일 추가를 눌러 날짜와 내용을 적으세요.";
    } else if (filter === "active") {
      title.textContent = "진행 중인 일이 없습니다";
      note.textContent = "모두 끝냈습니다.";
    } else {
      title.textContent = "완료한 일이 없습니다";
      note.textContent = "체크하면 여기로 모입니다.";
    }
    empty.append(title, note);
    listEl.append(empty);
  } else {
    const fragment = document.createDocumentFragment();
    shown.forEach((todo) => fragment.append(createItem(todo)));
    listEl.append(fragment);
  }

  countEl.textContent = remaining === 0 ? "남은 할 일 없음" : `남은 할 일 ${remaining}개`;
  clearBtn.hidden = doneCount === 0;
}

function createItem(todo) {
  const node = template.content.firstElementChild.cloneNode(true);
  node.dataset.id = todo.id;
  node.classList.toggle("is-done", todo.done);
  node.querySelector(".title").textContent = todo.text;

  const due = node.querySelector(".due");
  due.dateTime = todo.due;
  due.textContent = formatDate(todo.due);

  const detail = node.querySelector(".detail");
  if (todo.detail) {
    detail.textContent = todo.detail;
  } else {
    detail.remove();
  }

  node.querySelector(".check-input").checked = todo.done;
  node.querySelector(".check").setAttribute(
    "aria-label",
    todo.done ? `${todo.text} 완료 해제` : `${todo.text} 완료`
  );
  return node;
}

function todayISO() {
  return toISO(new Date());
}

function toISO(date) {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

function formatDate(iso) {
  const [year, month, day] = iso.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  const label = new Intl.DateTimeFormat("ko-KR", {
    year: "numeric",
    month: "long",
    day: "numeric",
    weekday: "short",
  }).format(date);
  return iso === todayISO() ? `오늘 · ${label}` : label;
}

function load() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((todo) => todo && typeof todo.id === "string" && typeof todo.text === "string")
      .map(normalize);
  } catch {
    return [];
  }
}

function normalize(todo) {
  const created = new Date(todo.createdAt || Date.now());
  const due = /^\d{4}-\d{2}-\d{2}$/.test(todo.due) ? todo.due : toISO(created);
  return {
    id: todo.id,
    text: todo.text,
    detail: typeof todo.detail === "string" ? todo.detail : "",
    due,
    done: Boolean(todo.done),
    createdAt: todo.createdAt || Date.now(),
  };
}

function persist() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(todos));
}

render();
