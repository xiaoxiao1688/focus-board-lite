const STORAGE_KEY = "focus-board-state";

const state = loadState();
let intervalId = null;

const timerEl = document.querySelector("#timer");
const activeTaskEl = document.querySelector("#activeTask");
const taskListEl = document.querySelector("#taskList");
const taskForm = document.querySelector("#taskForm");
const taskInput = document.querySelector("#taskInput");
const startBtn = document.querySelector("#startBtn");
const pauseBtn = document.querySelector("#pauseBtn");
const resetBtn = document.querySelector("#resetBtn");
const focusInput = document.querySelector("#focusMinutes");
const breakInput = document.querySelector("#breakMinutes");

focusInput.value = state.focusMinutes;
breakInput.value = state.breakMinutes;

taskForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const title = taskInput.value.trim();
  if (!title) return;
  state.tasks.unshift({
    id: crypto.randomUUID(),
    title,
    done: false,
    sessions: 0,
  });
  state.activeTaskId ||= state.tasks[0].id;
  taskInput.value = "";
  saveAndRender();
});

startBtn.addEventListener("click", startTimer);
pauseBtn.addEventListener("click", pauseTimer);
resetBtn.addEventListener("click", resetTimer);

focusInput.addEventListener("change", updateSettings);
breakInput.addEventListener("change", updateSettings);

function loadState() {
  const fallback = {
    tasks: [],
    activeTaskId: null,
    focusMinutes: 25,
    breakMinutes: 5,
    mode: "focus",
    remainingSeconds: 25 * 60,
  };

  try {
    return { ...fallback, ...JSON.parse(localStorage.getItem(STORAGE_KEY)) };
  } catch {
    return fallback;
  }
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function saveAndRender() {
  saveState();
  render();
}

function updateSettings() {
  state.focusMinutes = clamp(Number(focusInput.value), 1, 90);
  state.breakMinutes = clamp(Number(breakInput.value), 1, 30);
  focusInput.value = state.focusMinutes;
  breakInput.value = state.breakMinutes;
  resetTimer();
}

function startTimer() {
  if (intervalId) return;
  intervalId = setInterval(() => {
    state.remainingSeconds -= 1;
    if (state.remainingSeconds <= 0) {
      completeTimer();
    }
    saveAndRender();
  }, 1000);
}

function pauseTimer() {
  clearInterval(intervalId);
  intervalId = null;
}

function resetTimer() {
  pauseTimer();
  state.mode = "focus";
  state.remainingSeconds = state.focusMinutes * 60;
  saveAndRender();
}

function completeTimer() {
  if (state.mode === "focus") {
    const task = state.tasks.find((item) => item.id === state.activeTaskId);
    if (task) task.sessions += 1;
    state.mode = "break";
    state.remainingSeconds = state.breakMinutes * 60;
  } else {
    state.mode = "focus";
    state.remainingSeconds = state.focusMinutes * 60;
  }
}

function render() {
  const minutes = Math.floor(state.remainingSeconds / 60).toString().padStart(2, "0");
  const seconds = (state.remainingSeconds % 60).toString().padStart(2, "0");
  timerEl.textContent = `${minutes}:${seconds}`;

  const activeTask = state.tasks.find((task) => task.id === state.activeTaskId);
  activeTaskEl.textContent = activeTask
    ? `${state.mode === "focus" ? "Focusing on" : "Break after"}: ${activeTask.title}`
    : "No active task selected";

  taskListEl.innerHTML = "";
  if (state.tasks.length === 0) {
    taskListEl.innerHTML = '<p class="meta">Add a task to start a focus session.</p>';
    return;
  }

  for (const task of state.tasks) {
    const row = document.createElement("article");
    row.className = `task ${task.id === state.activeTaskId ? "active" : ""} ${task.done ? "done" : ""}`;
    row.innerHTML = `
      <div>
        <div class="title">${escapeHtml(task.title)}</div>
        <div class="meta">${task.sessions} focus session${task.sessions === 1 ? "" : "s"}</div>
      </div>
      <button data-action="toggle">${task.done ? "Undo" : "Done"}</button>
      <button class="danger" data-action="delete">Delete</button>
    `;
    row.addEventListener("click", (event) => {
      const action = event.target.dataset.action;
      if (action === "toggle") {
        task.done = !task.done;
      } else if (action === "delete") {
        state.tasks = state.tasks.filter((item) => item.id !== task.id);
        if (state.activeTaskId === task.id) state.activeTaskId = state.tasks[0]?.id ?? null;
      } else {
        state.activeTaskId = task.id;
      }
      saveAndRender();
    });
    taskListEl.appendChild(row);
  }
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, Number.isFinite(value) ? value : min));
}

function escapeHtml(value) {
  return value.replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;",
  }[char]));
}

render();
