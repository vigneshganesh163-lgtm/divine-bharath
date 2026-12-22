export const DEFAULT_CALCULATION_PROFILE = 'THIRUKANITHA_LAHIRI_V1';

export const DEFERRED_PANJANGAM_FEATURES = [
  'gowri_nalla_neram',
  'traditional_nalla_neram',
  'tamil_solar_month',
  'automatic_festivals'
] as const;

export interface BilingualLabel {
  en: string;
  ta: string;
}

export interface TimeWindow {
  startUtc: string;
  endUtc: string;
  startLocalHHMM: string;
  endLocalHHMM: string;
}

export interface LimbTransition {
  index: number;
  label: BilingualLabel;
  paksha?: BilingualLabel;
  startsAtUtc: string | null;
  endsAtUtc: string;
  endsAtLocalHHMM: string;
  endsOnNextLocalDate: boolean;
}

export interface PanjangamLimb {
  index: number;
  label: BilingualLabel;
  paksha?: BilingualLabel;
  endsAtUtc: string;
  endsAtLocalHHMM: string;
  endsOnNextLocalDate: boolean;
  transitions: LimbTransition[];
}

export interface PanjangamCalculationPayload {
  schemaVersion: 1;
  dateLocal: string;
  timezone: string;
  calculationProfile: string;
  ayanamsa: {
    name: 'IAE True Lahiri';
    degreesAtSunrise: number;
  };
  horizonConvention: 'SEA_LEVEL_UPPER_LIMB_STANDARD_REFRACTION';
  vara: {
    index: number;
    label: BilingualLabel;
    sanskrit: string;
  };
  sunrise: {
    utc: string;
    localHHMM: string;
    localDateTime: string;
  };
  sunset: {
    utc: string;
    localHHMM: string;
    localDateTime: string;
  };
  nextSunriseUtc: string;
  tithi: PanjangamLimb;
  nakshatra: PanjangamLimb;
  yoga: PanjangamLimb;
  karana: PanjangamLimb;
  timings: {
    rahuKalam: TimeWindow;
    yamagandam: TimeWindow;
    gulikai: TimeWindow;
  };
  provenance: {
    engineName: string;
    engineVersion: string;
    ephemerisVersion: string;
    calculatedAtUtc: string;
  };
  deferredFieldsNotice: readonly string[];
}

export interface PanjangamOverridePayload {
  sunriseLocalHHMM?: string;
  sunsetLocalHHMM?: string;
  tithiLabel?: BilingualLabel;
  tithiEndsAtLocalHHMM?: string;
  nakshatraLabel?: BilingualLabel;
  nakshatraEndsAtLocalHHMM?: string;
  yogaLabel?: BilingualLabel;
  yogaEndsAtLocalHHMM?: string;
  karanaLabel?: BilingualLabel;
  karanaEndsAtLocalHHMM?: string;
  rahuKalam?: { startLocalHHMM: string; endLocalHHMM: string };
  yamagandam?: { startLocalHHMM: string; endLocalHHMM: string };
  gulikai?: { startLocalHHMM: string; endLocalHHMM: string };
  editorialNoteEn?: string;
  editorialNoteTa?: string;
}

export interface PanjangamCalculationInput {
  dateLocal: string;
  latitude: number;
  longitude: number;
  timezone: string;
  calculationProfile: string;
}

export interface PanjangamProvider {
  readonly engineName: string;
  readonly engineVersion: string;
  readonly ephemerisVersion: string;
  readonly supportedProfile: string;
  calculate(input: PanjangamCalculationInput): Promise<PanjangamCalculationPayload>;
}
