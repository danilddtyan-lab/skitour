// All clocks are integer minutes of a single local day in Kyrgyzstan.
// No Date.now(), system timezone, DOM, storage, or calls to external services.
const DAY_MS = 86_400_000;
const MINUTES = 1440;
const minute = v => Number.isInteger(v) && v >= 0 && v < MINUTES;
const positive = v => Number.isFinite(v) && v > 0;
const nonNegative = v => Number.isFinite(v) && v >= 0;
const ceil = v => Math.ceil(v - 1e-9); // avoid adding a minute for floating-point noise
const clock = v => [Math.floor(v / 60), v % 60].map(t => String(t).padStart(2, '0')).join(':');

function utcDay(date) {
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return NaN;
  const t = Date.parse(date + 'T00:00:00Z');
  return Number.isFinite(t) && new Date(t).toISOString().startsWith(date) ? t : NaN;
}

// NOAA, General Solar Position Calculations. Flat horizon, UTC+6 (Asia/Bishkek).
export function daylight(date, lat, lon) {
  const unknown = { sunrise: null, sunset: null };
  const t = utcDay(date);
  if (!Number.isFinite(t) || date < '2005-08-12' ||
      !Number.isFinite(lat) || Math.abs(lat) >= 90 || !Number.isFinite(lon) || Math.abs(lon) > 180) return unknown;
  const year = new Date(t).getUTCFullYear();
  const jan = Date.UTC(year, 0, 1);
  const g = 2 * Math.PI * (t - jan) / (Date.UTC(year + 1, 0, 1) - jan);
  const { sin, cos, tan, acos } = Math;
  const rad = Math.PI / 180;
  const eqTime = 229.18 * (0.000075 + 0.001868 * cos(g) - 0.032077 * sin(g)
    - 0.014615 * cos(2 * g) - 0.040849 * sin(2 * g));
  const decl = 0.006918 - 0.399912 * cos(g) + 0.070257 * sin(g)
    - 0.006758 * cos(2 * g) + 0.000907 * sin(2 * g) - 0.002697 * cos(3 * g) + 0.00148 * sin(3 * g);
  const half = 4 * acos(cos(90.833 * rad) / (cos(lat * rad) * cos(decl)) - tan(lat * rad) * tan(decl)) / rad;
  const noon = 720 - 4 * lon - eqTime + 6 * 60;
  const sunrise = Math.round(noon - half), sunset = Math.round(noon + half);
  return minute(sunrise) && minute(sunset) && sunrise < sunset ? { sunrise, sunset } : unknown;
}

// Calibrate ascent and descent independently from elapsed moving minutes.
export function calibrateRate(km, vertical, movingMinutes) {
  if (!positive(km) || !nonNegative(vertical) || !positive(movingMinutes)) return null;
  const rate = 60 * (km + vertical / 100) / movingMinutes;
  return positive(rate) ? rate : null;
}

function phase(segments, rate) {
  if (!Array.isArray(segments) || !segments.length || !positive(rate)) return null;
  let km = 0, vertical = 0, minutes = 0;
  for (const leg of segments) {
    if (!positive(leg?.km) || !nonNegative(leg.vertical) || !positive(leg.rate ?? rate)) return null;
    km += leg.km;
    vertical += leg.vertical;
    minutes += 60 * (leg.km + leg.vertical / 100) / (leg.rate ?? rate);
  }
  return positive(minutes) && Number.isSafeInteger(ceil(minutes)) ? { km, vertical, minutes } : null;
}

function noPlan(reason, status = 'unknown') {
  return {
    status, reason, turn: null, arrival: null, ascentStart: null, summit: null, finish: null,
    slack: null, upMinutes: null, downMinutes: null, depart: null, limit: null,
    byRoad: null, byLight: null, outbound: [], inbound: [], notices: [], totalPrice: null,
  };
}

const modes = ['walk', 'car', 'taxi', 'bus', 'minibus'];
const kinds = ['personal', 'on_demand', 'schedule', 'observed'];

function checkTransport(legs, date, back, checks) {
  const where = back ? 'обратно' : 'туда';
  if (!Array.isArray(legs)) return noPlan('Укажите дорогу ' + where + '.');
  for (const leg of legs) {
    if (!modes.includes(leg?.mode) || !kinds.includes(leg.kind) || !minute(leg.minutes) ||
        !minute(leg.transferMinutes ?? 0)) return noPlan('Проверьте транспорт и длительность дороги ' + where + '.');
    if (leg.kind === 'observed') return noPlan('Одно наблюдение не подтверждает расписание ' + where + '.');
    if (leg.price != null && !nonNegative(leg.price)) return noPlan('Проверьте стоимость дороги ' + where + '.');
    if (leg.days != null && (!Array.isArray(leg.days) ||
        !leg.days.every(day => Number.isInteger(day) && day >= 1 && day <= 7))) {
      return noPlan('Уточните дни движения транспорта ' + where + '.');
    }
    if ((leg.validFrom != null && !Number.isFinite(utcDay(leg.validFrom))) ||
        (leg.validTo != null && !Number.isFinite(utcDay(leg.validTo))) ||
        (leg.validFrom && leg.validTo && leg.validFrom > leg.validTo)) return noPlan('Проверьте сезон движения ' + where + '.');
    if ((leg.validFrom != null && leg.validFrom > date) || (leg.validTo != null && leg.validTo < date) ||
        (leg.days && !leg.days.includes(new Date(utcDay(date)).getUTCDay() || 7))) {
      return noPlan('В выбранный день нет рейса ' + where + '.', 'late');
    }
    if (leg.kind !== 'personal' || leg.checkedAt != null) {
      const age = (utcDay(date) - utcDay(leg.checkedAt)) / DAY_MS;
      if (!Number.isFinite(age) || age < 0) return noPlan('Уточните дату проверки дороги ' + where + '.');
      if (age > 60) return noPlan('Дорогу ' + where + ' не подтверждаем. На день выезда проверке больше 60 дней.');
      if (age > 30) checks.stale = true;
      if (age >= 25) checks.notices.add('Перепроверьте дорогу ' + where + '. Возраст данных на день выезда — ' + age + ' дн.');
    }
    const fixed = leg.kind === 'schedule' || ['bus', 'minibus'].includes(leg.mode) || leg.departures != null;
    if (fixed && (!Array.isArray(leg.departures) || !leg.departures.length ||
        !leg.departures.every(minute))) return noPlan('Уточните время отправления транспорта ' + where + '.');
    if (leg.kind === 'personal' && fixed) checks.notices.add('Время рейса ' + where + ' указано вами. Сверьте его с перевозчиком.');
    if (leg.mode === 'taxi') checks.notices.add('Заранее договорись с таксистом о времени и месте встречи.');
  }
  return null;
}

// Earliest arrival travelling forward or latest feasible departure working back.
// The same day may include unscheduled travel, walking and multiple fixed rides.
function chain(legs, time, reverse, factor, buffer = 0) {
  const result = [];
  const firstRide = legs.findIndex(leg => leg.mode !== 'walk');
  // When travelling only on foot the buffer protects the return deadline.
  if (firstRide === -1 && reverse) time -= buffer;
  for (let n = 0; n < legs.length; n++) {
    const index = reverse ? legs.length - 1 - n : n;
    const leg = legs[index];
    const minutes = ceil(leg.minutes * factor);
    const transfer = (leg.transferMinutes ?? 0) + (index === firstRide ? buffer : 0);
    const target = reverse ? time - minutes : time + transfer;
    let depart = target;
    if (leg.departures) {
      depart = null;
      for (const t of leg.departures) {
        if (reverse ? t <= target && (depart == null || t > depart) : t >= target && (depart == null || t < depart)) {
          depart = t;
        }
      }
      if (depart == null) return null;
    }
    const arrival = depart + minutes;
    if (!minute(depart) || !minute(arrival)) return null;
    result.push({ ...leg, minutes, depart, arrival, reserveBefore: transfer });
    time = reverse ? depart - transfer : arrival;
  }
  return { time, legs: reverse ? result.reverse() : result };
}

function budget(o, factor) {
  const { date, start, deadline, sunset, sunrise, upKm, downKm, gain, loss, upRate = 4, downRate = 10,
    transition = 15, buffer = 30, stops = 0, lightBuffer = 60, outbound, inbound,
    maxDuration, maxGain, maxKm, returnGain = 0 } = o;
  if (!Number.isFinite(utcDay(date))) return noPlan('Укажите дату выезда.');
  if (!minute(start) || !minute(deadline) || deadline <= start) return noPlan('Возвращение должно быть позже старта в тот же день.');
  if (!minute(sunset) || (sunrise != null && (!minute(sunrise) || sunrise >= sunset))) {
    return noPlan('Уточните время светового дня для выбранной даты.');
  }
  if (![transition, buffer, stops, lightBuffer].every(minute)) return noPlan('Укажите переход, остановки и запасы в целых минутах.');
  if ([maxKm, maxGain].some(n => n != null && !nonNegative(n)) ||
      (maxDuration != null && !(Number.isInteger(maxDuration) && maxDuration >= 1 && maxDuration <= MINUTES))) {
    return noPlan('Проверьте личные ограничения.');
  }
  const up = phase(o.upSegments ?? [{ km: upKm, vertical: gain }], upRate);
  const down = phase(o.downSegments ?? [{ km: downKm, vertical: loss }], downRate);
  if (!up || !down) return noPlan('Укажи расстояния, набор, сброс и темп для обоих участков.');
  if (!nonNegative(returnGain)) return noPlan('Сверь набор после разворота. Введи 0, только если его нет.');
  const checks = { notices: new Set(), stale: false };
  const error = checkTransport(outbound, date, false, checks) || checkTransport(inbound, date, true, checks);
  if (error) return error;
  const outward = chain(outbound, start, false, factor);
  if (!outward) return noPlan('После выбранного старта не удаётся добраться до начала подъёма в тот же день.', 'late');
  const ascentStart = outward.time;
  if (sunrise != null && ascentStart < sunrise) checks.notices.add('По плану подъём начнётся до восхода.');
  // The return leg already includes the entire horizontal distance. Add only
  // the vertical work of climbing again, then round the whole leg once.
  const upMinutes = ceil(up.minutes * factor);
  const downMinutes = ceil((down.minutes + 60 * (returnGain / 100) / upRate) * factor);
  const summit = ascentStart + upMinutes + stops;
  const finish = summit + transition + downMinutes;
  if (!minute(finish)) return noPlan('Спуск закончится уже на следующий день. Сократите план.', 'late');

  const due = Math.min(deadline, start + (maxDuration ?? MINUTES));
  const durationBound = due < deadline;
  const latest = chain(inbound, due, true, factor, buffer);
  if (!latest) {
    // The bus may still run but reach town too late. Preserve that diagnostic only.
    const later = chain(inbound, finish, false, factor, buffer);
    const why = later ? 'Ближайшее возвращение в ' + clock(later.time) + ' выходит за предел времени.'
      : 'Рейсы обратно не стыкуются в пределах дня.';
    const missed = noPlan(why, 'late');
    if (later) {
      missed.arrival = later.time;
      missed.depart = (later.legs.find(l => l.mode !== 'walk') ?? later.legs[0]).depart;
      missed.inbound = later.legs;
    }
    return missed;
  }

  const byRoad = latest.time - downMinutes - transition;
  const byLight = sunset - lightBuffer - downMinutes - transition;
  const turn = Math.min(byRoad, byLight);
  if (!minute(turn)) return noPlan('Даже с начала суток времени на спуск и возвращение не хватает.', 'late');
  const slack = turn - summit;
  const limit = byLight < byRoad ? 'light' : byLight === byRoad ? 'both' : 'transport';
  const firstRide = latest.legs.find(l => l.mode !== 'walk') ?? latest.legs[0];
  const rides = [...outbound, ...inbound];
  const totalPrice = rides.every(l => l.price != null || l.mode === 'walk')
    ? rides.reduce((sum, l) => sum + (l.price ?? 0), 0) : null;
  let reason = '';
  if (maxKm != null && up.km + down.km > maxKm + 1e-9) reason = 'Длина подъёма и спуска превышает твой лимит на день.';
  else if (maxGain != null && up.vertical + returnGain > maxGain) reason = returnGain
    ? 'Набор за день с учётом обратного пути превышает твой лимит.'
    : 'Набор высоты превышает твой лимит.';
  else if (slack < 0) {
    if (limit === 'light') reason = 'С учётом резерва до заката не хватает ' + (-slack) + ' мин.';
    else if (durationBound) reason = 'План выходит за ваш лимит длительности выезда.';
    else reason = 'На возвращение с заданным запасом не хватает ' + (-slack) + ' мин.';
  }
  const status = reason ? 'late' : slack < 30 || checks.stale ? 'tight' : 'ok';
  if (!reason) {
    if (checks.stale) reason = 'Данные о дороге старше 30 дней. Проверь их перед выездом.';
    else if (status === 'tight') reason = 'До расчётного предела разворота меньше получаса.';
    else reason = 'План укладывается в заданные ограничения.';
  }
  return {
    status, reason, turn, summit, ascentStart, finish, slack, upMinutes, downMinutes, byRoad, byLight, limit,
    depart: firstRide?.depart ?? finish, arrival: firstRide ? latest.legs[latest.legs.length - 1].arrival : finish,
    outbound: outward.legs, inbound: latest.legs, notices: [...checks.notices], totalPrice,
  };
}

export function computeTripBudget(options) {
  if (!options || typeof options !== 'object') return noPlan('Заполните параметры выезда.');
  const extra = options.uncertaintyPct ?? 0;
  if (!nonNegative(extra) || extra > 100) return noPlan('Укажите замедление от 0 до 100 %.');
  const result = budget(options, 1);
  if (extra > 0 && result.status !== 'unknown') result.cautious = budget(options, 1 + extra / 100);
  return result;
}

// Alternatives are cumulative distances to each point and its OWN descent.
// Ordered by distance along the ascent; no interpolation across unverified ground.
export function turnaroundOptions(options, points) {
  const results = Array.isArray(points) ? points.map(point => ({
    id: point?.id,
    name: point?.name,
    result: computeTripBudget({
      ...options, upSegments: undefined, downSegments: undefined,
      upKm: point?.upKm, gain: point?.gain, downKm: point?.downKm, loss: point?.loss, returnGain: point?.returnGain,
    }),
    distance: point?.upKm,
  })) : [];
  const viable = results.filter(p => ['ok', 'tight'].includes(p.result.status));
  return { results, farthest: viable.reduce((a, p) => !a || p.distance > a.distance ? p : a, null) };
}
