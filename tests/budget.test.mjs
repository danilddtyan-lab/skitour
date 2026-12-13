import assert from 'node:assert/strict';
import { test } from 'node:test';
import { calibrateRate, computeTripBudget, daylight, turnaroundOptions } from '../src/planner/budget.js';

// Synthetic timetables, only used in tests. The first eight cases are the acceptance table in the brief.
const walk = { kind: 'personal', mode: 'walk', minutes: 20 };
const minibus = { kind: 'schedule', mode: 'minibus', minutes: 60, departures: [980], checkedAt: '2026-12-16' };
const taxi = { kind: 'on_demand', mode: 'taxi', minutes: 60, checkedAt: '2026-12-19' };
const base = {
  date: '2026-12-19', start: 540, deadline: 1080, sunset: 1050,
  upKm: 6, gain: 1000, downKm: 4, loss: 1000,
  outbound: [], inbound: [walk, minibus],
};
const trip = changes => computeTripBudget({ ...base, ...changes });
const cases = [
  ['09:00 · маршрутка', {}, { status: 'ok', turn: 831, summit: 780, slack: 51, upMinutes: 240, downMinutes: 84 }],
  ['09:30 · маршрутка', { start: 570 }, { status: 'tight', slack: 21 }],
  ['10:00 · маршрутка', { start: 600 }, { status: 'late', turn: 831, summit: 840, slack: -9 }],
  ['дома к 17:00', { deadline: 1020 }, { status: 'late', arrival: 1040, turn: null }],
  ['неизвестное отправление', { inbound: [walk, { ...minibus, departures: null }] }, { status: 'unknown', turn: null }],
  ['проверке 61 день', { inbound: [walk, { ...minibus, checkedAt: '2026-10-19' }] }, { status: 'unknown', turn: null }],
  ['09:00 · такси к 18:00', { inbound: [walk, taxi] }, { status: 'ok', depart: 1020, turn: 871, slack: 91 }],
  ['09:00 · такси к 20:00', { inbound: [walk, taxi], deadline: 1200 }, { turn: 891, limit: 'light', byRoad: 991 }],
];
for (const [name, changes, expected] of cases) {
  test(name, () => {
    const actual = trip(changes);
    assert.deepEqual(Object.fromEntries(Object.keys(expected).map(k => [k, actual[k]])), expected);
    assert.ok(actual.reason.length);
  });
}

test('transport freshness is evaluated on trip date, both ways, with a 25-day reminder', () => {
  for (const [age, status] of [[0, 'ok'], [24, 'ok'], [25, 'ok'], [30, 'ok'], [31, 'tight'], [60, 'tight'], [61, 'unknown'], [-1, 'unknown']]) {
    const checkedAt = new Date(Date.UTC(2026, 11, 19 - age)).toISOString().slice(0, 10);
    const result = trip({ inbound: [walk, { ...minibus, checkedAt }] });
    assert.equal(result.status, status);
    assert.equal(result.notices.some(s => s.includes('Перепроверьте')), age >= 25 && age <= 60);
    if (age === 61) assert.match(result.reason, /Дорогу обратно не подтверждаем/);
  }
  assert.equal(trip({ outbound: [{ ...taxi, checkedAt: '2026-10-18' }] }).status, 'unknown');
});

test('reserve is at the pickup, a later transfer has its own margin and both timetables are selected chronologically', () => {
  const result = trip({
    start: 420,
    outbound: [
      { ...walk, minutes: 10 },
      { ...minibus, mode: 'bus', minutes: 50, departures: [500, 425, 430], days: [6], price: 30 },
      { ...walk, minutes: 60 },
    ],
    inbound: [
      walk, { ...taxi, minutes: 20, price: 300 },
      { ...minibus, transferMinutes: 10, departures: [1040, 980, 940], price: 45 },
    ],
  });
  assert.equal(result.ascentStart, 540);
  assert.equal(result.outbound[1].depart, 430);
  assert.equal(result.turn, 801);
  assert.deepEqual(result.inbound.map(l => [l.depart, l.arrival]), [[900, 920], [950, 970], [980, 1040]]);
  assert.equal(result.slack, 21);
  assert.equal(result.depart, 950);
  assert.equal(result.totalPrice, 375);
  assert.equal(trip({}).totalPrice, null);
});

test('unknown, unverified, and observed times do not turn into schedules', () => {
  for (const changes of [{ kind: 'observed' }, { checkedAt: undefined }, { checkedAt: '2026-02-30' },
    { departures: [] }, { departures: [1440] }, { departures: [920, 960.5] },
    { kind: 'personal', departures: null }, { mode: 'train' }, { price: -50 },
    { minutes: undefined }, { transferMinutes: -1 }, { days: [0] }, { validFrom: '2026-02-30' },
    { validFrom: '2026-12-02', validTo: '2026-12-01' }]) {
    const result = trip({ inbound: [{ ...minibus, ...changes }] });
    assert.equal(result.status, 'unknown', JSON.stringify(changes));
    assert.equal(result.turn, null);
  }
  const own = trip({ inbound: [{ ...minibus, kind: 'personal', checkedAt: undefined }] });
  assert.ok(own.notices.some(s => s.includes('указано вами')));
});

test('known missed departures stay distinct from an absent timetable', () => {
  for (const invalid of [{ days: [1, 7] }, { validFrom: '2026-12-20' }, { validTo: '2026-12-18' }]) {
    assert.equal(trip({ inbound: [{ ...minibus, ...invalid }] }).status, 'late');
  }
  assert.equal(trip({ outbound: [{ ...minibus, departures: [490] }] }).status, 'late');
  const broken = trip({ inbound: [minibus, { ...minibus, departures: [940] }] });
  assert.equal(broken.status, 'late');
  assert.equal(broken.arrival, null);
});

test('boundaries and additional stops', () => {
  assert.equal(trip({ stops: 21 }).status, 'ok');
  assert.equal(trip({ stops: 22 }).status, 'tight');
  assert.equal(trip({ stops: 51 }).slack, 0);
  assert.equal(trip({ stops: 51 }).status, 'tight');
  assert.equal(trip({ stops: 52 }).status, 'late');
  assert.equal(trip({ lightBuffer: 120 }).limit, 'both');
  assert.equal(trip({ transition: 45 }).turn, 801);
  assert.equal(trip({ buffer: 50 }).turn, 811);
});

test('profile caps include outbound travel, both skiing directions and climbing', () => {
  assert.equal(trip({ maxKm: 10, maxGain: 1000, maxDuration: 500 }).status, 'ok');
  for (const changes of [{ maxKm: 6 }, { maxGain: 999 }, { maxDuration: 499 }]) {
    assert.equal(trip(changes).status, 'late');
  }
  const onsite = trip({ inbound: [], maxDuration: 350 });
  assert.equal(onsite.status, 'late');
  assert.equal(onsite.arrival, onsite.finish);
  assert.equal(onsite.turn, 761);
});

test('invalid or missing values never become a zero-minute trip', () => {
  for (const [key, value] of Object.entries({
    gain: null, loss: NaN, upKm: -1, downKm: 0, upRate: 0, downRate: Infinity, start: 1081, deadline: 540,
    maxKm: -1, maxGain: NaN, maxDuration: '12', date: '2026-02-29', sunrise: 1080, sunset: null,
    lightBuffer: -10, transition: -1, buffer: null, stops: 15.5, uncertaintyPct: 200, inbound: null, outbound: [null],
  })) {
    const result = trip({ [key]: value });
    assert.equal(result.status, 'unknown', key);
    assert.equal(result.turn, null, key);
  }
  assert.equal(computeTripBudget().status, 'unknown');
  assert.equal(trip({ upKm: 150, gain: 12000 }).status, 'late');
  assert.equal(trip({ sunset: 40 }).turn, null);
});

test('Munter example, independent rate calibration, per-segment rates, round once per phase', () => {
  assert.equal(calibrateRate(1, 200, 45), 4);
  assert.equal(calibrateRate(4, 1000, 84), 10);
  assert.equal(calibrateRate(4, 1000, 0), null);
  assert.equal(calibrateRate(2, null, 45), null);
  const result = trip({
    upSegments: [{ km: 1, vertical: 200 }, { km: 2, vertical: 100, rate: 3 }],
    downSegments: [{ km: 0.25, vertical: 0 }, { km: 0.25, vertical: 0 }],
    inbound: [],
  });
  assert.equal(result.upMinutes, 105);
  assert.equal(result.downMinutes, 3);
  assert.equal(trip({ upSegments: [{ km: 2, vertical: null }] }).status, 'unknown');
  assert.equal(trip({ downSegments: [] }).status, 'unknown');
});

test('a slower scenario reselects scheduled connections and preserves the original plan', () => {
  const options = { ...base, start: 449, uncertaintyPct: 10, outbound: [
    { ...walk, minutes: 10 }, { ...minibus, departures: [459, 490] },
  ] };
  const before = structuredClone(options);
  const result = computeTripBudget(options);
  assert.deepEqual(options, before);
  assert.equal(result.ascentStart, 519);
  assert.equal(result.cautious.ascentStart, 556);
  assert.equal(result.cautious.upMinutes, 264);
  assert.equal(result.cautious.downMinutes, 93);
  assert.equal(result.cautious.turn, 820);
  assert.equal(result.cautious.slack, 0);
  assert.equal(result.cautious.status, 'tight');
});

test('every candidate turn point needs its own descent', () => {
  const list = [
    { id: 1, upKm: 1, gain: 200, downKm: 1, loss: 200 },
    { id: 2, upKm: 8, gain: 1400, downKm: 8, loss: 1400 },
    { id: 3, upKm: 4, gain: 600, downKm: 3, loss: 600 },
    { id: 4, upKm: 5, gain: 800, downKm: 3 },
  ];
  const { results, farthest } = turnaroundOptions(base, list);
  assert.deepEqual(results.map(r => r.result.status), ['ok', 'late', 'ok', 'unknown']);
  assert.equal(farthest.id, 3);
  assert.equal(turnaroundOptions(base, []).farthest, null);
});

test('sun times in Bishkek, UTC day and hemisphere handling', () => {
  // Local reference for 19 December 2026 is 08:27 / 17:29, subject to approximation.
  const { sunrise, sunset } = daylight('2026-12-19', 42.87, 74.59);
  assert.ok(Math.abs(sunrise - 507) <= 3 && Math.abs(sunset - 1049) <= 3);
  assert.ok(daylight('2026-06-21', 42.87, 74.59).sunset > 1200);
  assert.ok(daylight('2028-02-29', 42.87, 74.59).sunrise > 0);
  for (const args of [['2026-02-29', 42, 74], ['2026-12-19', null, 74], ['2026-12-19', 42, undefined],
    ['2026-12-19', 91, 74], ['2026-12-19', 85, 74], ['2026-12-19', 42, 190]]) {
    assert.deepEqual(daylight(...args), { sunrise: null, sunset: null });
  }
  assert.ok(trip({ sunrise: 545 }).notices.some(s => s.includes('до восхода')));
});

test('a Sunday service can start before dawn, but transport after midnight is outside this day', () => {
  const sunday = trip({ date: '2026-12-20', inbound: [{ ...minibus, days: [7] }] });
  assert.equal(sunday.status, 'ok');
  const overnight = trip({ outbound: [{ ...minibus, departures: [1430] }] });
  assert.equal(overnight.status, 'late');
  assert.equal(overnight.turn, null);
  const dark = trip({ sunset: 900 });
  assert.equal(dark.status, 'late');
  assert.match(dark.reason, /заката/);
  const longWalk = trip({ deadline: 560, inbound: [{ ...walk, minutes: 540 }] });
  assert.equal(longWalk.status, 'late');
  assert.equal(longWalk.depart, 879);
  assert.equal(longWalk.arrival, 1419);
});

test('overflow and missing point lists cannot generate a numeric plan', () => {
  assert.equal(calibrateRate(Number.MAX_VALUE, 10, 120), null);
  assert.equal(trip({ upKm: Number.MAX_VALUE }).status, 'unknown');
  assert.equal(turnaroundOptions(base, null).farthest, null);
  const points = [{ id: 10, upKm: 3, gain: 450, downKm: 4, loss: 450 },
    { id: 11, upKm: 2, gain: 200, downKm: 2, loss: 200 }];
  assert.equal(turnaroundOptions(base, points).farthest.id, 10);
});
