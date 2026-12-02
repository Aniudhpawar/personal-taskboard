"use strict";

/* ---------- Storage ---------- */
const KEY = "taskboard.v1";

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? JSON.parse(raw) : [];
  } catch (e) {
    return [];
  }
}
function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(tasks));
  } catch (e) {
    toast("Could not save. Browser storage may be full or blocked.");
  }
}

let tasks = load();

/* ---------- Helpers ---------- */
const STATUS = {
  ready: "Ready",
  progress: "In Progress",
  done: "Done",
};
const ORDER = ["ready", "progress", "done"];
const $ = (s, el = document) => el.querySelector(s);

function pad(n) { return String(n).padStart(2, "0"); }
function ymd(d) { return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
function parseYmd(s) { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); }
function todayStr() { return ymd(new Date()); }
function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
function esc(s) {
  return String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
function fmtMin(m) {
  m = Math.round(m || 0);
  if (m < 60) return m + "m";
  const h = Math.floor(m / 60), r = m % 60;
  return r ? h + "h " + r + "m" : h + "h";
}
function fmtDateLong(s) {
  return parseYmd(s).toLocaleDateString(undefined, { weekday: "long", year: "numeric", month: "long", day: "numeric" });
}
function fmtReminder(s) {
  const d = new Date(s);
  return d.toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}
function tasksOn(date) { return tasks.filter(t => t.date === date); }
function toast(msg, actionLabel, action) {
  const box = document.createElement("div");
  box.className = "toast";
  box.textContent = msg;
  if (actionLabel) {
    const b = document.createElement("button");
    b.textContent = actionLabel;
    b.onclick = () => { action(); box.remove(); };
    box.appendChild(document.createElement("br"));
    box.appendChild(b);
  }
  $("#toasts").appendChild(box);
  setTimeout(() => box.remove(), actionLabel ? 15000 : 4000);
}

/* ---------- State ---------- */
const now = new Date();
let viewYear = now.getFullYear();
let viewMonth = now.getMonth();
let selectedDate = todayStr();
let perfRange = 14;

/* ---------- Router ---------- */
function route() {
  const hash = location.hash.replace(/^#\//, "") || "calendar";
  const [name, arg] = hash.split("/");
  if (name === "day") {
    if (arg && /^\d{4}-\d{2}-\d{2}$/.test(arg)) selectedDate = arg;
    renderDay();
  } else if (name === "performance") {
    renderPerformance();
  } else {
    renderCalendar();
  }
  document.querySelectorAll("#nav a").forEach(a => {
    a.classList.toggle("active", a.dataset.r === (name === "day" || name === "performance" ? name : "calendar"));
  });
  const dayLink = $('#nav a[data-r="day"]');
  dayLink.href = "#/day/" + selectedDate;
}
window.addEventListener("hashchange", route);

/* ---------- Calendar ---------- */
function renderCalendar() {
  const app = $("#app");
  const first = new Date(viewYear, viewMonth, 1);
  const startOffset = first.getDay();
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const cells = Math.ceil((startOffset + daysInMonth) / 7) * 7;
  const today = todayStr();
  const title = first.toLocaleDateString(undefined, { month: "long", year: "numeric" });

  let html = `
    <div class="bar">
      <button id="prev" aria-label="Previous month">&larr;</button>
      <button id="next" aria-label="Next month">&rarr;</button>
      <h1>${esc(title)}</h1>
      <button id="todayBtn">Today</button>
      <span class="spacer"></span>
      <button class="primary" id="addBtn">+ New task</button>
    </div>
    <div class="cal">`;
  ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].forEach(d => { html += `<div class="dow">${d}</div>`; });

  for (let i = 0; i < cells; i++) {
    const d = new Date(viewYear, viewMonth, 1 - startOffset + i);
    const ds = ymd(d);
    const list = tasksOn(ds).sort((a, b) => ORDER.indexOf(a.status) - ORDER.indexOf(b.status));
    const cls = ["cell"];
    if (d.getMonth() !== viewMonth) cls.push("other");
    if (ds === today) cls.push("today");
    html += `<div class="${cls.join(" ")}" data-date="${ds}"><span class="num">${d.getDate()}</span>`;
    list.slice(0, 3).forEach(t => {
      html += `<div class="chip ${t.status}" title="${esc(t.title)}"><span class="dot ${t.status}"></span><span class="t">${esc(t.title)}</span>${t.reminder ? '<span class="bell">&#128276;</span>' : ""}</div>`;
    });
    if (list.length > 3) html += `<div class="more">+${list.length - 3} more</div>`;
    html += `</div>`;
  }
  html += `</div>
    <div class="legend">
      <span><i class="dot"></i>Ready</span>
      <span><i class="dot progress"></i>In Progress</span>
      <span><i class="dot done"></i>Done</span>
      <span><span class="bell">&#128276;</span>Has reminder</span>
    </div>`;
  app.innerHTML = html;

  $("#prev").onclick = () => { shiftMonth(-1); };
  $("#next").onclick = () => { shiftMonth(1); };
  $("#todayBtn").onclick = () => { const n = new Date(); viewYear = n.getFullYear(); viewMonth = n.getMonth(); renderCalendar(); };
  $("#addBtn").onclick = () => openForm({ date: todayStr() });
  app.querySelectorAll(".cell").forEach(c => {
    c.onclick = () => { location.hash = "#/day/" + c.dataset.date; };
  });
}
function shiftMonth(delta) {
  viewMonth += delta;
  if (viewMonth < 0) { viewMonth = 11; viewYear--; }
  if (viewMonth > 11) { viewMonth = 0; viewYear++; }
  renderCalendar();
}

/* ---------- Daily board ---------- */
function renderDay() {
  const app = $("#app");
  const list = tasksOn(selectedDate);
  const done = list.filter(t => t.status === "done").length;
  const pct = list.length ? Math.round((done / list.length) * 100) : 0;
  const spent = list.reduce((s, t) => s + (t.spentMin || 0), 0);

  let html = `
    <div class="bar">
      <button id="prevDay" aria-label="Previous day">&larr;</button>
      <button id="nextDay" aria-label="Next day">&rarr;</button>
      <h1>${esc(fmtDateLong(selectedDate))}</h1>
      <input type="date" id="jump" value="${selectedDate}" style="width:auto">
      <span class="spacer"></span>
      <button class="primary" id="addBtn">+ New task</button>
    </div>
    <div class="summary">
      <span>${list.length} task${list.length === 1 ? "" : "s"}</span>
      <span>${done} done</span>
      <span>Time spent: ${fmtMin(spent)}</span>
      <div class="progress-wrap"><div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div><span>${pct}%</span></div>
    </div>
    <div class="board">`;

  ORDER.forEach(st => {
    const col = list.filter(t => t.status === st);
    html += `<div class="col" data-status="${st}"><h3><span>${STATUS[st]}</span><span>${col.length}</span></h3>`;
    if (!col.length) html += `<div class="empty">No tasks</div>`;
    col.forEach(t => {
      html += `<div class="task ${t.status}" draggable="true" data-id="${t.id}">
        <div class="title">${esc(t.title)}</div>
        <div class="meta">
          ${t.spentMin ? `<span>&#9201; ${fmtMin(t.spentMin)}</span>` : ""}
          ${t.reminder ? `<span>&#128276; ${esc(fmtReminder(t.reminder))}</span>` : ""}
          <select data-move="${t.id}" aria-label="Change status">
            ${ORDER.map(s => `<option value="${s}" ${s === t.status ? "selected" : ""}>${STATUS[s]}</option>`).join("")}
          </select>
        </div>
      </div>`;
    });
    html += `</div>`;
  });
  html += `</div>`;
  app.innerHTML = html;

  $("#prevDay").onclick = () => goDay(-1);
  $("#nextDay").onclick = () => goDay(1);
  $("#jump").onchange = e => { if (e.target.value) location.hash = "#/day/" + e.target.value; };
  $("#addBtn").onclick = () => openForm({ date: selectedDate });

  app.querySelectorAll(".task").forEach(el => {
    el.onclick = e => {
      if (e.target.tagName === "SELECT" || e.target.tagName === "OPTION") return;
      openForm(tasks.find(t => t.id === el.dataset.id));
    };
    el.ondragstart = e => { e.dataTransfer.setData("text/plain", el.dataset.id); };
  });
  app.querySelectorAll("select[data-move]").forEach(sel => {
    sel.onchange = () => setStatus(sel.dataset.move, sel.value);
  });
  app.querySelectorAll(".col").forEach(col => {
    col.ondragover = e => { e.preventDefault(); col.classList.add("over"); };
    col.ondragleave = () => col.classList.remove("over");
    col.ondrop = e => {
      e.preventDefault();
      col.classList.remove("over");
      const id = e.dataTransfer.getData("text/plain");
      if (id) setStatus(id, col.dataset.status);
    };
  });
}
function goDay(delta) {
  const d = parseYmd(selectedDate);
  d.setDate(d.getDate() + delta);
  location.hash = "#/day/" + ymd(d);
}
function setStatus(id, status) {
  const t = tasks.find(x => x.id === id);
  if (!t || t.status === status) return;
  t.status = status;
  t.completedAt = status === "done" ? todayStr() : null;
  save();
  route();
}

/* ---------- Task form ---------- */
const dlg = $("#dlg");
let editingId = null;

function openForm(t) {
  editingId = t.id || null;
  $("#dlgTitle").textContent = editingId ? "Edit task" : "New task";
  $("#fTitle").value = t.title || "";
  $("#fNotes").value = t.notes || "";
  $("#fDate").value = t.date || selectedDate;
  $("#fStatus").value = t.status || "ready";
  const m = t.spentMin || 0;
  if (m >= 60 && m % 60 === 0) { $("#fSpent").value = m / 60; $("#fUnit").value = "hr"; }
  else { $("#fSpent").value = m || ""; $("#fUnit").value = "min"; }
  $("#fReminder").value = t.reminder || "";
  $("#fDelete").hidden = !editingId;
  dlg.showModal();
  $("#fTitle").focus();
}

$("#fCancel").onclick = () => dlg.close();
$("#form").onsubmit = e => {
  e.preventDefault();
  const title = $("#fTitle").value.trim();
  if (!title) return;
  const spentRaw = parseFloat($("#fSpent").value);
  const spentMin = isNaN(spentRaw) || spentRaw < 0 ? 0 : Math.round($("#fUnit").value === "hr" ? spentRaw * 60 : spentRaw);
  const status = $("#fStatus").value;
  const data = {
    title,
    notes: $("#fNotes").value.trim(),
    date: $("#fDate").value,
    status,
    spentMin,
    reminder: $("#fReminder").value || "",
    notified: false,
  };
  if (editingId) {
    const t = tasks.find(x => x.id === editingId);
    const wasDone = t.status === "done";
    const keepNotified = t.reminder === data.reminder ? t.notified : false;
    Object.assign(t, data);
    t.notified = keepNotified;
    if (status === "done" && !wasDone) t.completedAt = todayStr();
    if (status !== "done") t.completedAt = null;
  } else {
    tasks.push({
      id: uid(),
      createdAt: todayStr(),
      completedAt: status === "done" ? todayStr() : null,
      ...data,
    });
  }
  save();
  dlg.close();
  route();
};
$("#fDelete").onclick = () => {
  if (!editingId) return;
  const removed = tasks.find(t => t.id === editingId);
  if (!confirm("Delete this task?")) return;
  tasks = tasks.filter(t => t.id !== editingId);
  save();
  dlg.close();
  route();
  toast("Task deleted.", "Undo", () => { tasks.push(removed); save(); route(); });
};

/* ---------- Performance ---------- */
function startOfWeek(d) {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const diff = (x.getDay() + 6) % 7; // Monday start
  x.setDate(x.getDate() - diff);
  return x;
}

function groupDone(keyFn) {
  const map = {};
  tasks.filter(t => t.status === "done").forEach(t => {
    const k = keyFn(parseYmd(t.completedAt || t.date));
    map[k] = map[k] || { count: 0, min: 0 };
    map[k].count++;
    map[k].min += t.spentMin || 0;
  });
  return map;
}

function renderPerformance() {
  const app = $("#app");
  const total = tasks.length;
  const done = tasks.filter(t => t.status === "done").length;
  const prog = tasks.filter(t => t.status === "progress").length;
  const ready = tasks.filter(t => t.status === "ready").length;
  const spent = tasks.reduce((s, t) => s + (t.spentMin || 0), 0);
  const rate = total ? Math.round((done / total) * 100) : 0;

  const byDay = groupDone(d => ymd(d));
  const byWeek = groupDone(d => ymd(startOfWeek(d)));
  const byMonth = groupDone(d => d.getFullYear() + "-" + pad(d.getMonth() + 1));

  // Trend: last N days of completions
  const days = [];
  for (let i = perfRange - 1; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const k = ymd(d);
    days.push({ k, label: d.getDate(), count: (byDay[k] || { count: 0 }).count });
  }
  const max = Math.max(1, ...days.map(d => d.count));
  const half = Math.floor(days.length / 2);
  const first = days.slice(0, half).reduce((s, d) => s + d.count, 0);
  const second = days.slice(half).reduce((s, d) => s + d.count, 0);
  let trend = "Not enough data yet.";
  if (first + second > 0) {
    if (second > first) trend = "Trending up: " + second + " completed in the recent half vs " + first + " before.";
    else if (second < first) trend = "Trending down: " + second + " completed in the recent half vs " + first + " before.";
    else trend = "Steady: " + second + " completed in each half.";
  }
  const activeDays = days.filter(d => d.count > 0).length;

  // Streak of consecutive days with at least one completion, ending today or yesterday
  let streak = 0;
  const cur = new Date();
  if (!byDay[ymd(cur)]) cur.setDate(cur.getDate() - 1);
  while (byDay[ymd(cur)]) { streak++; cur.setDate(cur.getDate() - 1); }

  const rows = (map, labelFn, limit) => {
    const keys = Object.keys(map).sort().reverse().slice(0, limit);
    if (!keys.length) return `<tr><td colspan="3" class="muted">No completed tasks yet</td></tr>`;
    return keys.map(k => `<tr><td>${esc(labelFn(k))}</td><td class="n">${map[k].count}</td><td class="n">${fmtMin(map[k].min)}</td></tr>`).join("");
  };
  const dayLabel = k => parseYmd(k).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
  const weekLabel = k => "Week of " + parseYmd(k).toLocaleDateString(undefined, { month: "short", day: "numeric" });
  const monthLabel = k => { const [y, m] = k.split("-").map(Number); return new Date(y, m - 1, 1).toLocaleDateString(undefined, { month: "long", year: "numeric" }); };

  app.innerHTML = `
    <div class="bar"><h1 style="margin-left:0">Performance Analysis</h1></div>
    <div class="cards">
      <div class="stat"><div class="v">${total}</div><div class="l">Total created</div></div>
      <div class="stat"><div class="v">${done}</div><div class="l">Completed</div></div>
      <div class="stat"><div class="v">${ready}</div><div class="l">Pending (Ready)</div></div>
      <div class="stat"><div class="v">${prog}</div><div class="l">In progress</div></div>
      <div class="stat"><div class="v">${fmtMin(spent)}</div><div class="l">Total time spent</div></div>
      <div class="stat"><div class="v">${rate}%</div><div class="l">Completion rate</div></div>
    </div>

    <div class="panel">
      <div class="bar" style="margin-bottom:0">
        <h2 style="margin:0">Completed tasks trend</h2>
        <span class="spacer"></span>
        <select id="range" style="width:auto">
          <option value="7" ${perfRange === 7 ? "selected" : ""}>Last 7 days</option>
          <option value="14" ${perfRange === 14 ? "selected" : ""}>Last 14 days</option>
          <option value="30" ${perfRange === 30 ? "selected" : ""}>Last 30 days</option>
        </select>
      </div>
      <div class="chart">
        ${days.map(d => `<div class="bar-col" title="${d.k}: ${d.count} completed"><div class="y">${d.count || ""}</div><div class="b" style="height:${(d.count / max) * 100}px;${d.count ? "" : "opacity:.25"}"></div><div class="x">${d.label}</div></div>`).join("")}
      </div>
      <p class="insight">${esc(trend)} Active days: ${activeDays} of ${days.length}. Current streak: ${streak} day${streak === 1 ? "" : "s"}.</p>
    </div>

    <div class="two">
      <div class="panel">
        <h2>Daily summary</h2>
        <table><thead><tr><th>Day</th><th class="n">Done</th><th class="n">Time</th></tr></thead><tbody>${rows(byDay, dayLabel, 7)}</tbody></table>
      </div>
      <div class="panel">
        <h2>Weekly summary</h2>
        <table><thead><tr><th>Week</th><th class="n">Done</th><th class="n">Time</th></tr></thead><tbody>${rows(byWeek, weekLabel, 8)}</tbody></table>
      </div>
    </div>
    <div class="panel">
      <h2>Monthly summary</h2>
      <table><thead><tr><th>Month</th><th class="n">Done</th><th class="n">Time</th></tr></thead><tbody>${rows(byMonth, monthLabel, 12)}</tbody></table>
    </div>`;

  $("#range").onchange = e => { perfRange = Number(e.target.value); renderPerformance(); };
}

/* ---------- Reminders ---------- */
function checkReminders() {
  const n = Date.now();
  let changed = false;
  tasks.forEach(t => {
    if (!t.reminder || t.notified || t.status === "done") return;
    if (new Date(t.reminder).getTime() <= n) {
      t.notified = true;
      changed = true;
      toast("Reminder: " + t.title);
      if ("Notification" in window && Notification.permission === "granted") {
        try { new Notification("Reminder", { body: t.title }); } catch (e) { /* ignore */ }
      }
    }
  });
  if (changed) save();
}
if ("Notification" in window && Notification.permission === "default") {
  document.addEventListener("click", function ask() {
    Notification.requestPermission();
    document.removeEventListener("click", ask);
  });
}
setInterval(checkReminders, 30000);

/* ---------- Backup ---------- */
$("#exportBtn").onclick = () => {
  const blob = new Blob([JSON.stringify(tasks, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "taskboard-backup-" + todayStr() + ".json";
  a.click();
  URL.revokeObjectURL(a.href);
};
$("#importBtn").onclick = () => $("#importFile").click();
$("#importFile").onchange = e => {
  const f = e.target.files[0];
  if (!f) return;
  const r = new FileReader();
  r.onload = () => {
    try {
      const data = JSON.parse(r.result);
      if (!Array.isArray(data)) throw new Error("bad format");
      if (!confirm("Replace current tasks with " + data.length + " tasks from this backup?")) return;
      tasks = data;
      save();
      route();
    } catch (err) {
      toast("That file is not a valid backup.");
    }
  };
  r.readAsText(f);
  e.target.value = "";
};

/* ---------- Start ---------- */
route();
checkReminders();
