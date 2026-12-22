import * as Astronomy from 'astronomy-engine';
import {
  getKaranaLabel,
  getTithiPaksha,
  NAKSHATRA_LABELS,
  TITHI_LABELS,
  VARA_DEFINITIONS,
  YOGA_LABELS
} from './localization';
import {
  DEFAULT_CALCULATION_PROFILE,
  DEFERRED_PANJANGAM_FEATURES,
  type BilingualLabel,
  type LimbTransition,
  type PanjangamCalculationInput,
  type PanjangamCalculationPayload,
  type PanjangamLimb,
  type PanjangamProvider,
  type TimeWindow
} from './types';

export const ENGINE_NAME = 'divine-bharat-drik-ganita';
export const ENGINE_VERSION = '1.0.0';
export const EPHEMERIS_VERSION = 'astronomy-engine@2.1.19';

const MS_PER_DAY = 86_400_000;
const JD_UNIX_EPOCH = 2440587.5;
const JD_J2000 = 2451545.0;
const DAYS_PER_CENTURY = 36525.0;

// Official Indian Astronomical Ephemeris (IAE) Lahiri epoch:
// 1956-03-21 00:00 TT (JD 2435553.5) -> Mean Lahiri = 23° 15' 00.658"
// Projected to J2000.0 via IAU 1976 general precession in longitude:
// 23° 51' 42.301" = 23.86175028°
const IAE_LAHIRI_J2000_ARCSEC = 23 * 3600 + 51 * 60 + 42.301;

// Classical 1-based 1/8th daylight segments (index 0 = Sunday .. 6 = Saturday)
const RAHU_SEGMENTS = [8, 2, 7, 5, 6, 4, 3] as const;
const YAMAGANDAM_SEGMENTS = [5, 4, 3, 2, 1, 7, 6] as const;
const GULIKAI_SEGMENTS = [7, 6, 5, 4, 3, 2, 1] as const;

export function norm360(deg: number): number {
  return ((deg % 360) + 360) % 360;
}

function unwrapAngle(angle: number, reference: number): number {
  let a = angle;
  while (a < reference - 180) a += 360;
  while (a > reference + 180) a -= 360;
  return a;
}

export function parseLocalDateParts(isoDate: string): {
  year: number;
  month: number;
  day: number;
  weekdayIndex: number;
} {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!m) {
    throw new Error(`Invalid ISO date "${isoDate}". Expected YYYY-MM-DD.`);
  }
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  const check = new Date(Date.UTC(year, month - 1, day));
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    throw new Error(`Calendar date "${isoDate}" does not exist.`);
  }
  return { year, month, day, weekdayIndex: check.getUTCDay() };
}

export function addDaysToIsoDate(isoDate: string, deltaDays: number): string {
  const { year, month, day } = parseLocalDateParts(isoDate);
  const dt = new Date(Date.UTC(year, month - 1, day + deltaDays));
  const y = String(dt.getUTCFullYear()).padStart(4, '0');
  const mo = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const da = String(dt.getUTCDate()).padStart(2, '0');
  return `${y}-${mo}-${da}`;
}

export function getTodayIsoDateInTimezone(timeZone: string, now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).formatToParts(now);

  const map: Record<string, string> = {};
  for (const p of parts) {
    map[p.type] = p.value;
  }
  return `${map.year}-${map.month}-${map.day}`;
}

/**
 * Pure UTC computation of a timezone's UTC offset in minutes at a given UTC timestamp.
 * Never depends on the host server's OS timezone.
 */
function getTimezoneOffsetMinutesAtUtc(utcMs: number, timeZone: string): number {
  const d = new Date(utcMs);
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23'
  }).formatToParts(d);
  const map: Record<string, string> = {};
  for (const p of parts) {
    map[p.type] = p.value;
  }
  const asUtcMs = Date.UTC(
    Number(map.year),
    Number(map.month) - 1,
    Number(map.day),
    Number(map.hour),
    Number(map.minute),
    Number(map.second)
  );
  return Math.round((asUtcMs - utcMs) / 60_000);
}

/**
 * Computes exact UTC timestamp for 00:00:00 local time on `isoDate` in `timeZone`.
 * Two-pass refinement handles DST zones accurately while staying exact for fixed zones like Asia/Kolkata.
 */
export function localMidnightUtcMs(isoDate: string, timeZone: string): number {
  const { year, month, day } = parseLocalDateParts(isoDate);
  const roughUtc = Date.UTC(year, month - 1, day, 0, 0, 0, 0);
  const offset1 = getTimezoneOffsetMinutesAtUtc(roughUtc, timeZone);
  const pass1 = roughUtc - offset1 * 60_000;
  const offset2 = getTimezoneOffsetMinutesAtUtc(pass1, timeZone);
  return roughUtc - offset2 * 60_000;
}

function formatUtcInTimezone(utcMs: number, timeZone: string): {
  localDate: string;
  localHHMM: string;
  localDateTime: string;
} {
  const d = new Date(utcMs);
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23'
  }).formatToParts(d);
  const map: Record<string, string> = {};
  for (const p of parts) {
    map[p.type] = p.value;
  }
  const localDate = `${map.year}-${map.month}-${map.day}`;
  const localHHMM = `${map.hour}:${map.minute}`;
  return {
    localDate,
    localHHMM,
    localDateTime: `${localDate} ${map.hour}:${map.minute}:${map.second}`
  };
}

/**
 * Display HH:MM rounded to the nearest minute (matches USNO / DrikPanchang display convention
 * verified in Phase 0B), while preserving exact UTC ISO-8601 timestamps in the payload.
 */
function formatRoundedLocalHHMM(utcMs: number, timeZone: string): {
  localDate: string;
  localHHMM: string;
} {
  const roundedUtcMs = Math.round(utcMs / 60_000) * 60_000;
  const formatted = formatUtcInTimezone(roundedUtcMs, timeZone);
  return {
    localDate: formatted.localDate,
    localHHMM: formatted.localHHMM
  };
}

/**
 * Indian Astronomical Ephemeris (IAE) True Lahiri (Chitra Paksha) Ayanamsa in degrees.
 * Includes IAU 1976 general precession + IAU nutation in longitude (dpsi) so subtracting
 * from apparent true-of-date ecliptic longitudes cancels nutation cleanly.
 */
export function computeIaeTrueLahiriAyanamsaDeg(utcMs: number): number {
  const jd = utcMs / MS_PER_DAY + JD_UNIX_EPOCH;
  const T = (jd - JD_J2000) / DAYS_PER_CENTURY;
  const precessionArcsec = 5029.0966 * T + 1.11161 * T * T - 0.000113 * T * T * T;
  const tilt = Astronomy.e_tilt(Astronomy.MakeTime(new Date(utcMs)));
  return (IAE_LAHIRI_J2000_ARCSEC + precessionArcsec + tilt.dpsi) / 3600;
}

function apparentEclipticLongitudes(utcMs: number): {
  sunLon: number;
  moonLon: number;
  elongation: number;
} {
  const date = new Date(utcMs);
  const sunLon = norm360(Astronomy.SunPosition(date).elon);
  const moonLon = norm360(Astronomy.EclipticGeoMoon(date).lon);
  return {
    sunLon,
    moonLon,
    elongation: norm360(moonLon - sunLon)
  };
}

function findBoundaryCrossingUtc(
  startUtcMs: number,
  maxHours: number,
  targetValue: number,
  valueFn: (utcMs: number) => number,
  toleranceMs = 100
): number {
  let lo = startUtcMs;
  let hi = startUtcMs + maxHours * 3_600_000;
  if (valueFn(hi) < targetValue) {
    throw new Error(`Astronomical boundary ${targetValue} not crossed within ${maxHours}h window.`);
  }
  for (let i = 0; i < 64 && hi - lo > toleranceMs; i++) {
    const mid = (lo + hi) / 2;
    if (valueFn(mid) < targetValue) {
      lo = mid;
    } else {
      hi = mid;
    }
  }
  return Math.round((lo + hi) / 2);
}

function computeDaylightWindow(
  sunriseUtcMs: number,
  sunsetUtcMs: number,
  segment1Based: number,
  timeZone: string
): TimeWindow {
  const daylightMs = sunsetUtcMs - sunriseUtcMs;
  const partMs = daylightMs / 8;
  const startUtcMs = Math.round(sunriseUtcMs + (segment1Based - 1) * partMs);
  const endUtcMs = Math.round(sunriseUtcMs + segment1Based * partMs);
  return {
    startUtc: new Date(startUtcMs).toISOString(),
    endUtc: new Date(endUtcMs).toISOString(),
    startLocalHHMM: formatRoundedLocalHHMM(startUtcMs, timeZone).localHHMM,
    endLocalHHMM: formatRoundedLocalHHMM(endUtcMs, timeZone).localHHMM
  };
}

function computeLimbTransitions(params: {
  sunriseUtcMs: number;
  nextSunriseUtcMs: number;
  dateLocal: string;
  timeZone: string;
  stepDegrees: number;
  count: number;
  maxStepHours: number;
  angleAtUtc: (utcMs: number) => number;
  getLabel: (index0: number) => BilingualLabel;
  getPaksha?: (index0: number) => BilingualLabel;
}): PanjangamLimb {
  const {
    sunriseUtcMs,
    nextSunriseUtcMs,
    dateLocal,
    timeZone,
    stepDegrees,
    count,
    maxStepHours,
    angleAtUtc,
    getLabel,
    getPaksha
  } = params;

  const transitions: LimbTransition[] = [];
  let cursorUtcMs = sunriseUtcMs;
  let safetyGuard = 0;

  // Walk from today's sunrise through all limbs active before tomorrow's sunrise (handles Kshaya & multi-Karana days)
  while (safetyGuard < 6) {
    safetyGuard += 1;
    const sampleUtcMs = cursorUtcMs === sunriseUtcMs ? sunriseUtcMs : cursorUtcMs + 1_000;
    const currentAngle = angleAtUtc(sampleUtcMs);
    const idx0 = Math.floor(currentAngle / stepDegrees) % count;
    const targetDeg = (idx0 + 1) * stepDegrees;

    const endUtcMs = findBoundaryCrossingUtc(
      sampleUtcMs,
      maxStepHours,
      targetDeg,
      (t) => unwrapAngle(angleAtUtc(t), currentAngle)
    );

    const rounded = formatRoundedLocalHHMM(endUtcMs, timeZone);
    const paksha = getPaksha ? getPaksha(idx0) : undefined;
    transitions.push({
      index: idx0 + 1,
      label: getLabel(idx0),
      ...(paksha ? { paksha } : {}),
      startsAtUtc: cursorUtcMs === sunriseUtcMs ? null : new Date(cursorUtcMs).toISOString(),
      endsAtUtc: new Date(endUtcMs).toISOString(),
      endsAtLocalHHMM: rounded.localHHMM,
      endsOnNextLocalDate: rounded.localDate !== dateLocal
    });

    if (endUtcMs >= nextSunriseUtcMs) {
      break;
    }
    cursorUtcMs = endUtcMs;
  }

  const primary = transitions[0];
  if (!primary) {
    throw new Error('Failed to compute primary Panchangam limb at sunrise');
  }

  return {
    index: primary.index,
    label: primary.label,
    ...(primary.paksha ? { paksha: primary.paksha } : {}),
    endsAtUtc: primary.endsAtUtc,
    endsAtLocalHHMM: primary.endsAtLocalHHMM,
    endsOnNextLocalDate: primary.endsOnNextLocalDate,
    transitions
  };
}

export class AstronomyEngineDrikProvider implements PanjangamProvider {
  public readonly engineName = ENGINE_NAME;
  public readonly engineVersion = ENGINE_VERSION;
  public readonly ephemerisVersion = EPHEMERIS_VERSION;
  public readonly supportedProfile = DEFAULT_CALCULATION_PROFILE;

  public async calculate(input: PanjangamCalculationInput): Promise<PanjangamCalculationPayload> {
    if (input.calculationProfile !== this.supportedProfile) {
      throw new Error(
        `Unsupported calculation profile "${input.calculationProfile}". Supported: ${this.supportedProfile}`
      );
    }

    const { weekdayIndex } = parseLocalDateParts(input.dateLocal);
    const nextDateLocal = addDaysToIsoDate(input.dateLocal, 1);

    const dayStartUtc = localMidnightUtcMs(input.dateLocal, input.timezone);
    const nextDayStartUtc = localMidnightUtcMs(nextDateLocal, input.timezone);

    // Approved Phase 0B convention: sea-level (0 m) standard upper-limb refraction (-0.833°)
    // matches USNO and DrikPanchang sunrise/sunset definitions cleanly.
    const observer = new Astronomy.Observer(input.latitude, input.longitude, 0);

    const riseTime = Astronomy.SearchRiseSet(Astronomy.Body.Sun, observer, +1, new Date(dayStartUtc), 1);
    const setTime = Astronomy.SearchRiseSet(Astronomy.Body.Sun, observer, -1, new Date(dayStartUtc), 1);
    const nextRiseTime = Astronomy.SearchRiseSet(
      Astronomy.Body.Sun,
      observer,
      +1,
      new Date(nextDayStartUtc),
      1
    );

    if (!riseTime || !setTime || !nextRiseTime) {
      throw new Error(
        `Unable to resolve solar rise/set for ${input.dateLocal} at (${input.latitude}, ${input.longitude})`
      );
    }

    const sunriseUtcMs = riseTime.date.getTime();
    const sunsetUtcMs = setTime.date.getTime();
    const nextSunriseUtcMs = nextRiseTime.date.getTime();

    if (sunsetUtcMs <= sunriseUtcMs || nextSunriseUtcMs <= sunsetUtcMs) {
      throw new Error(
        `Invalid solar progression for ${input.dateLocal}: sunrise=${sunriseUtcMs}, sunset=${sunsetUtcMs}, nextSunrise=${nextSunriseUtcMs}`
      );
    }

    const ayanamsaAtSunrise = computeIaeTrueLahiriAyanamsaDeg(sunriseUtcMs);

    const elongationAtUtc = (utcMs: number): number => apparentEclipticLongitudes(utcMs).elongation;
    const moonSidAtUtc = (utcMs: number): number => {
      const p = apparentEclipticLongitudes(utcMs);
      return norm360(p.moonLon - computeIaeTrueLahiriAyanamsaDeg(utcMs));
    };
    const yogaSumAtUtc = (utcMs: number): number => {
      const p = apparentEclipticLongitudes(utcMs);
      const ay = computeIaeTrueLahiriAyanamsaDeg(utcMs);
      return norm360(norm360(p.sunLon - ay) + norm360(p.moonLon - ay));
    };

    const tithi = computeLimbTransitions({
      sunriseUtcMs,
      nextSunriseUtcMs,
      dateLocal: input.dateLocal,
      timeZone: input.timezone,
      stepDegrees: 12,
      count: 30,
      maxStepHours: 36,
      angleAtUtc: elongationAtUtc,
      getLabel: (idx0) => {
        const label = TITHI_LABELS[idx0];
        if (!label) throw new Error(`Invalid Tithi index: ${idx0}`);
        return label;
      },
      getPaksha: getTithiPaksha
    });

    const nakshatra = computeLimbTransitions({
      sunriseUtcMs,
      nextSunriseUtcMs,
      dateLocal: input.dateLocal,
      timeZone: input.timezone,
      stepDegrees: 360 / 27,
      count: 27,
      maxStepHours: 36,
      angleAtUtc: moonSidAtUtc,
      getLabel: (idx0) => {
        const label = NAKSHATRA_LABELS[idx0];
        if (!label) throw new Error(`Invalid Nakshatra index: ${idx0}`);
        return label;
      }
    });

    const yoga = computeLimbTransitions({
      sunriseUtcMs,
      nextSunriseUtcMs,
      dateLocal: input.dateLocal,
      timeZone: input.timezone,
      stepDegrees: 360 / 27,
      count: 27,
      maxStepHours: 36,
      angleAtUtc: yogaSumAtUtc,
      getLabel: (idx0) => {
        const label = YOGA_LABELS[idx0];
        if (!label) throw new Error(`Invalid Yoga index: ${idx0}`);
        return label;
      }
    });

    const karana = computeLimbTransitions({
      sunriseUtcMs,
      nextSunriseUtcMs,
      dateLocal: input.dateLocal,
      timeZone: input.timezone,
      stepDegrees: 6,
      count: 60,
      maxStepHours: 24,
      angleAtUtc: elongationAtUtc,
      getLabel: getKaranaLabel
    });

    const varaDef = VARA_DEFINITIONS[weekdayIndex];
    const rahuSeg = RAHU_SEGMENTS[weekdayIndex];
    const yamaSeg = YAMAGANDAM_SEGMENTS[weekdayIndex];
    const gulikaiSeg = GULIKAI_SEGMENTS[weekdayIndex];

    if (!varaDef || !rahuSeg || !yamaSeg || !gulikaiSeg) {
      throw new Error(`Invalid weekday index: ${weekdayIndex}`);
    }

    const sunriseFormatted = formatUtcInTimezone(sunriseUtcMs, input.timezone);
    const sunsetFormatted = formatUtcInTimezone(sunsetUtcMs, input.timezone);

    return {
      schemaVersion: 1,
      dateLocal: input.dateLocal,
      timezone: input.timezone,
      calculationProfile: this.supportedProfile,
      ayanamsa: {
        name: 'IAE True Lahiri',
        degreesAtSunrise: Number(ayanamsaAtSunrise.toFixed(6))
      },
      horizonConvention: 'SEA_LEVEL_UPPER_LIMB_STANDARD_REFRACTION',
      vara: {
        index: weekdayIndex,
        label: varaDef.label,
        sanskrit: varaDef.sanskrit
      },
      sunrise: {
        utc: new Date(sunriseUtcMs).toISOString(),
        localHHMM: formatRoundedLocalHHMM(sunriseUtcMs, input.timezone).localHHMM,
        localDateTime: sunriseFormatted.localDateTime
      },
      sunset: {
        utc: new Date(sunsetUtcMs).toISOString(),
        localHHMM: formatRoundedLocalHHMM(sunsetUtcMs, input.timezone).localHHMM,
        localDateTime: sunsetFormatted.localDateTime
      },
      nextSunriseUtc: new Date(nextSunriseUtcMs).toISOString(),
      tithi,
      nakshatra,
      yoga,
      karana,
      timings: {
        rahuKalam: computeDaylightWindow(sunriseUtcMs, sunsetUtcMs, rahuSeg, input.timezone),
        yamagandam: computeDaylightWindow(sunriseUtcMs, sunsetUtcMs, yamaSeg, input.timezone),
        gulikai: computeDaylightWindow(sunriseUtcMs, sunsetUtcMs, gulikaiSeg, input.timezone)
      },
      provenance: {
        engineName: this.engineName,
        engineVersion: this.engineVersion,
        ephemerisVersion: this.ephemerisVersion,
        calculatedAtUtc: new Date().toISOString()
      },
      deferredFieldsNotice: [...DEFERRED_PANJANGAM_FEATURES]
    };
  }
}

export const defaultPanjangamProvider = new AstronomyEngineDrikProvider();
