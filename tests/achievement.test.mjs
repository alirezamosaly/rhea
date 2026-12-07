import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { ACHIEVEMENTS, getAchievementContext } from '../assets/js/achievement-model.js';

function drink(date, amount, time, source = 'manual') {
  return { date, amount, time, source };
}

function localTime(date, time) {
  return new Date(`${date}T${time}`).toISOString();
}

function baseState(overrides = {}) {
  return {
    goal: 2000,
    drinks: [],
    reminders: [],
    goalBeforeReminderDays: [],
    refillEvents: [],
    calibrationCompleted: false,
    accessoryEquipped: false,
    respawned: false,
    earlyReminderDrink: false,
    freeWardrobeItems: [],
    flower: { active: null, history: [] },
    ...overrides,
  };
}

test('all 25 achievements are defined and reward milestones retain their names', () => {
  assert.equal(ACHIEVEMENTS.length, 25);
  assert.deepEqual(
    ACHIEVEMENTS.filter(item => item.wardrobeReward).map(item => item.wardrobeReward),
    ['sunflower', 'cowboy', 'crown'],
  );
  assert.equal(ACHIEVEMENTS.find(item => item.id === 'first-sip').id, 'first-sip');
  assert.equal(ACHIEVEMENTS.find(item => item.id === 'goal-getter').id, 'goal-getter');
  assert.equal(ACHIEVEMENTS.find(item => item.id === 'three-day-flow').id, 'three-day-flow');
  assert.equal(ACHIEVEMENTS.find(item => item.id === 'week-of-care').id, 'week-of-care');
});

test('achievement icons and secret badges match the supplied manifest', async () => {
  const manifest = JSON.parse(await readFile('assets/images/website-paket/Achievement Icons/achievements.json', 'utf8'));
  assert.equal(manifest.achievements.length, ACHIEVEMENTS.length);
  for (const icon of manifest.achievements) {
    const achievement = ACHIEVEMENTS.find(item => item.title === icon.name);
    assert.ok(achievement, `Missing achievement: ${icon.name}`);
    assert.equal(achievement.icon, icon.png.split('/').at(-1));
    assert.equal(achievement.secret ?? false, icon.secret);
  }
  assert.equal(manifest.lockedIcon.png, 'png/geheim.png');
});

test('active days, streaks, goal days, and credited hydration ignore demo entries', () => {
  const data = baseState({
    drinks: [
      drink('2026-01-01', 2500, localTime('2026-01-01', '09:00')),
      drink('2026-01-02', 1000, localTime('2026-01-02', '09:00')),
      drink('2026-01-03', 5000, localTime('2026-01-03', '09:00'), 'demo'),
      drink('2026-01-04', 2500, localTime('2026-01-04', '09:00')),
    ],
  });
  const result = getAchievementContext(data);
  assert.equal(result.activeDrinks, 3);
  assert.equal(result.activeDays, 3);
  assert.equal(result.activeStreak, 2);
  assert.equal(result.goalDays, 2);
  assert.equal(result.weightedMl, 5000);
});

test('reminder follow-up only counts distinct days within the five-minute window', () => {
  const followupDates = ['2026-02-01', '2026-02-02', '2026-02-03', '2026-02-04', '2026-02-05'];
  const reminders = followupDates.map(date => localTime(date, '10:00:00'));
  const drinks = followupDates.map((date, index) =>
    drink(date, 250, localTime(date, index === 4 ? '10:05:01' : '10:05:00')));
  const result = getAchievementContext(baseState({ drinks, reminders }));
  assert.equal(result.reminderFollowupDays, 4);
  assert.equal(ACHIEVEMENTS.find(item => item.id === 'penta').test(result), false);
  assert.equal(ACHIEVEMENTS.find(item => item.id === 'following-orders').test(result), true);
});

test('long-term criteria unlock at their thresholds, including the eighth-death respawn', () => {
  const start = new Date('2024-01-01T12:00:00Z');
  const drinks = Array.from({ length: 730 }, (_, index) => {
    const date = new Date(start.getTime() + index * 86400000).toISOString().slice(0, 10);
    return drink(date, 2000, localTime(date, '09:00'));
  });
  const result = getAchievementContext(baseState({
    drinks,
    reminders: ['2024-01-01', '2024-01-02', '2024-01-03', '2024-01-04', '2024-01-05'].map(date => localTime(date, '09:00')),
    goalBeforeReminderDays: ['2024-01-01'],
    refillEvents: Array.from({ length: 50 }, (_, index) => `device:${index}`),
    calibrationCompleted: true,
    accessoryEquipped: true,
    respawned: true,
    earlyReminderDrink: true,
    freeWardrobeItems: ['sunflower', 'cowboy', 'crown'],
    flower: { active: { id: 'flower-9' }, history: Array.from({ length: 8 }, () => ({})) },
  }));
  assert.equal(result.activeDays, 730);
  assert.equal(result.activeStreak, 730);
  assert.equal(result.goalDays, 730);
  assert.equal(result.reminderFollowupDays, 5);
  assert.equal(ACHIEVEMENTS.filter(item => item.test(result)).length, 25);
});
