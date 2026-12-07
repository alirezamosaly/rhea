import { daysBetween, todayKey } from './hydration.js';

const countProgress = (value, target, unit = '') => `${Math.min(value, target)} / ${target}${unit}`;
const binaryProgress = value => value ? '1 / 1' : '0 / 1';

export const ACHIEVEMENTS = [
  { id: 'first-sip', title: 'First Blood. Also, Wasser.', detail: 'Trinke den ersten bestätigten Schluck.', icon: '01-first-blood.png', test: state => state.activeDrinks > 0, progress: state => binaryProgress(state.activeDrinks > 0) },
  { id: 'first-refill', title: 'Reload!', detail: 'Fülle RHEA zum ersten Mal nach.', icon: '02-reload.png', test: state => state.refills > 0, progress: state => binaryProgress(state.refills > 0) },
  { id: 'first-calibration', title: 'Calibrated Aim', detail: 'Schließe deine erste Sensorkalibrierung ab.', icon: '03-calibrated-aim.png', test: state => state.calibrated, progress: state => binaryProgress(state.calibrated) },
  { id: 'goal-getter', title: 'GG EZ, nice Tutorial', detail: 'Erreiche zum ersten Mal dein Tagesziel.', icon: '04-gg-ez-nice-tutorial.png', wardrobeReward: 'sunflower', test: state => state.goalDays > 0, progress: state => countProgress(state.goalDays, 1, ' Tag') },
  { id: 'nice-drip', title: 'Nice drip, bro', detail: 'Lege deiner Blume das erste Accessoire an.', icon: '05-nice-drip-bro.png', test: state => state.accessoryEquipped, progress: state => binaryProgress(state.accessoryEquipped) },
  { id: 'respawn', title: 'Respawn', detail: 'Bring eine noch lebende Blume mit einem bestätigten Schluck von unter 40 auf mindestens 40 Kraft.', icon: '06-respawn.png', secret: true, test: state => state.respawned, progress: state => binaryProgress(state.respawned) },
  { id: 'early-game', title: 'Strong Early Game', detail: 'Trinke in den ersten zwei Stunden deiner eingestellten Erinnerungszeit.', icon: '07-strong-early-game.png', test: state => state.earlyReminderDrink, progress: state => binaryProgress(state.earlyReminderDrink) },
  { id: 'following-orders', title: 'Following Orders', detail: 'Trinke innerhalb von fünf Minuten nach einer Erinnerung.', icon: '08-following-orders.png', test: state => state.reminderFollowupDays > 0, progress: state => binaryProgress(state.reminderFollowupDays > 0) },
  { id: 'first-death', title: 'Du Monster!', detail: 'Deine erste Blume stirbt. Schaltet den Zombie-Filter frei.', icon: '09-du-monster.png', secret: true, test: state => state.flowerDeaths > 0, progress: state => binaryProgress(state.flowerDeaths > 0) },
  { id: 'daily-main', title: 'Daily Main', detail: 'Sammle zehn aktive Tage insgesamt.', icon: '10-daily-main.png', test: state => state.activeDays >= 10, progress: state => countProgress(state.activeDays, 10, ' Tage') },
  { id: 'penta', title: 'Penta!', detail: 'Trinke an fünf verschiedenen Tagen jeweils innerhalb von fünf Minuten nach einer Erinnerung.', icon: '11-penta.png', test: state => state.reminderFollowupDays >= 5, progress: state => countProgress(state.reminderFollowupDays, 5, ' Tage') },
  { id: 'overengineered', title: 'Overengineered', detail: 'Erreiche dein Tagesziel an einem Tag mit aktivierten Erinnerungen, bevor die erste Erinnerung ausgelöst wird.', icon: '12-overengineered.png', test: state => state.goalBeforeReminderDays > 0, progress: state => countProgress(state.goalBeforeReminderDays, 1, ' Tag') },
  { id: 'three-day-flow', title: 'Ooh baby, a triple!', detail: 'Sei drei Kalendertage in Folge aktiv.', icon: '13-ooh-baby-a-triple.png', test: state => state.activeStreak >= 3, progress: state => countProgress(state.activeStreak, 3, ' Tage') },
  { id: 'week-of-care', title: 'Consistency Buff', detail: 'Sei sieben Kalendertage in Folge aktiv.', icon: '14-consistency-buff.png', wardrobeReward: 'cowboy', test: state => state.activeStreak >= 7, progress: state => countProgress(state.activeStreak, 7, ' Tage') },
  { id: 'fortnite', title: 'Fortnite', detail: 'Sei 14 Kalendertage in Folge aktiv.', icon: '15-fortnite.png', test: state => state.activeStreak >= 14, progress: state => countProgress(state.activeStreak, 14, ' Tage') },
  { id: 'ten-litres', title: 'Let that sink in', detail: 'Sammle über mehrere Tage zehn Liter gewertete Trinkmenge.', icon: '16-let-that-sink-in.png', test: state => state.weightedMl >= 10000, progress: state => `${(Math.min(state.weightedMl, 10000) / 1000).toLocaleString('de-DE', { maximumFractionDigits: 1 })} / 10 l` },
  { id: 'free-wardrobe', title: 'Rocking your f***-me pumps', detail: 'Erspiele drei kostenlose Garderobenstücke.', icon: '17-rocking-your-pumps.png', test: state => state.freeWardrobeItems >= 3, progress: state => countProgress(state.freeWardrobeItems, 3, ' Stück') },
  { id: 'season-pass', title: 'Season Pass ohne Pass', detail: 'Sei 30 Kalendertage in Folge aktiv.', icon: '18-season-pass-ohne-pass.png', test: state => state.activeStreak >= 30, progress: state => countProgress(state.activeStreak, 30, ' Tage') },
  { id: 'ranked-ready', title: 'Ranked Ready', detail: 'Sammle insgesamt 30 Zieltage.', icon: '19-ranked-ready.png', wardrobeReward: 'crown', test: state => state.goalDays >= 30, progress: state => countProgress(state.goalDays, 30, ' Tage') },
  { id: 'speed-reload', title: 'Speed Reload', detail: 'Erfasse insgesamt 50 bestätigte Nachfüllvorgänge.', icon: '20-speed-reload.png', test: state => state.refills >= 50, progress: state => countProgress(state.refills, 50) },
  { id: 'century-main', title: 'Certified Grass Toucher', detail: 'Sammle insgesamt 100 aktive Tage.', icon: '21-certified-grass-toucher.png', test: state => state.activeDays >= 100, progress: state => countProgress(state.activeDays, 100, ' Tage') },
  { id: 'three-month-main', title: 'Three-Month Main', detail: 'Sei 90 Kalendertage in Folge aktiv.', icon: '22-three-month-main.png', test: state => state.activeStreak >= 90, progress: state => countProgress(state.activeStreak, 90, ' Tage') },
  { id: 'cat', title: 'Wie eine Katze', detail: 'Lege nach acht verschiedenen verstorbenen Blumen die nächste Blume an. Schaltet das Katzengesicht frei.', icon: '23-wie-eine-katze.png', secret: true, test: state => state.flowerDeaths >= 8 && state.hasActiveFlower, progress: state => state.flowerDeaths >= 8 && !state.hasActiveFlower ? '8 / 8 · nächste Blume anlegen' : countProgress(state.flowerDeaths, 8, ' Blumen') },
  { id: 'like-clockwork', title: 'Like Clockwork', detail: 'Sei 365 Kalendertage in Folge aktiv. Schaltet den Blattring frei.', icon: '24-like-clockwork.png', test: state => state.activeStreak >= 365, progress: state => countProgress(state.activeStreak, 365, ' Tage') },
  { id: 'nerfed', title: 'You need to be nerfed', detail: 'Sei 730 Kalendertage in Folge aktiv. Schaltet den goldenen Topf frei.', icon: '25-you-need-to-be-nerfed.png', test: state => state.activeStreak >= 730, progress: state => countProgress(state.activeStreak, 730, ' Tage') },
];

export function getAchievementContext(data) {
  const dailyTotals = new Map();
  const drinks = data.drinks.filter(drink => drink.source !== 'demo');
  for (const drink of drinks) dailyTotals.set(drink.date, (dailyTotals.get(drink.date) || 0) + drink.amount);
  const dates = [...dailyTotals.keys()].sort();
  let activeStreak = 0;
  let currentRun = 0;
  let previousDate = null;
  for (const date of dates) {
    currentRun = previousDate && daysBetween(previousDate, date) === 1 ? currentRun + 1 : 1;
    activeStreak = Math.max(activeStreak, currentRun);
    previousDate = date;
  }

  const remindersByDate = new Map();
  for (const reminder of data.reminders || []) {
    const time = Date.parse(reminder);
    if (!Number.isFinite(time)) continue;
    const date = todayKey(new Date(time));
    const values = remindersByDate.get(date) || [];
    values.push(time);
    remindersByDate.set(date, values);
  }
  const reminderFollowupDates = new Set();
  for (const drink of drinks) {
    const time = Date.parse(drink.time);
    if (!Number.isFinite(time)) continue;
    if (remindersByDate.get(drink.date)?.some(reminder => time >= reminder && time - reminder <= 5 * 60 * 1000)) {
      reminderFollowupDates.add(drink.date);
    }
  }

  return {
    activeDrinks: drinks.length,
    activeDays: dates.length,
    activeStreak,
    goalDays: [...dailyTotals.values()].filter(total => total >= data.goal).length,
    weightedMl: [...dailyTotals.values()].reduce((sum, total) => sum + Math.min(total, data.goal), 0),
    refills: data.refillEvents.length,
    calibrated: data.calibrationCompleted,
    accessoryEquipped: data.accessoryEquipped,
    respawned: data.respawned,
    earlyReminderDrink: data.earlyReminderDrink,
    reminderFollowupDays: reminderFollowupDates.size,
    goalBeforeReminderDays: data.goalBeforeReminderDays.length,
    freeWardrobeItems: data.freeWardrobeItems.length,
    flowerDeaths: data.flower.history.length,
    hasActiveFlower: Boolean(data.flower.active),
  };
}
