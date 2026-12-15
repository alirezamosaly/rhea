import { todayKey, dayTotal, daysBetween, migrateHydration, mergeBottleDrink } from './hydration.js';
import { availableFlowerLooks, changeFlowerVitality, createFlower, createFlowerState } from './flower-model.js';
import { ACHIEVEMENTS, getAchievementContext } from './achievement-model.js';
import { eventKey } from './device-store.js';
import { createBottleSimulator } from './bottle-simulator.js';
import './rhea-flower.js';

let STORAGE_KEY = "rhea-hydration-v1";
let developerAllowed = false;
const ACHIEVEMENT_PREVIEW_COUNT = 4;

function freshState() {
  return {
    goal: 2000, drinks: [], processedDeviceEvents: [], reminderEnabled: false, reminderFrequency: 60,
    reminderStartedAt: null, reminders: [], earlyReminderDrink: false, goalBeforeReminderDays: [],
    refillEvents: [], calibrationCompleted: false, accessoryEquipped: false, respawned: false,
    freeWardrobeItems: [], flowerEnabled: true, flower: createFlowerState(), earned: [],
    communityPosts: [], communityLikes: [], lastReminderAt: null,
  };
}
function loadState() {
  try {
    const saved = migrateHydration(JSON.parse(localStorage.getItem(STORAGE_KEY)));
    if (!saved || typeof saved !== "object") return freshState();
    return {
      ...freshState(),
      ...saved,
      goal: validNumber(saved.goal, 2000, 250, 6000),
      flower: createFlowerState(saved.flower),
      drinks: Array.isArray(saved.drinks) ? saved.drinks.filter(item =>
        item && typeof item.date === "string" && Number.isFinite(item.amount) && item.amount > 0 && typeof item.time === "string"
      ) : [],
      reminders: Array.isArray(saved.reminders) ? saved.reminders.filter(time =>
        typeof time === "string" && Number.isFinite(Date.parse(time))
      ).slice(-1000) : [],
      reminderStartedAt: typeof saved.reminderStartedAt === "string" && Number.isFinite(Date.parse(saved.reminderStartedAt))
        ? saved.reminderStartedAt : null,
      earlyReminderDrink: saved.earlyReminderDrink === true,
      goalBeforeReminderDays: Array.isArray(saved.goalBeforeReminderDays) ? [...new Set(saved.goalBeforeReminderDays.filter(date =>
        typeof date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(date)
      ))] : [],
      refillEvents: Array.isArray(saved.refillEvents) ? [...new Set(saved.refillEvents.filter(key =>
        typeof key === "string" && key.length <= 40
      ))].slice(-10000) : [],
      calibrationCompleted: saved.calibrationCompleted === true,
      accessoryEquipped: saved.accessoryEquipped === true,
      respawned: saved.respawned === true,
      freeWardrobeItems: Array.isArray(saved.freeWardrobeItems) ? [...new Set(saved.freeWardrobeItems.filter(item =>
        ["sunflower", "cowboy", "crown"].includes(item)
      ))] : [],
      earned: Array.isArray(saved.earned) ? [...new Set(saved.earned.filter(id => ACHIEVEMENTS.some(item => item.id === id)))] : [],
      communityPosts: Array.isArray(saved.communityPosts) ? saved.communityPosts.filter(post =>
        post && typeof post.id === "string" && typeof post.message === "string" && post.message.trim().length > 0 &&
        typeof post.createdAt === "string" && Number.isFinite(Date.parse(post.createdAt))
      ).slice(0, 100).map(post => ({
        id: post.id.slice(0, 80),
        message: post.message.trim().slice(0, 280),
        createdAt: post.createdAt,
        hydration: post.hydration && Number.isFinite(post.hydration.amount) && Number.isFinite(post.hydration.goal)
          ? { amount: validNumber(post.hydration.amount, 0, 0, 100000), goal: validNumber(post.hydration.goal, 2000, 250, 6000) }
          : null,
      })) : [],
      communityLikes: Array.isArray(saved.communityLikes) ? saved.communityLikes.filter(id => typeof id === "string").slice(0, 200) : [],
    };
  } catch (error) {
    console.error("Rhea-Daten konnten nicht geladen werden.", error);
    return freshState();
  }
}
function validNumber(value, fallback, min, max) {
  const number = Number(value);
  return Number.isFinite(number) ? Math.min(max, Math.max(min, number)) : fallback;
}
let state = loadState();
let lastSavedState = JSON.stringify(state);
let reminderTimer = null;
let toastTimer = null;
let achievementsExpanded = false;
const $ = selector => document.querySelector(selector);
const $$ = selector => [...document.querySelectorAll(selector)];

function saveState() {
  try {
    const serialized = JSON.stringify(state);
    localStorage.setItem(STORAGE_KEY, serialized);
    lastSavedState = serialized;
    window.dispatchEvent(new CustomEvent('rhea-hydration-change'));
    return true;
  } catch (error) {
    console.error("Rhea-Daten konnten nicht gespeichert werden.", error);
    state = JSON.parse(lastSavedState);
    showToast("Änderungen konnten nicht gespeichert werden. Bitte prüfe den Browserspeicher.");
    return false;
  }
}
function formatAmount(amount) {
  return new Intl.NumberFormat("de-DE").format(amount);
}
function formatTime(dateString) {
  return new Date(dateString).toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" });
}
function dateOffset(days) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date;
}
function daysSince(key) {
  const date = new Date(`${key}T12:00:00`);
  const today = new Date(`${todayKey()}T12:00:00`);
  return Math.round((today - date) / 86400000);
}
function currentStreak(data = state) {
  let streak = 0;
  let offset = 0;
  if (dayTotal(data, todayKey()) < data.goal) offset = 1;
  while (dayTotal(data, todayKey(dateOffset(-offset))) >= data.goal) {
    streak++;
    offset++;
  }
  return streak;
}
function longestStreak(data = state) {
  const dates = [...new Set(data.drinks.map(item => item.date))].sort();
  let longest = 0;
  let run = 0;
  let previous = null;
  for (const date of dates) {
    if (dayTotal(data, date) < data.goal) {
      run = 0;
    } else {
      const gap = previous ? daysBetween(previous, date) : 1;
      run = gap === 1 ? run + 1 : 1;
      longest = Math.max(longest, run);
    }
    previous = date;
  }
  return longest;
}
function evaluateAchievements() {
  const earnedNow = [];
  let changed = false;
  for (const item of ACHIEVEMENTS) {
    if (state.earned.includes(item.id) && item.wardrobeReward && !state.freeWardrobeItems.includes(item.wardrobeReward)) {
      state.freeWardrobeItems.push(item.wardrobeReward);
      changed = true;
    }
  }
  while (true) {
    const context = getAchievementContext(state);
    const newlyEarned = ACHIEVEMENTS.filter(item => !state.earned.includes(item.id) && item.test(context));
    if (!newlyEarned.length) break;
    state.earned.push(...newlyEarned.map(item => item.id));
    changed = true;
    for (const item of newlyEarned) {
      if (item.wardrobeReward && !state.freeWardrobeItems.includes(item.wardrobeReward)) {
        state.freeWardrobeItems.push(item.wardrobeReward);
      }
    }
    earnedNow.push(...newlyEarned);
  }
  if (!changed) return;
  if (!saveState()) return;
  if (!earnedNow.length) return;
  const toast = $("#achievement-toast");
  toast.textContent = earnedNow.length === 1
    ? `✳  Erfolg freigeschaltet: ${earnedNow[0].title}`
    : `✳  ${earnedNow.length} Erfolge freigeschaltet`;
  toast.classList.add("show");
  window.setTimeout(() => toast.classList.remove("show"), 2800);
}
function render() {
  const key = todayKey();
  const total = dayTotal(state, key);
  const percent = Math.min(100, Math.round(total / state.goal * 100));
  const remaining = Math.max(0, state.goal - total);
  $("#total-litres").textContent = (total / 1000).toLocaleString("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  $("#ring-goal").textContent = `${formatAmount(total)} / ${formatAmount(state.goal)} ml`;
  $("#progress-percent").textContent = `${percent}%`;
  $("#remaining-amount").textContent = `${formatAmount(remaining)} ml`;
  $("#goal-label").textContent = `Ziel: ${formatAmount(state.goal)} ml`;
  $("#progress-bar").style.width = `${percent}%`;
  $("#bottle-water-level").style.setProperty("--bottle-fill", `${percent * 0.34}%`);
  $("#progress-ring").style.background = `conic-gradient(var(--green) ${percent}%, var(--green-pale) ${percent}% 100%)`;
  $("#progress-ring").setAttribute("aria-label", `${percent} Prozent deines täglichen Trinkziels`);
  $("#weekday-label").textContent = new Date().toLocaleDateString("de-DE", { weekday: "long" });
  $("#today-date").textContent = new Date().toLocaleDateString("de-DE", { weekday: "short", day: "numeric", month: "short" });
  $("#activity-date").textContent = new Date().toLocaleDateString("de-DE", { day: "numeric", month: "short" });
  $("#goal-input").value = state.goal;
  renderTimeline();
  renderPlant();
  renderStreak();
  renderInsights();
  renderCommunity();
  $("#flower-toggle").checked = state.flowerEnabled;
  $("#reminder-toggle").checked = state.reminderEnabled;
  $("#reminder-frequency").value = String(state.reminderFrequency);
}
function renderTimeline() {
  const items = state.drinks.filter(item => item.date === todayKey()).sort((a, b) => b.time.localeCompare(a.time));
  const timeline = $("#timeline");
  if (!items.length) {
    timeline.innerHTML = '<div class="empty-timeline"><span>◷</span><p>Noch keine Einträge. Wähle oben eine Menge aus.</p></div>';
    $("#last-drink-text").textContent = "Noch keine Getränke eingetragen";
    $("#undo-drink").hidden = true;
    return;
  }
  timeline.innerHTML = `<div class="timeline-list">${items.map(item => `<div class="timeline-item"><span class="timeline-glass">⌁</span><span class="timeline-copy"><strong>${escapeHtml(item.source === "demo" ? "Demo-Schluck (Testdaten)" : item.source === "sensor-confirmed" ? "Bestätigte Wasserentnahme" : "Wasser")}</strong><span>${formatTime(item.time)}</span></span><span class="timeline-amount">+${formatAmount(item.amount)} ml</span></div>`).join("")}</div>`;
  const latest = items.find(item => item.source !== 'demo');
  $("#last-drink-text").textContent = latest ? `Zuletzt getrunken um ${formatTime(latest.time)} Uhr` : 'Nur Testeinträge vorhanden';
  $("#undo-drink").hidden = false;
}
function renderPlant() {
  document.querySelector('.flower-card').classList.toggle('has-flower', Boolean(state.flower?.active));
  const flower = $("#hydration-flower");
  const stage = $("#plant-stage");
  stage.hidden = !state.flowerEnabled;
  $$(".plant-message, .plant-footer, #flower-test-controls").forEach(element => element.hidden = !state.flowerEnabled);
  if (!state.flowerEnabled) return;
  const game = state.flower;
  const shown = game.active ?? game.history.at(-1);
  const vitality = shown?.vitality ?? 62;
  const alive = Boolean(game.active);
  flower.setState({
    vitality,
    skin: shown?.skin ?? 'daisy',
    hat: shown?.hat ?? 'none',
    dead: Boolean(shown?.dead),
    zombie: Boolean(shown?.zombie),
    cat: Boolean(shown?.cat),
  });
  $("#flower-name").textContent = shown?.name ?? "Deine erste Blume";
  $("#flower-strength").textContent = shown ? `${vitality} / 100 Kraft` : "";
  $("#flower-vitality").value = vitality;
  $("#plant-status-pill").textContent = !alive
    ? shown ? "Verstorben" : "Bereit zum Einpflanzen"
    : vitality < 40 ? "Lässt den Kopf hängen" : vitality < 72 ? "Wach und munter" : "Blüht auf";
  $("#plant-status").textContent = !alive
    ? shown ? `${shown.name} lebt in deiner Chronik weiter.` : "Gib deiner ersten Blume einen Namen."
    : vitality < 40 ? `${shown.name} braucht einen Schluck.` : vitality < 72 ? `${shown.name} wächst und gedeiht.` : `${shown.name} blüht auf!`;
  $("#plant-message").textContent = alive
    ? "Ein Schluck gibt ihr neue Kraft. Unter 40 hängt sie den Kopf; bei 0 endet ihr Lauf."
    : shown ? "Lege eine neue Blume an, wenn du weiterspielen möchtest." : "Benenne deine erste Blume und probiere die Trinkblume aus.";
  $("#flower-customize").textContent = alive ? "Blume gestalten" : "Blume anlegen";
  $("#flower-sip-test").disabled = !alive;
  $("#flower-time-test").disabled = !alive;
  $("#flower-vitality-label").textContent = `${vitality} / 100`;
  const available = availableFlowerLooks(game);
  const unlockText = [
    available.zombie && "Zombie-Filter freigeschaltet",
    available.cat && "Katzengesicht freigeschaltet",
  ].filter(Boolean).join(" · ");
  $("#flower-unlock-note").textContent = unlockText;
  $("#flower-unlock-status").textContent = unlockText;
  $("#zombie-look-row").hidden = !available.zombie;
  $("#cat-look-row").hidden = !available.cat;
  $("#flower-history").hidden = game.history.length === 0;
  $("#flower-history-list").replaceChildren(...game.history.map(item => {
    const row = document.createElement("li");
    row.textContent = `${item.name} · ${new Date(item.diedAt).toLocaleDateString("de-DE")}`;
    return row;
  }));
  $("#flower-zombie-toggle").checked = Boolean(game.active?.zombie);
  $("#flower-cat-toggle").checked = Boolean(game.active?.cat);
}
function renderStreak() {
  const streak = currentStreak();
  $("#streak-count").textContent = streak;
  $("#streak-description").textContent = streak ? "Du hast dein Tagesziel an mehreren Tagen erreicht." : "Jeder Tag mit erreichtem Ziel verlängert deine Serie.";
  const today = new Date().getDay();
  const mondayFirstToday = (today + 6) % 7;
  const names = ["M", "D", "M", "D", "F", "S", "S"];
  $("#week-dots").innerHTML = names.map((name, index) => {
    const offset = index - mondayFirstToday;
    const date = todayKey(dateOffset(offset));
    const done = dayTotal(state, date) >= state.goal;
    return `<div class="week-dot${done ? " done" : ""}${offset === 0 ? " today" : ""}"><span>${done ? "✓" : ""}</span>${name}</div>`;
  }).join("");
}
function renderInsights() {
  const dates = Array.from({ length: 7 }, (_, index) => todayKey(dateOffset(index - 6)));
  const totals = dates.map(date => dayTotal(state, date));
  const total = totals.reduce((sum, amount) => sum + amount, 0);
  $("#week-average").innerHTML = `${formatAmount(Math.round(total / 7))} <small>ml/Tag</small>`;
  $("#week-goal-days").innerHTML = `${totals.filter(amount => amount >= state.goal).length} <small>Tage</small>`;
  $("#longest-streak").innerHTML = `${longestStreak()} <small>Tage</small>`;
  $("#chart-goal-label").textContent = `Tagesziel · ${formatAmount(state.goal)} ml`;
  const chartMax = Math.max(state.goal * 1.25, ...totals, 1);
  $("#chart-max-label").textContent = `${formatAmount(Math.ceil(chartMax / 500) * 500)} ml`;
  $("#week-chart").innerHTML = dates.map((date, index) => {
    const amount = totals[index];
    const height = amount ? Math.max(2, Math.min(100, amount / chartMax * 100)) : 0;
    const label = new Date(`${date}T12:00:00`).toLocaleDateString("de-DE", { weekday: "short" }).slice(0, 2);
    return `<div class="chart-day${index === 6 ? " today" : ""}"><span class="chart-day-value">${amount ? formatAmount(amount) : ""}</span><div class="chart-bar-track"><div class="chart-bar" style="height:${height}%"></div></div><span class="chart-day-label">${label}</span></div>`;
  }).join("");
  const context = getAchievementContext(state);
  const visibleAchievements = achievementsExpanded ? ACHIEVEMENTS : [];
  $("#achievements-list").innerHTML = visibleAchievements.map(item => {
    const earned = state.earned.includes(item.id);
    const icon = item.secret && !earned ? 'geheim.png' : item.icon;
    return `<article class="achievement-item${earned ? "" : " locked"}"><img class="achievement-medal" src="assets/images/achievements/${escapeHtml(icon)}" alt="" aria-hidden="true" loading="lazy"><span class="achievement-copy"><strong>${escapeHtml(item.title)}</strong><span>${escapeHtml(item.detail)}</span><span class="achievement-progress">${earned ? "Freigeschaltet" : escapeHtml(item.progress(context))}</span></span>${earned ? '<span class="achievement-check" aria-label="Freigeschaltet">✓</span>' : ""}</article>`;
  }).join("");
  $("#achievement-count").textContent = `${state.earned.length} / ${ACHIEVEMENTS.length} erreicht`;
  const moreButton = $("#achievements-more");
  moreButton.hidden = false;
  moreButton.textContent = achievementsExpanded ? "Weniger anzeigen" : "Mehr anzeigen";
  moreButton.setAttribute("aria-expanded", String(achievementsExpanded));
}
function relativePostTime(date) {
  const minutes = Math.round((date.getTime() - Date.now()) / 60000);
  if (Math.abs(minutes) < 1) return "Gerade eben";
  const relative = new Intl.RelativeTimeFormat("de-DE", { numeric: "auto" });
  if (Math.abs(minutes) < 60) return relative.format(minutes, "minute");
  const hours = Math.round(minutes / 60);
  if (Math.abs(hours) < 24) return relative.format(hours, "hour");
  const days = Math.round(hours / 24);
  if (Math.abs(days) < 7) return relative.format(days, "day");
  return date.toLocaleDateString("de-DE", { day: "numeric", month: "short" });
}
function renderCommunity() {
  const posts = [
    ...state.communityPosts.map(post => ({ ...post, name: "Deine Notiz", initial: "R", tone: "peach", likes: 0, example: false })),

  ].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  if (!posts.length) { $("#community-feed").innerHTML = '<div class="card empty-timeline"><p>Noch keine Notizen gespeichert.</p></div>'; return; }
  $("#community-feed").innerHTML = posts.map(post => {
    const liked = state.communityLikes.includes(post.id);
    const hydration = post.hydration
      ? `<div class="post-hydration"><span>💧</span> Heute ${formatAmount(post.hydration.amount)} ml getrunken · ${Math.min(100, Math.round(post.hydration.amount / post.hydration.goal * 100))}% des Tagesziels</div>`
      : "";
    return `<article class="card community-post"><div class="post-header"><span class="post-avatar">${escapeHtml(post.initial)}</span><div class="post-author"><strong>${escapeHtml(post.name)}</strong><span>${relativePostTime(new Date(post.createdAt))}</span></div></div><p class="post-copy">${escapeHtml(post.message)}</p>${hydration}<div class="post-actions"><button class="post-like" type="button" data-post-id="${escapeHtml(post.id)}" aria-pressed="${liked}">${liked ? "Markierung entfernen" : "Notiz markieren"}</button><span class="post-local-label">Lokal gespeichert</span></div></article>`;
  }).join("");
}
function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
}
function logDrink(amount, source = "manual") {
  if (!Number.isFinite(amount) || amount <= 0 || amount > 3000) {
    showToast("Bitte wähle eine Menge zwischen 1 und 3.000 ml.");
    return;
  }
  const time = new Date().toISOString();
  state.drinks.push({ amount: Math.round(amount), date: todayKey(new Date(time)), time, source });
  if (source !== "demo") {
    recordDrinkAchievementFacts(time);
    addFlowerVitality();
  }
  const saved = saveState();
  if (!saved) return;
  evaluateAchievements();
  render();
  if (source !== "demo" && state.flower.active) {
    flowerCelebrate();
    if (state.flower.active.zombie) showFlowerReaction("Brains?");
  }
  showToast(source === 'demo' ? 'Demo-Testeintrag erstellt; dein Tagesziel bleibt unverändert.' : `+${formatAmount(Math.round(amount))} ml gespeichert.`);
}
function showToast(message) {
  const toast = $("#toast");
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.remove("show"), 2600);
}
function openDialog(id) {
  const dialog = $(id);
  if (!dialog.open) dialog.showModal();
}
function openFlowerForm() {
  const active = state.flower.active;
  const available = availableFlowerLooks(state.flower);
  $("#flower-form-title").textContent = active ? "Blume gestalten" : "Neue Blume anlegen";
  $("#flower-name-input").value = active?.name ?? "";
  $("#flower-skin-select").value = active?.skin ?? "daisy";
  $("#flower-hat-select").value = active?.hat ?? "none";
  $("#flower-unlock-status").textContent = [
    available.zombie && "Zombie-Filter freigeschaltet",
    available.cat && "Katzengesicht freigeschaltet",
  ].filter(Boolean).join(" · ");
  $("#flower-zombie-toggle").checked = Boolean(active?.zombie);
  $("#flower-cat-toggle").checked = Boolean(active?.cat);
  openDialog("#flower-modal");
}
function flowerCelebrate() {
  $("#hydration-flower").celebrate();
}
function showFlowerReaction(message) {
  showToast(message);
}
function addFlowerVitality(confirmedSip = true) {
  const previousVitality = state.flower.active?.vitality;
  state.flower = changeFlowerVitality(state.flower, 24).flowerState;
  if (confirmedSip && previousVitality < 40 && state.flower.active?.vitality >= 40) state.respawned = true;
}
function recordDrinkAchievementFacts(time) {
  const timestamp = Date.parse(time);
  if (!Number.isFinite(timestamp)) return;
  const date = todayKey(new Date(timestamp));
  if (state.reminderEnabled && state.reminderStartedAt) {
    const startedAt = Date.parse(state.reminderStartedAt);
    if (Number.isFinite(startedAt) && timestamp >= startedAt && timestamp - startedAt <= 2 * 60 * 60 * 1000) {
      state.earlyReminderDrink = true;
    }
  }
  if (!state.reminderEnabled || dayTotal(state, date) < state.goal || state.goalBeforeReminderDays.includes(date)) return;
  const firstReminder = state.reminders
    .filter(reminder => todayKey(new Date(reminder)) === date)
    .map(Date.parse)
    .filter(Number.isFinite)
    .sort((a, b) => a - b)[0];
  if (firstReminder === undefined || timestamp < firstReminder) state.goalBeforeReminderDays.push(date);
}
function configureReminders() {
  if (reminderTimer) window.clearInterval(reminderTimer);
  reminderTimer = null;
  if (!state.reminderEnabled) return;
  if (!state.reminderStartedAt) {
    state.reminderStartedAt = new Date().toISOString();
    if (!saveState()) return;
  }
  reminderTimer = window.setInterval(() => {
    if (dayTotal(state, todayKey()) >= state.goal) return;
    const reminder = new Date().toISOString();
    state.reminders = [...state.reminders, reminder].slice(-1000);
    state.lastReminderAt = reminder;
    if (!saveState()) return;
    if (document.visibilityState === "visible") showToast("Kleine Erinnerung: Gönn dir einen Schluck Wasser 💧");
    else if ("Notification" in window && Notification.permission === "granted") {
      new Notification("Zeit für einen Schluck?", { body: "Deine Rhea-Erinnerung ist da. Jeder Schluck zählt." });
    } else {
      showToast("Kleine Erinnerung: Gönn dir einen Schluck Wasser.");
    }
  }, state.reminderFrequency * 60 * 1000);
}

$$(".nav-item[data-view]").forEach(button => button.addEventListener("click", () => {
  const view = button.dataset.view;
  if (view === 'debug' && !developerAllowed) return;
  $$(".nav-item[data-view]").forEach(item => item.classList.toggle("active", item === button));
  $$(".nav-item[data-view]").forEach(item => {
    if (item === button) item.setAttribute('aria-current', 'page');
    else item.removeAttribute('aria-current');
  });
  ["today", "insights", "device", "debug", "community"].forEach(name => {
    const section = $(`#${name}-view`);
    section.hidden = view !== name;
    section.classList.toggle("active", view === name);
  });
  $("#page-breadcrumb").textContent = { today: "Heute", insights: "Verlauf", device: "Flasche", debug: "Developer-Debug", community: "Notizen" }[view];
}));
$("#achievements-more").addEventListener("click", () => {
  achievementsExpanded = !achievementsExpanded;
  renderInsights();
});
$("#community-message").addEventListener("input", event => {
  $("#community-char-count").textContent = `${event.target.value.length}/280`;
});
$("#community-form").addEventListener("submit", event => {
  event.preventDefault();
  const message = $("#community-message").value.trim();
  if (!message) {
    showToast("Schreib zuerst eine Notiz.");
    $("#community-message").focus();
    return;
  }
  if (state.communityPosts.length >= 100) {
    showToast("Der lokale Notizspeicher ist voll.");
    return;
  }
  const post = {
    id: `post-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    message: message.slice(0, 280),
    createdAt: new Date().toISOString(),
    hydration: $("#share-progress").checked ? { amount: dayTotal(state, todayKey()), goal: state.goal } : null,
  };
  state.communityPosts.unshift(post);
  saveState();
  renderCommunity();
  $("#community-message").value = "";
  $("#community-char-count").textContent = "0/280";
  $("#share-progress").checked = false;
  showToast("Notiz auf diesem Gerät gespeichert.");
});
$("#community-feed").addEventListener("click", event => {
  const button = event.target.closest("[data-post-id]");
  if (!button) return;
  const postId = button.dataset.postId;
  state.communityLikes = state.communityLikes.includes(postId)
    ? state.communityLikes.filter(id => id !== postId)
    : [...state.communityLikes, postId].slice(-200);
  saveState();
  renderCommunity();
});
$$(".quick-add-button[data-amount]").forEach(button => button.addEventListener("click", () => logDrink(Number(button.dataset.amount))));
$("#custom-drink").addEventListener("click", () => {
  $("#custom-input").value = "";
  openDialog("#custom-modal");
  window.setTimeout(() => $("#custom-input").focus(), 0);
});
$("#custom-form").addEventListener("submit", event => {
  if (event.submitter?.id !== "save-custom") return;
  event.preventDefault();
  const amount = Number($("#custom-input").value);
  if (!$("#custom-input").reportValidity()) return;
  $("#custom-modal").close();
  logDrink(amount);
});
$("#edit-goal").addEventListener("click", () => openDialog("#goal-modal"));
$("#goal-form").addEventListener("submit", event => {
  if (event.submitter?.id !== "save-goal") return;
  event.preventDefault();
  if (!$("#goal-input").reportValidity()) return;
  state.goal = validNumber($("#goal-input").value, 2000, 250, 6000);
  if (!saveState()) return;
  evaluateAchievements();
  render();
  $("#goal-modal").close();
  showToast("Dein Tagesziel wurde aktualisiert.");
});
$("#open-settings").addEventListener("click", () => openDialog("#settings-modal"));
$("#open-settings-top").addEventListener("click", () => openDialog("#settings-modal"));
$("#settings-modal").addEventListener("close", () => configureReminders());
$("#save-settings").addEventListener("click", () => {
  const wasReminderEnabled = state.reminderEnabled;
  state.reminderEnabled = $("#reminder-toggle").checked;
  state.reminderFrequency = Number($("#reminder-frequency").value);
  if (state.reminderEnabled && !wasReminderEnabled) state.reminderStartedAt = new Date().toISOString();
  state.flowerEnabled = $("#flower-toggle").checked;
  if (!saveState()) return;
  evaluateAchievements();
  render();
  configureReminders();
});
$("#reset-data").addEventListener("click", () => {
  if (!window.confirm("Möchtest du deinen Trinkverlauf, dein Tagesziel und deine Erfolge auf diesem Gerät wirklich zurücksetzen? Dieser Vorgang kann nicht rückgängig gemacht werden.")) return;
  state = freshState();
  saveState();
  render();
  configureReminders();
  $("#settings-modal").close();
  showToast("Deine Daten wurden zurückgesetzt.");
});
$("#undo-drink").addEventListener("click", () => {
  const items = state.drinks.filter(item => item.date === todayKey()).sort((a, b) => b.time.localeCompare(a.time));
  if (!items.length) return;
  const latest = items[0];
  state.drinks.splice(state.drinks.indexOf(latest), 1);
  state.earned = state.earned.filter(id => id !== "first-sip" || state.drinks.length > 0);
  saveState();
  render();
  showToast("Dein letzter Eintrag wurde entfernt.");
});
$("#bottle-sip").addEventListener("click", () => logDrink(250, "demo"));
$("#plant-info").addEventListener("click", () => openDialog("#info-modal"));
const flowerOptions = customElements.get("rhea-flower").options;
for (const [selector, items] of [
  ["#flower-skin-select", flowerOptions.skins],
  ["#flower-hat-select", flowerOptions.hats],
]) {
  for (const item of items) {
    const option = document.createElement("option");
    option.value = item.id;
    option.textContent = item.label;
    $(selector).append(option);
  }
}
$("#flower-customize").addEventListener("click", () => {
  openFlowerForm();
});
$("#flower-form").addEventListener("submit", event => {
  event.preventDefault();
  const name = $("#flower-name-input").value.trim();
  if (!name) {
    $("#flower-name-input").setCustomValidity("Gib deiner Blume einen Namen.");
    $("#flower-name-input").reportValidity();
    return;
  }
  $("#flower-name-input").setCustomValidity("");
  const available = availableFlowerLooks(state.flower);
  const customization = {
    name,
    skin: $("#flower-skin-select").value,
    hat: $("#flower-hat-select").value,
    zombie: available.zombie && $("#flower-zombie-toggle").checked,
    cat: available.cat && $("#flower-cat-toggle").checked,
  };
  const catWasAvailable = available.cat;
  if (state.flower.active) {
    state.flower.active = { ...state.flower.active, ...customization };
  } else {
    state.flower.active = { ...createFlower(name), ...customization };
  }
  if (customization.hat !== "none") state.accessoryEquipped = true;
  const duckReaction = !state.flower.duckFound && state.flower.active.cat && state.flower.active.hat === "duck";
  if (duckReaction) state.flower.duckFound = true;
  if (!saveState()) return;
  evaluateAchievements();
  render();
  $("#flower-modal").close();
  if (!catWasAvailable && availableFlowerLooks(state.flower).cat) showToast("Wie eine Katze · Katzengesicht freigeschaltet.");
  if (duckReaction) showToast("Miau. Quak. Miau?");
});
$("#flower-name-input").addEventListener("input", () => $("#flower-name-input").setCustomValidity(""));
$("#flower-sip-test").addEventListener("click", () => {
  if (!state.flower.active) return;
  addFlowerVitality(false);
  if (!saveState()) return;
  evaluateAchievements();
  render();
  flowerCelebrate();
  if (state.flower.active?.zombie) showFlowerReaction("Brains?");
});
$("#flower-time-test").addEventListener("click", () => {
  if (!state.flower.active) return;
  const result = changeFlowerVitality(state.flower, -23);
  state.flower = result.flowerState;
  if (!saveState()) return;
  evaluateAchievements();
  render();
  if (result.died) {
    showToast(state.flower.history.length === 1 ? "Du Monster! · Zombie-Filter freigeschaltet." : "Die Blume ist in deiner Chronik.");
    openFlowerForm();
  }
});
$$(".modal").forEach(dialog => dialog.addEventListener("click", event => {
  if (event.target === dialog) dialog.close();
}));
$$(".modal-close").forEach(button => button.addEventListener('click', () => button.closest('dialog').close()));
window.addEventListener("storage", event => {
  if (event.key !== STORAGE_KEY) return;
  state = loadState();
  lastSavedState = JSON.stringify(state);
  render();
});
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") {
    render();
    evaluateAchievements();
  }
});

evaluateAchievements();
render();
configureReminders();

window.RheaHydration = Object.freeze({
  snapshot: () => ({ goal: state.goal, totalMl: dayTotal(state, todayKey()) }),
  syncRefills(events) {
    const refills = [...new Set(events.filter(event =>
      event?.kind === 'refill' && typeof event.deviceId === 'string' && typeof event.id === 'string'
    ).map(event => eventKey(event.deviceId, event.id)))];
    if (refills.length === state.refillEvents.length && refills.every((key, index) => key === state.refillEvents[index])) return;
    state.refillEvents = refills;
    if (!saveState()) return;
    evaluateAchievements();
    renderInsights();
  },
  recordCalibration() {
    if (state.calibrationCompleted) return;
    state.calibrationCompleted = true;
    if (!saveState()) return;
    evaluateAchievements();
    renderInsights();
  },
  confirmEvent(event, time, amount) {
    // One storage transaction contains both the drink and its deduplication key.
    // Undoing a drink deliberately retains that key, so retries cannot rebook it.
    const before = state;
    const updated = mergeBottleDrink(state, event, time, amount);
    if (updated === before) return;
    state = updated;
    recordDrinkAchievementFacts(time);
    addFlowerVitality();
    if (!saveState()) { state = before; throw new Error('Trinkmenge konnte nicht gespeichert werden.'); }
    evaluateAchievements(); render();
    if (state.flower.active) {
      flowerCelebrate();
      if (state.flower.active.zombie) showFlowerReaction("Brains?");
    }
    showToast(`${amount} ml als getrunken bestätigt.`);
  },
});

let renderedDay = todayKey();
window.setInterval(() => {
  if (renderedDay !== todayKey()) { renderedDay = todayKey(); render(); }
}, 30000);

let simulatorStarted = false;
window.addEventListener('rhea-bottle-setting', ({detail:{id,field,value}}) => {
  if (!/^[0-9A-F]{12}$/.test(id)) return;
  state.devices ||= {};
  const device = state.devices[id] ||= {};
  if (JSON.stringify(device[field]) === JSON.stringify(value)) return;
  device[field] = value; saveState();
});
window.addEventListener('rhea-account', ({detail}) => {
  STORAGE_KEY = detail.uid ? 'rhea-hydration-v1:' + detail.uid : 'rhea-hydration-v1';
  state = loadState();
  lastSavedState = JSON.stringify(state);
  render();
  configureReminders();
  developerAllowed = detail.admin === true;
  const nav = document.querySelector('[data-view="debug"]');
  nav.hidden = !developerAllowed;
  if (!developerAllowed && !$('#debug-view').hidden) document.querySelector('[data-view="today"]').click();
  if (developerAllowed && !simulatorStarted) {
    createBottleSimulator(document.getElementById('bottle-simulator'));
    simulatorStarted = true;
  }
});
