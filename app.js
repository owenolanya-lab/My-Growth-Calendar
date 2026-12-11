(() => {
  "use strict";
  const STORAGE_KEY = "my-growth-calendar-v1";
  const DEFAULT_HABITS = [
    "Gym / Workout", "Trading Studies", "Trading Practice", "Cybersecurity Studies",
    "Reading", "Waking Up Early", "Sleeping On Time"
  ];
  const QUOTES = [
    "You don't have to be extreme, just consistent.",
    "Small steps, every day.",
    "The secret of getting ahead is getting started.",
    "You are allowed to be a work in progress and still be proud of yourself.",
    "Discipline is choosing what you want most over what you want now.",
    "A little progress each day adds up to big results.",
    "Keep showing up. Your future self is taking notes.",
    "You don't rise to the level of your goals. You fall to the level of your systems.",
    "Make today a little better than yesterday.",
    "Success is the sum of small efforts, repeated day in and day out."
  ];
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  let todayKey = dateKey(new Date());
  let state = loadState();
  let selectedDate = todayKey;
  let now = new Date();
  let calendarMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  let reportMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  let activeView = "overview";
  let toastTimer;

  function dateKey(date) {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
  }
  function parseDate(key) {
    const [year, month, day] = key.split("-").map(Number);
    return new Date(year, month - 1, day);
  }
  function dateOffset(key, amount) {
    const date = parseDate(key);
    date.setDate(date.getDate() + amount);
    return dateKey(date);
  }
  function defaultState() {
    return {
      habits: DEFAULT_HABITS.map((name, i) => ({ id: `habit-${i + 1}`, name, createdAt: todayKey })),
      checkins: {}, goals: [], countdowns: [],
      settings: { name: "", weekStart: 1 },
      notes: {}
    };
  }
  function loadState() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
      if (saved && Array.isArray(saved.habits) && saved.checkins && typeof saved.checkins === "object") {
        return { ...defaultState(), ...saved, settings: { ...defaultState().settings, ...saved.settings }, notes: saved.notes || {} };
      }
    } catch (error) {
      console.warn("Could not read saved growth calendar data.", error);
    }
    return defaultState();
  }
  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (error) {
      console.error("Could not save growth calendar data.", error);
      showToast("Couldn't save. Your browser storage may be full.");
    }
  }
  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
  }
  function showToast(message) {
    const toast = $("#toast");
    toast.textContent = message;
    toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove("show"), 2600);
  }
  function getStatus(day, habitId) {
    return state.checkins[day]?.[habitId] || "";
  }
  function setStatus(day, habitId, status) {
    if (!state.checkins[day]) state.checkins[day] = {};
    if (status) state.checkins[day][habitId] = status;
    else delete state.checkins[day][habitId];
    if (!Object.keys(state.checkins[day]).length) delete state.checkins[day];
    save();
    renderAll();
  }
  function statusesForDay(day) {
    const record = state.checkins[day] || {};
    return state.habits.map(habit => record[habit.id] || "");
  }
  function dayStats(day) {
    const statuses = statusesForDay(day);
    const done = statuses.filter(status => status === "done").length;
    const missed = statuses.filter(status => status === "missed").length;
    const tracked = done + missed;
    return { done, missed, total: statuses.length, tracked, rate: statuses.length ? Math.round(done / statuses.length * 100) : 0 };
  }
  function weekStart(key) {
    const date = parseDate(key);
    const first = state.settings.weekStart === 0 ? 0 : 1;
    const offset = (date.getDay() - first + 7) % 7;
    date.setDate(date.getDate() - offset);
    return dateKey(date);
  }
  function currentStreak() {
    let key = todayKey;
    if (dayStats(key).done === 0 && dayStats(key).tracked === 0) key = dateOffset(key, -1);
    let streak = 0;
    while (state.habits.length && dayStats(key).rate === 100 && dayStats(key).tracked === state.habits.length) {
      streak++;
      key = dateOffset(key, -1);
    }
    return streak;
  }
  function habitStreak(habitId) {
    let key = todayKey;
    if (getStatus(key, habitId) !== "done") key = dateOffset(key, -1);
    let streak = 0;
    while (getStatus(key, habitId) === "done") { streak++; key = dateOffset(key, -1); }
    return streak;
  }
  function habitWeeklyStreak(habitId) {
    const completedWeeks = new Set(
      Object.entries(state.checkins)
        .filter(([, record]) => record[habitId] === "done")
        .map(([key]) => weekStart(key))
    );
    let key = weekStart(todayKey);
    if (!completedWeeks.has(key)) key = dateOffset(key, -7);
    let streak = 0;
    while (completedWeeks.has(key)) {
      streak++;
      key = dateOffset(key, -7);
    }
    return streak;
  }
  function habitRate(habitId, days = 30) {
    let done = 0, tracked = 0;
    for (let i = 0; i < days; i++) {
      const status = getStatus(dateOffset(todayKey, -i), habitId);
      if (status) tracked++;
      if (status === "done") done++;
    }
    return { done, tracked, rate: tracked ? Math.round(done / tracked * 100) : 0 };
  }
  function longestStreak() {
    let longest = 0, run = 0;
    const keys = Object.keys(state.checkins).sort();
    if (!keys.length) return 0;
    let previous = "";
    keys.forEach(key => {
      const stats = dayStats(key);
      if (stats.total && stats.tracked === stats.total && stats.rate === 100 && (!previous || dateOffset(previous, 1) === key)) run++;
      else if (stats.total && stats.tracked === stats.total && stats.rate === 100) run = 1;
      else run = 0;
      longest = Math.max(longest, run);
      previous = key;
    });
    return longest;
  }
  function daysBetween(target) {
    const [year, month, day] = target.split("-").map(Number);
    const targetDate = new Date(year, month - 1, day);
    const currentDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    return Math.ceil((targetDate - currentDate) / 86400000);
  }
  function percentBar(value) {
    return `<div class="progress-track"><span style="width:${Math.max(0, Math.min(100, value))}%"></span></div>`;
  }
  function countdownUnits(target) {
    const [year, month, day] = target.split("-").map(Number);
    const end = new Date(year, month - 1, day, 0, 0, 0).getTime();
    const seconds = Math.max(0, Math.floor((end - Date.now()) / 1000));
    const values = [Math.floor(seconds / 86400), Math.floor(seconds % 86400 / 3600), Math.floor(seconds % 3600 / 60), seconds % 60];
    return `<div class="countdown-units">${values.map((value, i) => `<div class="time-unit"><b data-countdown-value="${i}" data-target="${escapeHtml(target)}">${String(value).padStart(2, "0")}</b><small>${["Days", "Hours", "Mins", "Secs"][i]}</small></div>`).join("")}</div>`;
  }
  function renderAll() {
    renderHeader();
    renderOverview();
    renderCalendar();
    renderHabits();
    renderCountdowns();
    renderGoals();
    renderAnalytics();
    renderSettings();
  }
  function renderHeader() {
    const date = new Date();
    $("#top-date").textContent = date.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
    $("#welcome-date").textContent = date.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric", year: "numeric" });
    const name = state.settings.name.trim();
    $("#greeting").innerHTML = `${name ? `Good ${dayPart()}, ${escapeHtml(name)}` : "Make today count"}<span>.</span>`;
    $("#sidebar-name").textContent = name || "Your journey";
    $("#avatar").textContent = name ? name.charAt(0).toUpperCase() : "G";
  }
  function dayPart() {
    const hour = new Date().getHours();
    return hour < 12 ? "morning" : hour < 17 ? "afternoon" : "evening";
  }
  function quoteForToday() {
    const day = Math.floor(new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime() / 86400000);
    return QUOTES[((day % QUOTES.length) + QUOTES.length) % QUOTES.length];
  }
  function renderOverview() {
    const today = dayStats(todayKey);
    const monthKey = todayKey.slice(0, 7);
    let monthDone = 0, monthTracked = 0;
    Object.entries(state.checkins).forEach(([key, record]) => {
      if (key.startsWith(monthKey)) Object.values(record).forEach(status => { if (status) monthTracked++; if (status === "done") monthDone++; });
    });
    const consistency = monthTracked ? Math.round(monthDone / monthTracked * 100) : 0;
    $("#dashboard-stats").innerHTML = [
      statCard("TODAY'S PROGRESS", `${today.rate}%`, `${today.done} of ${today.total} habits completed`, "◉"),
      statCard("CURRENT STREAK", `${currentStreak()} <small>days</small>`, "Consecutive fully-completed days", "♨"),
      statCard("TOTAL HABITS", state.habits.length, "Your daily commitments", "✓"),
      statCard("MONTHLY CONSISTENCY", `${consistency}%`, `${monthDone} completed check-ins this month`, "↗")
    ].join("");
    const list = $("#today-habits");
    if (!state.habits.length) list.innerHTML = `<div class="today-empty">No habits yet. Add one to get started.</div>`;
    else list.innerHTML = state.habits.slice(0, 6).map(habit => {
      const status = getStatus(todayKey, habit.id);
      return `<div class="today-item"><span class="habit-symbol">${habit.name.toLowerCase().includes("read") ? "⌑" : "✳"}</span><span class="today-item-label">${escapeHtml(habit.name)}</span><small>${status === "done" ? "Done" : status === "missed" ? "Missed" : "Not yet"}</small><button class="check-button ${status === "done" ? "checked" : status === "missed" ? "missed" : ""}" data-toggle-habit="${escapeHtml(habit.id)}" aria-label="Toggle ${escapeHtml(habit.name)}">${status === "done" ? "✓" : status === "missed" ? "×" : "✓"}</button></div>`;
    }).join("") + (state.habits.length > 6 ? `<button class="text-button" data-view="habits">+ ${state.habits.length - 6} more habits</button>` : "");
    const start = weekStart(todayKey);
    const weekDays = Array.from({ length: 7 }, (_, index) => dateOffset(start, index));
    const labels = weekDays.map(key => parseDate(key).toLocaleDateString(undefined, { weekday: "short" }));
    $("#week-bars").innerHTML = weekDays.map((key, index) => `<div class="week-day ${key === todayKey ? "today" : ""}"><div class="week-bar-track"><div class="week-bar-fill" style="height:${dayStats(key).rate}%"></div></div><small>${labels[index]}</small></div>`).join("");
    const elapsedDays = Math.floor((parseDate(todayKey) - parseDate(start)) / 86400000) + 1;
    const weekDone = weekDays.slice(0, elapsedDays).reduce((sum, key) => sum + dayStats(key).done, 0);
    const weekTarget = state.habits.length * elapsedDays;
    const weekPercent = weekTarget ? Math.round(weekDone / weekTarget * 100) : 0;
    $("#week-total").textContent = `${weekDone} / ${weekTarget} done`;
    $("#week-percent").textContent = `${weekPercent}%`;
    $("#week-progress").style.width = `${weekPercent}%`;
    $("#primary-countdown").innerHTML = countdownUnits("2027-01-01");
    $("#daily-quote").textContent = quoteForToday();
    $("#sidebar-quote").textContent = quoteForToday();
    $("#daily-notes").value = state.notes[todayKey] || "";
    $("#overview-goals").innerHTML = state.goals.filter(goal => !goal.completed).slice(0, 3).map(goal => {
      const days = daysBetween(goal.deadline);
      return `<div class="goal-preview"><div class="goal-meta"><span>${goal.deadline ? days < 0 ? "Past due" : `${days} days left` : "No deadline"}</span><span>${Number(goal.progress) || 0}%</span></div><h3>${escapeHtml(goal.title)}</h3>${percentBar(Number(goal.progress) || 0)}<span class="goal-progress-label">${escapeHtml(goal.description || "Keep moving forward")}</span></div>`;
    }).join("") || `<div class="goal-empty">Your goals will show up here. Add one to bring your next milestone into focus.</div>`;
  }
  function statCard(label, value, foot, icon) {
    return `<article class="stat-card"><div class="stat-head"><span>${label}</span><span class="stat-icon">${icon}</span></div><div class="stat-value">${value}</div><div class="stat-foot">${foot}</div></article>`;
  }
  function renderCalendar() {
    $("#calendar-month").textContent = calendarMonth.toLocaleDateString(undefined, { month: "long", year: "numeric" });
    const startDay = state.settings.weekStart === 0 ? 0 : 1;
    const weekdayLabels = state.settings.weekStart === 0 ? ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] : ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
    const first = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth(), 1);
    const offset = (first.getDay() - startDay + 7) % 7;
    const firstCell = new Date(first.getFullYear(), first.getMonth(), 1 - offset);
    let html = weekdayLabels.map(day => `<div class="calendar-weekday">${day}</div>`).join("");
    for (let i = 0; i < 42; i++) {
      const date = new Date(firstCell.getFullYear(), firstCell.getMonth(), firstCell.getDate() + i);
      const key = dateKey(date);
      const stats = dayStats(key);
      const inMonth = date.getMonth() === calendarMonth.getMonth();
      const classNames = ["calendar-day", inMonth ? "" : "other-month", key === todayKey ? "today" : "", key === selectedDate ? "selected" : ""].filter(Boolean).join(" ");
      let indicator = "";
      if (stats.tracked) {
        const type = stats.rate === 100 ? "done" : stats.done > 0 ? "partial" : "missed";
        indicator = `<i class="day-indicator ${type}"></i><small class="day-progress">${stats.done}/${stats.total}</small>`;
      }
      html += `<button class="${classNames}" data-select-date="${key}" aria-label="${date.toLocaleDateString(undefined, { dateStyle: "full" })}, ${stats.done} of ${stats.total} habits done"><span class="day-number">${date.getDate()}</span>${indicator}</button>`;
    }
    $("#calendar-grid").innerHTML = html;
    const selected = parseDate(selectedDate);
    $("#selected-date-title").textContent = selected.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" });
    const stats = dayStats(selectedDate);
    $("#selected-date-summary").textContent = stats.total ? `${stats.done} of ${stats.total} completed${stats.missed ? ` · ${stats.missed} missed` : ""}` : "No habits to track yet.";
    $("#selected-day-habits").innerHTML = state.habits.length ? state.habits.map(habit => {
      const status = getStatus(selectedDate, habit.id);
      return `<div class="day-habit"><span class="day-habit-name">${escapeHtml(habit.name)}</span><div class="day-status-buttons"><button class="status-btn ${status === "done" ? "selected-done" : ""}" data-set-status="${escapeHtml(habit.id)}" data-status="done" aria-label="Mark ${escapeHtml(habit.name)} completed">Done</button><button class="status-btn ${status === "missed" ? "selected-missed" : ""}" data-set-status="${escapeHtml(habit.id)}" data-status="missed" aria-label="Mark ${escapeHtml(habit.name)} missed">Missed</button><button class="status-btn ${!status ? "selected-skip" : ""}" data-set-status="${escapeHtml(habit.id)}" data-status="" aria-label="Clear ${escapeHtml(habit.name)} status">—</button></div></div>`;
    }).join("") : `<div class="today-empty">Add a habit to start tracking your progress.</div>`;
    $("#selected-day-notes").value = state.notes[selectedDate] || "";
    $("#selected-day-notes").oninput = event => {
      state.notes[selectedDate] = event.target.value;
      if (selectedDate === todayKey) $("#daily-notes").value = event.target.value;
      save();
    };
  }
  function renderHabits() {
    const completedToday = state.habits.filter(habit => getStatus(todayKey, habit.id) === "done").length;
    $("#habit-summary").innerHTML = `<div class="summary-tile"><span>YOUR DAILY HABITS</span><b>${state.habits.length}</b></div><div class="summary-tile"><span>COMPLETED TODAY</span><b>${completedToday} / ${state.habits.length}</b></div><div class="summary-tile"><span>LONGEST INDIVIDUAL STREAK</span><b>${Math.max(0, ...state.habits.map(habit => longestHabitStreak(habit.id)))} days</b></div>`;
    $("#habit-manager").innerHTML = state.habits.length ? state.habits.map(habit => {
      const rate = habitRate(habit.id);
      const status = getStatus(todayKey, habit.id);
      return `<article class="habit-row"><span class="habit-symbol">✳</span><div class="habit-info"><h3>${escapeHtml(habit.name)}</h3><p>${rate.done} completed check-ins in the last 30 days</p></div><div class="habit-stat"><b>${rate.rate}%</b><small>30-day rate</small></div><div class="habit-stat"><b>${habitStreak(habit.id)} days</b><small>daily streak</small></div><div class="habit-stat"><b>${habitWeeklyStreak(habit.id)} wks</b><small>weekly streak</small></div><button class="check-button habit-check ${status === "done" ? "checked" : status === "missed" ? "missed" : ""}" data-toggle-habit="${escapeHtml(habit.id)}" aria-label="Toggle ${escapeHtml(habit.name)}">${status === "done" ? "✓" : status === "missed" ? "×" : "✓"}</button><div class="row-actions"><button class="small-icon-button" data-edit-habit="${escapeHtml(habit.id)}" title="Edit habit">✎</button><button class="small-icon-button delete" data-delete-habit="${escapeHtml(habit.id)}" title="Delete habit">×</button></div></article>`;
    }).join("") : `<div class="empty-state">Your next chapter starts with one small habit.<br><br><button class="button button-primary" id="empty-add-habit">＋ Add your first habit</button></div>`;
  }
  function longestHabitStreak(id) {
    const days = Object.keys(state.checkins).filter(key => state.checkins[key]?.[id] === "done").sort();
    let longest = 0, run = 0, previous = "";
    days.forEach(key => { run = previous && dateOffset(previous, 1) === key ? run + 1 : 1; longest = Math.max(longest, run); previous = key; });
    return longest;
  }
  function renderCountdowns() {
    const defaultCountdown = { id: "primary-2027", title: "2027: My Year of Growth", target: "2027-01-01", description: "A new year. A new chapter. Keep building." };
    const items = [defaultCountdown, ...state.countdowns];
    $("#countdown-list").innerHTML = items.map((item, index) => {
      const days = daysBetween(item.target);
      const primary = index === 0;
      const remaining = days < 0 ? `<div class="countdown-overdue">This date has passed. Every day still counts.</div>` : days === 0 ? `<div class="countdown-overdue">The day is here. Make it count.</div>` : "";
      const deleteButton = primary ? "" : `<button class="small-icon-button delete" data-delete-countdown="${escapeHtml(item.id)}" title="Delete countdown">×</button>`;
      return `<article class="countdown-card ${primary ? "primary" : ""}"><div class="countdown-card-top"><div><div class="eyebrow">${primary ? "YOUR NORTH STAR" : "COUNTING DOWN"}</div><h2>${escapeHtml(item.title)}</h2><p class="muted">${escapeHtml(item.description || "A little closer, every day.")}</p></div><div class="row-actions">${primary ? "" : `<button class="small-icon-button" data-edit-countdown="${escapeHtml(item.id)}" title="Edit countdown">✎</button>`}${deleteButton}</div></div>${countdownUnits(item.target)}${remaining}<div class="countdown-date">TARGET DATE · ${parseDate(item.target).toLocaleDateString(undefined, { month: "long", day: "numeric", year: "numeric" })}</div></article>`;
    }).join("");
  }
  function renderGoals() {
    const active = state.goals.filter(goal => !goal.completed);
    const complete = state.goals.filter(goal => goal.completed);
    $("#goal-summary").innerHTML = `<div class="summary-tile"><span>ACTIVE GOALS</span><b>${active.length}</b></div><div class="summary-tile"><span>COMPLETED MILESTONES</span><b>${complete.length}</b></div><div class="summary-tile"><span>GOALS DUE THIS MONTH</span><b>${active.filter(goal => goal.deadline && goal.deadline.slice(0, 7) === todayKey.slice(0, 7)).length}</b></div>`;
    $("#goals-list").innerHTML = state.goals.length ? state.goals.map(goal => {
      const days = goal.deadline ? daysBetween(goal.deadline) : null;
      const due = goal.completed ? "Milestone complete" : days === null ? "No deadline" : days < 0 ? `${Math.abs(days)} days overdue` : days === 0 ? "Due today" : `${days} days left`;
      return `<article class="goal-row"><span class="habit-symbol">${goal.completed ? "✓" : "◎"}</span><div class="goal-info"><h3>${escapeHtml(goal.title)}</h3><p>${escapeHtml(goal.description || "A meaningful step forward")}</p>${percentBar(goal.completed ? 100 : Number(goal.progress) || 0)}</div><label class="goal-progress-control" title="Update goal progress"><input type="range" min="0" max="100" step="5" value="${goal.completed ? 100 : Number(goal.progress) || 0}" data-goal-progress="${escapeHtml(goal.id)}" ${goal.completed ? "disabled" : ""}><span>${goal.completed ? 100 : Number(goal.progress) || 0}%</span></label><div class="goal-deadline"><b class="${goal.completed ? "goal-complete" : ""}">${due}</b><small>${goal.deadline ? parseDate(goal.deadline).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }) : "Set a deadline"}</small></div><div class="row-actions"><button class="small-icon-button" data-toggle-goal="${escapeHtml(goal.id)}" title="${goal.completed ? "Reopen goal" : "Mark complete"}">${goal.completed ? "↶" : "✓"}</button><button class="small-icon-button" data-edit-goal="${escapeHtml(goal.id)}" title="Edit goal">✎</button><button class="small-icon-button delete" data-delete-goal="${escapeHtml(goal.id)}" title="Delete goal">×</button></div></article>`;
    }).join("") : `<div class="empty-state">You don't need the whole plan. Just the next milestone.<br><br><button class="button button-primary" id="empty-add-goal">＋ Set your first goal</button></div>`;
  }
  function renderAnalytics() {
    const allCheckins = Object.values(state.checkins).flatMap(record => Object.values(record)).filter(Boolean);
    const done = allCheckins.filter(status => status === "done").length;
    const tracked = allCheckins.length;
    const avg = tracked ? Math.round(done / tracked * 100) : 0;
    $("#analytics-stats").innerHTML = [
      statCard("CURRENT STREAK", `${currentStreak()} <small>days</small>`, "Fully completed days in a row", "♨"),
      statCard("LONGEST STREAK", `${longestStreak()} <small>days</small>`, "Your personal best", "↗"),
      statCard("TOTAL COMPLETED", done, "Habit check-ins marked done", "✓"),
      statCard("OVERALL COMPLETION", `${avg}%`, `${tracked} total check-ins recorded`, "◉")
    ].join("");
    const keys = Array.from({ length: 30 }, (_, index) => dateOffset(todayKey, index - 29));
    $("#performance-chart").innerHTML = keys.map(key => {
      const stats = dayStats(key);
      return `<div class="chart-column" title="${parseDate(key).toLocaleDateString()}: ${stats.rate}%"><i style="height:${stats.tracked ? Math.max(stats.rate, 2) : 2}%"></i><small>${parseDate(key).getDate()}</small></div>`;
    }).join("");
    $("#habit-rates").innerHTML = state.habits.length ? state.habits.map(habit => {
      const stats = habitRate(habit.id);
      return `<div><div class="rate-row-head"><span>${escapeHtml(habit.name)}</span><span>${stats.rate}% · ${stats.done}/${stats.tracked || 0}</span></div><div class="rate-track"><i style="width:${stats.rate}%"></i></div></div>`;
    }).join("") : `<p class="muted">Add habits to see individual completion rates.</p>`;
    renderMonthly();
  }
  function renderMonthly() {
    $("#report-month-label").textContent = reportMonth.toLocaleDateString(undefined, { month: "long", year: "numeric" });
    const year = reportMonth.getFullYear(), month = reportMonth.getMonth();
    const totalDays = new Date(year, month + 1, 0).getDate();
    let done = 0, tracked = 0, activeDays = 0, perfectDays = 0;
    for (let day = 1; day <= totalDays; day++) {
      const key = dateKey(new Date(year, month, day));
      const stats = dayStats(key);
      if (stats.tracked) activeDays++;
      if (stats.tracked && stats.tracked === stats.total && stats.rate === 100) perfectDays++;
      Object.values(state.checkins[key] || {}).forEach(status => { if (status) tracked++; if (status === "done") done++; });
    }
    const consistency = tracked ? Math.round(done / tracked * 100) : 0;
    $("#monthly-summary").innerHTML = `<div class="monthly-summary-grid"><div class="monthly-metric"><span>CONSISTENCY</span><b>${consistency}%</b></div><div class="monthly-metric"><span>COMPLETED CHECK-INS</span><b>${done}</b></div><div class="monthly-metric"><span>DAYS YOU SHOWED UP</span><b>${activeDays}</b></div><div class="monthly-metric"><span>PERFECT DAYS</span><b>${perfectDays}</b></div></div><p class="month-insight">${tracked ? `You completed ${done} of ${tracked} tracked habits this month. Every check-in is proof that you showed up.` : "Your monthly report is ready when you are. Check in on a habit to start building your story."}</p>`;
  }
  function renderSettings() {
    $("#user-name").value = state.settings.name || "";
    $("#week-start").value = String(state.settings.weekStart === 0 ? 0 : 1);
  }
  function setView(view) {
    if (!$("#view-" + view)) return;
    activeView = view;
    $$(".view").forEach(section => section.classList.toggle("active", section.id === `view-${view}`));
    $$(".nav-link").forEach(button => button.classList.toggle("active", button.dataset.view === view));
    $("#page-title").textContent = ({ overview: "Overview", calendar: "Calendar", habits: "Habits", goals: "Goals & milestones", analytics: "Analytics", countdowns: "Countdowns", settings: "Settings" })[view];
    $("#sidebar").classList.remove("open");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  function openForm(title, fields, onSave) {
    $("#modal-title").textContent = title;
    const dialog = $("#item-dialog");
    const container = $("#modal-fields");
    container.innerHTML = fields.map(field => {
      const value = field.value ?? "";
      const type = field.type || "text";
      const control = type === "textarea"
        ? `<textarea class="modal-input" name="${field.name}" maxlength="${field.maxlength || 180}" ${field.required ? "required" : ""} placeholder="${escapeHtml(field.placeholder || "")}">${escapeHtml(value)}</textarea>`
        : `<input class="modal-input" name="${field.name}" type="${type}" value="${escapeHtml(value)}" ${field.required ? "required" : ""} ${field.min !== undefined ? `min="${field.min}"` : ""} ${field.max !== undefined ? `max="${field.max}"` : ""} placeholder="${escapeHtml(field.placeholder || "")}">`;
      return `<div class="modal-field"><label>${escapeHtml(field.label)}</label>${control}</div>`;
    }).join("");
    const form = $("#item-form");
    form.onsubmit = event => {
      event.preventDefault();
      const data = Object.fromEntries(new FormData(form).entries());
      const result = onSave(data);
      if (result !== false) { dialog.close(); renderAll(); }
    };
    $("#modal-cancel").onclick = () => dialog.close();
    dialog.showModal();
  }
  function addHabit(existing) {
    openForm(existing ? "Edit habit" : "Add a habit", [{ name: "name", label: "Habit name", value: existing?.name || "", required: true, maxlength: 55, placeholder: "e.g. Morning walk" }], data => {
      const name = data.name.trim();
      if (!name) return false;
      if (existing) existing.name = name;
      else state.habits.push({ id: crypto.randomUUID ? crypto.randomUUID() : `habit-${Date.now()}`, name, createdAt: todayKey });
      save(); showToast(existing ? "Habit updated." : "Habit added.");
    });
  }
  function addCountdown(existing) {
    openForm(existing ? "Edit countdown" : "Create a countdown", [
      { name: "title", label: "What are you counting down to?", value: existing?.title || "", required: true, maxlength: 70, placeholder: "e.g. Launch my portfolio" },
      { name: "target", label: "Target date", type: "date", value: existing?.target || "" , required: true },
      { name: "description", label: "A little context (optional)", value: existing?.description || "", maxlength: 120, placeholder: "Why does this matter to you?" }
    ], data => {
      if (!data.target || !parseDate(data.target).getTime()) return false;
      if (existing) Object.assign(existing, { title: data.title.trim(), target: data.target, description: data.description.trim() });
      else state.countdowns.push({ id: crypto.randomUUID ? crypto.randomUUID() : `countdown-${Date.now()}`, title: data.title.trim(), target: data.target, description: data.description.trim() });
      save(); showToast(existing ? "Countdown updated." : "Countdown created.");
    });
  }
  function addGoal(existing) {
    openForm(existing ? "Edit your goal" : "Set a new goal", [
      { name: "title", label: "Your goal", value: existing?.title || "", required: true, maxlength: 70, placeholder: "e.g. Finish my certification" },
      { name: "description", label: "Why it matters (optional)", value: existing?.description || "", maxlength: 140, placeholder: "What will this make possible?" },
      { name: "deadline", label: "Target date (optional)", type: "date", value: existing?.deadline || "" },
      { name: "progress", label: "Progress (%)", type: "number", value: existing?.progress ?? 0, min: 0, max: 100 }
    ], data => {
      const progress = Math.max(0, Math.min(100, Number(data.progress) || 0));
      if (existing) Object.assign(existing, { title: data.title.trim(), description: data.description.trim(), deadline: data.deadline, progress, completed: progress === 100 });
      else state.goals.push({ id: crypto.randomUUID ? crypto.randomUUID() : `goal-${Date.now()}`, title: data.title.trim(), description: data.description.trim(), deadline: data.deadline, progress, completed: progress === 100 });
      save(); showToast(existing ? "Goal updated." : "Goal added.");
    });
  }
  function exportData() {
    const blob = new Blob([JSON.stringify({ version: 1, exportedAt: new Date().toISOString(), data: state }, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url; link.download = `my-growth-calendar-backup-${todayKey}.json`;
    link.click(); URL.revokeObjectURL(url);
    showToast("Your backup is ready.");
  }
  function importData(file) {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(reader.result);
        const incoming = parsed.data || parsed;
        const isObject = value => value !== null && typeof value === "object" && !Array.isArray(value);
        const validDate = value => typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) && dateKey(parseDate(value)) === value;
        const valid = isObject(incoming) &&
          Array.isArray(incoming.habits) && incoming.habits.every(habit => isObject(habit) && typeof habit.id === "string" && typeof habit.name === "string") &&
          isObject(incoming.checkins) && Object.entries(incoming.checkins).every(([day, record]) => validDate(day) && isObject(record) && Object.values(record).every(status => status === "done" || status === "missed")) &&
          Array.isArray(incoming.goals) && incoming.goals.every(goal => isObject(goal) && typeof goal.id === "string" && typeof goal.title === "string" && Number.isFinite(Number(goal.progress)) && typeof goal.completed === "boolean" && (!goal.deadline || validDate(goal.deadline))) &&
          Array.isArray(incoming.countdowns) && incoming.countdowns.every(item => isObject(item) && typeof item.id === "string" && typeof item.title === "string" && validDate(item.target)) &&
          (!incoming.settings || (isObject(incoming.settings) && (incoming.settings.weekStart === 0 || incoming.settings.weekStart === 1) && typeof incoming.settings.name === "string")) &&
          (!incoming.notes || (isObject(incoming.notes) && Object.entries(incoming.notes).every(([day, note]) => validDate(day) && typeof note === "string")));
        if (!valid) throw new Error("This file is not a valid My Growth Calendar backup.");
        if (!confirm("Import this backup and replace the data currently saved in this browser?")) return;
        state = { ...defaultState(), ...incoming, settings: { ...defaultState().settings, ...incoming.settings }, notes: incoming.notes || {} };
        save(); renderAll(); showToast("Backup restored successfully.");
      } catch (error) { showToast(error.message || "Couldn't read that backup file."); }
    };
    reader.onerror = () => showToast("Couldn't read that file.");
    reader.readAsText(file);
  }
  function updateCountdowns() {
    $$("[data-countdown-value]").forEach(node => {
      const target = node.dataset.target;
      const [year, month, day] = target.split("-").map(Number);
      const seconds = Math.max(0, Math.floor((new Date(year, month - 1, day).getTime() - Date.now()) / 1000));
      const i = Number(node.dataset.countdownValue);
      const values = [Math.floor(seconds / 86400), Math.floor(seconds % 86400 / 3600), Math.floor(seconds % 3600 / 60), seconds % 60];
      node.textContent = String(values[i]).padStart(2, "0");
    });
  }
  document.addEventListener("click", event => {
    const viewButton = event.target.closest("[data-view]");
    if (viewButton) { setView(viewButton.dataset.view); return; }
    const toggle = event.target.closest("[data-toggle-habit]");
    if (toggle) {
      const id = toggle.dataset.toggleHabit;
      setStatus(todayKey, id, getStatus(todayKey, id) === "done" ? "" : "done");
      return;
    }
    const dateButton = event.target.closest("[data-select-date]");
    if (dateButton) { selectedDate = dateButton.dataset.selectDate; renderCalendar(); return; }
    const statusButton = event.target.closest("[data-set-status]");
    if (statusButton) { setStatus(selectedDate, statusButton.dataset.setStatus, statusButton.dataset.status); return; }
    const editHabit = event.target.closest("[data-edit-habit]");
    if (editHabit) { addHabit(state.habits.find(h => h.id === editHabit.dataset.editHabit)); return; }
    const deleteHabit = event.target.closest("[data-delete-habit]");
    if (deleteHabit) {
      const habit = state.habits.find(h => h.id === deleteHabit.dataset.deleteHabit);
      if (habit && confirm(`Delete "${habit.name}" and its check-in history?`)) {
        state.habits = state.habits.filter(h => h.id !== habit.id);
        Object.values(state.checkins).forEach(record => delete record[habit.id]);
        save(); renderAll(); showToast("Habit and its history deleted.");
      }
      return;
    }
    const editCountdown = event.target.closest("[data-edit-countdown]");
    if (editCountdown) { addCountdown(state.countdowns.find(item => item.id === editCountdown.dataset.editCountdown)); return; }
    const deleteCountdown = event.target.closest("[data-delete-countdown]");
    if (deleteCountdown) {
      if (confirm("Delete this countdown?")) { state.countdowns = state.countdowns.filter(item => item.id !== deleteCountdown.dataset.deleteCountdown); save(); renderAll(); showToast("Countdown deleted."); }
      return;
    }
    const goalToggle = event.target.closest("[data-toggle-goal]");
    if (goalToggle) {
      const goal = state.goals.find(item => item.id === goalToggle.dataset.toggleGoal);
      if (goal) { goal.completed = !goal.completed; goal.progress = goal.completed ? 100 : Math.min(Number(goal.progress), 95); save(); renderAll(); showToast(goal.completed ? "Milestone celebrated!" : "Goal reopened."); }
      return;
    }
    const goalEdit = event.target.closest("[data-edit-goal]");
    if (goalEdit) { addGoal(state.goals.find(item => item.id === goalEdit.dataset.editGoal)); return; }
    const goalDelete = event.target.closest("[data-delete-goal]");
    if (goalDelete) {
      const goal = state.goals.find(item => item.id === goalDelete.dataset.deleteGoal);
      if (goal && confirm(`Delete "${goal.title}"?`)) { state.goals = state.goals.filter(item => item.id !== goal.id); save(); renderAll(); showToast("Goal deleted."); }
      return;
    }
    if (event.target.closest("#add-habit,#quick-add-habit,#empty-add-habit")) { addHabit(); return; }
    if (event.target.closest("#add-countdown")) { addCountdown(); return; }
    if (event.target.closest("#add-goal,#empty-add-goal")) { addGoal(); return; }
    if (event.target.closest("#prev-month")) { calendarMonth = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() - 1, 1); renderCalendar(); return; }
    if (event.target.closest("#next-month")) { calendarMonth = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 1); renderCalendar(); return; }
    if (event.target.closest("#calendar-today")) { calendarMonth = new Date(now.getFullYear(), now.getMonth(), 1); selectedDate = todayKey; renderCalendar(); return; }
    if (event.target.closest("#prev-report")) { reportMonth = new Date(reportMonth.getFullYear(), reportMonth.getMonth() - 1, 1); renderMonthly(); return; }
    if (event.target.closest("#next-report")) { reportMonth = new Date(reportMonth.getFullYear(), reportMonth.getMonth() + 1, 1); renderMonthly(); return; }
    if (event.target.closest("#export-data")) { exportData(); return; }
    if (event.target.closest("#import-data")) { $("#import-file").click(); return; }
    if (event.target.closest("#new-quote")) { $("#daily-quote").textContent = QUOTES[Math.floor(Math.random() * QUOTES.length)]; return; }
    if (event.target.closest("#monthly-report")) { reportMonth = new Date(now.getFullYear(), now.getMonth(), 1); renderMonthly(); $("#monthly-summary").scrollIntoView({ behavior: "smooth", block: "center" }); return; }
    if (event.target.closest("#menu-toggle")) { $("#sidebar").classList.toggle("open"); return; }
    if (event.target.closest("#modal-close,#modal-cancel")) { $("#item-dialog").close(); return; }
    if (event.target.closest("#save-settings")) {
      state.settings.name = $("#user-name").value.trim();
      state.settings.weekStart = Number($("#week-start").value);
      save(); renderAll(); showToast("Settings saved."); return;
    }
    if (event.target.closest("#reset-checkins")) {
      if (confirm("Reset all habit check-ins and daily notes? This cannot be undone.")) { state.checkins = {}; state.notes = {}; save(); renderAll(); showToast("Check-ins and notes reset."); }
      return;
    }
    if (event.target.closest("#reset-all")) {
      if (confirm("Reset everything, including habits, goals, countdowns, check-ins and settings? This cannot be undone.")) { state = defaultState(); save(); renderAll(); setView("overview"); showToast("Your tracking data has been reset."); }
    }
  });
  $("#daily-notes").addEventListener("input", event => {
    state.notes[todayKey] = event.target.value;
    save();
    $("#notes-saved").textContent = "SAVED";
    const selectedNotes = $("#selected-day-notes");
    if (selectedDate === todayKey && selectedNotes) selectedNotes.value = event.target.value;
  });
  $("#import-file").addEventListener("change", event => {
    const file = event.target.files[0];
    if (file) importData(file);
    event.target.value = "";
  });
  document.addEventListener("change", event => {
    if (event.target.matches("[data-goal-progress]")) {
      const goal = state.goals.find(item => item.id === event.target.dataset.goalProgress);
      if (goal) { goal.progress = Number(event.target.value); save(); renderAll(); }
    }
  });
  renderAll();
  setInterval(() => {
    const current = new Date();
    const currentKey = dateKey(current);
    now = current;
    if (currentKey !== todayKey) {
      todayKey = currentKey;
      selectedDate = currentKey;
      calendarMonth = new Date(current.getFullYear(), current.getMonth(), 1);
      renderAll();
    }
    updateCountdowns();
  }, 1000);
})();
