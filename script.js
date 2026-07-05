/* =========================================================
   DAYBOOK — script.js
   Handles: task state, form validation, chronological sorting,
   rendering, completion toggling, end-of-day summary, and the
   motivation feature.
   ========================================================= */

/* ---------------------------------------------------------
   1. STATE
   All tasks live in this in-memory array. Each task looks like:
   { id, name, start: "HH:MM", end: "HH:MM", completed: bool }
   Note: this is kept in memory only (no localStorage), so the
   list resets on page reload — that fits the "one day at a time"
   nature of a daily planner.
--------------------------------------------------------- */
let tasks = [];
let taskIdCounter = 0;

/* ---------------------------------------------------------
   2. DOM REFERENCES
--------------------------------------------------------- */
const taskForm = document.getElementById('taskForm');
const taskNameInput = document.getElementById('taskName');
const startTimeInput = document.getElementById('startTime');
const endTimeInput = document.getElementById('endTime');
const formError = document.getElementById('formError');

const taskListEl = document.getElementById('taskList');
const emptyState = document.getElementById('emptyState');
const progressPill = document.getElementById('progressPill');

const motivationText = document.getElementById('motivationText');
const dateDisplay = document.getElementById('dateDisplay');

const endDayBtn = document.getElementById('endDayBtn');
const summaryOverlay = document.getElementById('summaryOverlay');
const summaryStats = document.getElementById('summaryStats');
const summaryMessage = document.getElementById('summaryMessage');
const summaryIcon = document.getElementById('summaryIcon');
const closeSummary = document.getElementById('closeSummary');
const startNewDay = document.getElementById('startNewDay');

/* ---------------------------------------------------------
   3. MOTIVATIONAL MESSAGE BANKS
   Split into tiers so the message actually reflects progress,
   rather than being generic. Picked randomly within the tier
   that matches the user's completion ratio.
--------------------------------------------------------- */
const MESSAGES = {
  // Shown while the list is still empty
  start: [
    "A clear plan is the first win of the day. Add your first task.",
    "Every great day starts with a single scheduled task.",
    "Sketch the day out — future you will thank you."
  ],
  // Shown after adding tasks, before anything is completed
  inProgress: [
    "Your day is mapped out. One task at a time.",
    "Nice lineup — steady progress beats a rushed sprint.",
    "The plan is set. Now it's just about showing up for it."
  ],
  // Shown when some (but not all) tasks are completed
  midway: [
    "Momentum is building — keep the streak alive.",
    "You're making real progress today. Keep going.",
    "Halfway or more — future you is already proud."
  ],
  // Shown when 100% of tasks are completed
  allDone: [
    "Every task, done. That's a fantastic day's work.",
    "Full sweep! You showed up for every part of your plan.",
    "Perfect execution today — enjoy the rest you've earned."
  ],
  // End-of-day summary messages, keyed by rough performance tier
  summaryHigh: [
    "Outstanding day. You followed through on almost everything you set out to do — that consistency compounds fast.",
    "That's a genuinely strong day. Keep this rhythm going tomorrow and it'll start to feel automatic."
  ],
  summaryMid: [
    "Solid effort today. You made real progress — tomorrow, try tackling your top task first while your energy is highest.",
    "Good day overall. A few tasks slipped, but the ones you finished still count. Carry that momentum forward."
  ],
  summaryLow: [
    "Today was a tough one, but showing up and planning at all is a win. Tomorrow's a clean page — start small and build up.",
    "Not every day goes to plan, and that's alright. Pick one or two priorities for tomorrow and rebuild from there."
  ]
};

/* Utility: pick a random item from an array */
function randomFrom(list) {
  return list[Math.floor(Math.random() * list.length)];
}

/* ---------------------------------------------------------
   4. INITIAL SETUP
--------------------------------------------------------- */
function showTodayDate() {
  const today = new Date();
  dateDisplay.textContent = today.toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric'
  });
}

/* ---------------------------------------------------------
   5. FORM HANDLING — add a new task
--------------------------------------------------------- */
taskForm.addEventListener('submit', function (e) {
  e.preventDefault(); // stop the page from reloading
  formError.textContent = '';

  const name = taskNameInput.value.trim();
  const start = startTimeInput.value;
  const end = endTimeInput.value;

  // Basic validation: end time must be after start time
  if (start >= end) {
    formError.textContent = 'End time must be later than start time.';
    return;
  }

  const newTask = {
    id: ++taskIdCounter,
    name,
    start,
    end,
    completed: false
  };

  tasks.push(newTask);

  // Reset only the text/time fields, keep focus friendly for fast entry
  taskForm.reset();
  taskNameInput.focus();

  renderTasks();
  updateMotivation();
});

/* ---------------------------------------------------------
   6. SORTING
   Chronological sort by start time. Since start is "HH:MM" in
   24-hour format, plain string comparison sorts correctly.
--------------------------------------------------------- */
function getSortedTasks() {
  return [...tasks].sort((a, b) => a.start.localeCompare(b.start));
}

/* ---------------------------------------------------------
   7. RENDERING
--------------------------------------------------------- */
function formatTime(t) {
  // Convert "14:30" -> "2:30 PM" for friendlier display
  const [h, m] = t.split(':').map(Number);
  const period = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${String(m).padStart(2, '0')} ${period}`;
}

function getDurationLabel(start, end) {
  const [sh, sm] = start.split(':').map(Number);
  const [eh, em] = end.split(':').map(Number);
  const minutes = (eh * 60 + em) - (sh * 60 + sm);
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h > 0 && m > 0) return `${h}h ${m}m`;
  if (h > 0) return `${h}h`;
  return `${m}m`;
}

function renderTasks() {
  const sorted = getSortedTasks();

  // Toggle empty state vs list
  emptyState.style.display = sorted.length === 0 ? 'block' : 'none';
  taskListEl.style.display = sorted.length === 0 ? 'none' : 'block';

  // Rebuild the list from scratch — simplest approach for this scale of app
  taskListEl.innerHTML = '';

  sorted.forEach(task => {
    const li = document.createElement('li');
    li.className = 'task-card' + (task.completed ? ' completed' : '');
    li.dataset.id = task.id;

    li.innerHTML = `
      <div class="task-time">
        ${formatTime(task.start)}<br>
        <span style="font-weight:400; color: var(--ink-soft); font-size: 0.75rem;">to ${formatTime(task.end)}</span>
      </div>
      <div class="task-info">
        <div class="task-name">${escapeHtml(task.name)}</div>
        <div class="task-duration">${getDurationLabel(task.start, task.end)}</div>
      </div>
      <div class="task-actions">
        <button class="btn-check" title="${task.completed ? 'Mark incomplete' : 'Mark complete'}" data-action="toggle">
          ${task.completed ? '✓' : '○'}
        </button>
        <button class="btn-delete" title="Remove task" data-action="delete">✕</button>
      </div>
    `;

    taskListEl.appendChild(li);
  });

  updateProgressPill();
}

// Basic HTML escaping so task names can't break the markup
function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

function updateProgressPill() {
  const total = tasks.length;
  const done = tasks.filter(t => t.completed).length;
  progressPill.textContent = `${done} / ${total} done`;
}

/* ---------------------------------------------------------
   8. TASK LIST INTERACTIONS (event delegation)
   One listener on the parent handles both check and delete
   buttons for every task card, including future ones.
--------------------------------------------------------- */
taskListEl.addEventListener('click', function (e) {
  const btn = e.target.closest('button');
  if (!btn) return;

  const card = e.target.closest('.task-card');
  const id = Number(card.dataset.id);
  const action = btn.dataset.action;

  if (action === 'toggle') {
    const task = tasks.find(t => t.id === id);
    task.completed = !task.completed;
    renderTasks();
    updateMotivation();
  }

  if (action === 'delete') {
    tasks = tasks.filter(t => t.id !== id);
    renderTasks();
    updateMotivation();
  }
});

/* ---------------------------------------------------------
   9. MOTIVATION FEATURE
   Picks a message tier based on current completion ratio.
--------------------------------------------------------- */
function updateMotivation() {
  const total = tasks.length;
  const done = tasks.filter(t => t.completed).length;

  let tier;
  if (total === 0) {
    tier = MESSAGES.start;
  } else if (done === 0) {
    tier = MESSAGES.inProgress;
  } else if (done === total) {
    tier = MESSAGES.allDone;
  } else {
    tier = MESSAGES.midway;
  }

  motivationText.textContent = randomFrom(tier);
}

/* ---------------------------------------------------------
   10. END DAY SUMMARY
--------------------------------------------------------- */
endDayBtn.addEventListener('click', function () {
  const total = tasks.length;
  const done = tasks.filter(t => t.completed).length;
  const ratio = total === 0 ? 0 : done / total;

  // Build the stats line
  if (total === 0) {
    summaryStats.textContent = "No tasks were added today.";
  } else {
    summaryStats.textContent = `You completed ${done} of ${total} planned task${total === 1 ? '' : 's'}.`;
  }

  // Choose a message tier + icon based on performance
  let messageTier, icon;
  if (total === 0) {
    messageTier = MESSAGES.summaryLow;
    icon = '🌙';
  } else if (ratio >= 0.75) {
    messageTier = MESSAGES.summaryHigh;
    icon = '🌟';
  } else if (ratio >= 0.4) {
    messageTier = MESSAGES.summaryMid;
    icon = '🌤️';
  } else {
    messageTier = MESSAGES.summaryLow;
    icon = '🌙';
  }

  summaryIcon.textContent = icon;
  summaryMessage.textContent = randomFrom(messageTier);

  summaryOverlay.classList.add('open');
});

function closeSummaryModal() {
  summaryOverlay.classList.remove('open');
}

closeSummary.addEventListener('click', closeSummaryModal);
summaryOverlay.addEventListener('click', function (e) {
  if (e.target === summaryOverlay) closeSummaryModal(); // click outside modal closes it
});

// "Start a new day" clears all tasks and resets the planner
startNewDay.addEventListener('click', function () {
  tasks = [];
  renderTasks();
  updateMotivation();
  closeSummaryModal();
});

/* ---------------------------------------------------------
   11. INIT
--------------------------------------------------------- */
showTodayDate();
renderTasks();
updateMotivation();