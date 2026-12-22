import type { BilingualLabel } from './types';

export interface VaraDefinition {
  label: BilingualLabel;
  sanskrit: string;
}

export const PAKSHA_LABELS: Record<'SHUKLA' | 'KRISHNA', BilingualLabel> = {
  SHUKLA: { en: 'Shukla Paksha', ta: 'வளர்பிறை' },
  KRISHNA: { en: 'Krishna Paksha', ta: 'தேய்பிறை' }
};

export const VARA_DEFINITIONS: readonly VaraDefinition[] = [
  { label: { en: 'Sunday', ta: 'ஞாயிறு' }, sanskrit: 'Ravivara' },
  { label: { en: 'Monday', ta: 'திங்கள்' }, sanskrit: 'Somavara' },
  { label: { en: 'Tuesday', ta: 'செவ்வாய்' }, sanskrit: 'Mangalavara' },
  { label: { en: 'Wednesday', ta: 'புதன்' }, sanskrit: 'Budhavara' },
  { label: { en: 'Thursday', ta: 'வியாழன்' }, sanskrit: 'Guruvara' },
  { label: { en: 'Friday', ta: 'வெள்ளி' }, sanskrit: 'Shukravara' },
  { label: { en: 'Saturday', ta: 'சனி' }, sanskrit: 'Shanivara' }
] as const;

export const TITHI_LABELS: readonly BilingualLabel[] = [
  { en: 'Shukla Pratipada', ta: 'வளர்பிறை பிரதமை' },
  { en: 'Shukla Dwitiya', ta: 'வளர்பிறை துவிதியை' },
  { en: 'Shukla Tritiya', ta: 'வளர்பிறை திருதியை' },
  { en: 'Shukla Chaturthi', ta: 'வளர்பிறை சதுர்த்தி' },
  { en: 'Shukla Panchami', ta: 'வளர்பிறை பஞ்சமி' },
  { en: 'Shukla Shashthi', ta: 'வளர்பிறை சஷ்டி' },
  { en: 'Shukla Saptami', ta: 'வளர்பிறை சப்தமி' },
  { en: 'Shukla Ashtami', ta: 'வளர்பிறை அஷ்டமி' },
  { en: 'Shukla Navami', ta: 'வளர்பிறை நவமி' },
  { en: 'Shukla Dashami', ta: 'வளர்பிறை தசமி' },
  { en: 'Shukla Ekadashi', ta: 'வளர்பிறை ஏகாதசி' },
  { en: 'Shukla Dwadashi', ta: 'வளர்பிறை துவாதசி' },
  { en: 'Shukla Trayodashi', ta: 'வளர்பிறை திரயோதசி' },
  { en: 'Shukla Chaturdashi', ta: 'வளர்பிறை சதுர்தசி' },
  { en: 'Purnima', ta: 'பௌர்ணமி' },
  { en: 'Krishna Pratipada', ta: 'தேய்பிறை பிரதமை' },
  { en: 'Krishna Dwitiya', ta: 'தேய்பிறை துவிதியை' },
  { en: 'Krishna Tritiya', ta: 'தேய்பிறை திருதியை' },
  { en: 'Krishna Chaturthi', ta: 'தேய்பிறை சதுர்த்தி' },
  { en: 'Krishna Panchami', ta: 'தேய்பிறை பஞ்சமி' },
  { en: 'Krishna Shashthi', ta: 'தேய்பிறை சஷ்டி' },
  { en: 'Krishna Saptami', ta: 'தேய்பிறை சப்தமி' },
  { en: 'Krishna Ashtami', ta: 'தேய்பிறை அஷ்டமி' },
  { en: 'Krishna Navami', ta: 'தேய்பிறை நவமி' },
  { en: 'Krishna Dashami', ta: 'தேய்பிறை தசமி' },
  { en: 'Krishna Ekadashi', ta: 'தேய்பிறை ஏகாதசி' },
  { en: 'Krishna Dwadashi', ta: 'தேய்பிறை துவாதசி' },
  { en: 'Krishna Trayodashi', ta: 'தேய்பிறை திரயோதசி' },
  { en: 'Krishna Chaturdashi', ta: 'தேய்பிறை சதுர்தசி' },
  { en: 'Amavasya', ta: 'அமாவாசை' }
] as const;

export const NAKSHATRA_LABELS: readonly BilingualLabel[] = [
  { en: 'Ashwini', ta: 'அசுவினி' },
  { en: 'Bharani', ta: 'பரணி' },
  { en: 'Krittika', ta: 'கார்த்திகை' },
  { en: 'Rohini', ta: 'ரோகிணி' },
  { en: 'Mrigashira', ta: 'மிருகசீரிஷம்' },
  { en: 'Ardra', ta: 'திருவாதிரை' },
  { en: 'Punarvasu', ta: 'புனர்பூசம்' },
  { en: 'Pushya', ta: 'பூசம்' },
  { en: 'Ashlesha', ta: 'ஆயில்யம்' },
  { en: 'Magha', ta: 'மகம்' },
  { en: 'Purva Phalguni', ta: 'பூரம்' },
  { en: 'Uttara Phalguni', ta: 'உத்திரம்' },
  { en: 'Hasta', ta: 'அஸ்தம்' },
  { en: 'Chitra', ta: 'சித்திரை' },
  { en: 'Swati', ta: 'சுவாதி' },
  { en: 'Vishakha', ta: 'விசாகம்' },
  { en: 'Anuradha', ta: 'அனுஷம்' },
  { en: 'Jyeshtha', ta: 'கேட்டை' },
  { en: 'Mula', ta: 'மூலம்' },
  { en: 'Purva Ashadha', ta: 'பூராடம்' },
  { en: 'Uttara Ashadha', ta: 'உத்திராடம்' },
  { en: 'Shravana', ta: 'திருவோணம்' },
  { en: 'Dhanishta', ta: 'அவிட்டம்' },
  { en: 'Shatabhisha', ta: 'சதயம்' },
  { en: 'Purva Bhadrapada', ta: 'பூரட்டாதி' },
  { en: 'Uttara Bhadrapada', ta: 'உத்திரட்டாதி' },
  { en: 'Revati', ta: 'ரேவதி' }
] as const;

export const YOGA_LABELS: readonly BilingualLabel[] = [
  { en: 'Vishkambha', ta: 'விஷ்கம்பம்' },
  { en: 'Priti', ta: 'பிரீதி' },
  { en: 'Ayushman', ta: 'ஆயுஷ்மான்' },
  { en: 'Saubhagya', ta: 'சௌபாக்கியம்' },
  { en: 'Shobhana', ta: 'சோபனம்' },
  { en: 'Atiganda', ta: 'அதிகண்டம்' },
  { en: 'Sukarma', ta: 'சுகர்மம்' },
  { en: 'Dhriti', ta: 'திருதி' },
  { en: 'Shula', ta: 'சூலம்' },
  { en: 'Ganda', ta: 'கண்டம்' },
  { en: 'Vriddhi', ta: 'விருத்தி' },
  { en: 'Dhruva', ta: 'துருவம்' },
  { en: 'Vyaghata', ta: 'வியாகாதம்' },
  { en: 'Harshana', ta: 'ஹர்ஷணம்' },
  { en: 'Vajra', ta: 'வஜ்ரம்' },
  { en: 'Siddhi', ta: 'சித்தி' },
  { en: 'Vyatipata', ta: 'வியதீபாதம்' },
  { en: 'Variyan', ta: 'வரியான்' },
  { en: 'Parigha', ta: 'பரிகம்' },
  { en: 'Shiva', ta: 'சிவம்' },
  { en: 'Siddha', ta: 'சித்தம்' },
  { en: 'Sadhya', ta: 'சாத்தியம்' },
  { en: 'Shubha', ta: 'சுபம்' },
  { en: 'Shukla', ta: 'சுக்லம்' },
  { en: 'Brahma', ta: 'பிரம்மம்' },
  { en: 'Indra', ta: 'இந்திரம்' },
  { en: 'Vaidhriti', ta: 'வைதிருதி' }
] as const;

const MOVABLE_KARANA_LABELS: readonly BilingualLabel[] = [
  { en: 'Bava', ta: 'பவம்' },
  { en: 'Balava', ta: 'பாலவம்' },
  { en: 'Kaulava', ta: 'கௌலவம்' },
  { en: 'Taitila', ta: 'தைதுலம்' },
  { en: 'Garaja', ta: 'கரசை' },
  { en: 'Vanija', ta: 'வணிசை' },
  { en: 'Vishti (Bhadra)', ta: 'பத்திரை (விஷ்டி)' }
] as const;

const FIXED_KARANA_MAP: Record<number, BilingualLabel> = {
  0: { en: 'Kimstughna', ta: 'கிம்ஸ்துக்னம்' },
  57: { en: 'Shakuni', ta: 'சகுனி' },
  58: { en: 'Chatushpada', ta: 'சதுஷ்பாதம்' },
  59: { en: 'Nagava', ta: 'நாகவம்' }
};

export function getKaranaLabel(index0: number): BilingualLabel {
  const idx = ((index0 % 60) + 60) % 60;
  const fixed = FIXED_KARANA_MAP[idx];
  if (fixed) return fixed;
  const movable = MOVABLE_KARANA_LABELS[(idx - 1) % 7];
  if (!movable) {
    throw new Error(`Invalid Karana index: ${index0}`);
  }
  return movable;
}

export function getTithiPaksha(index0: number): BilingualLabel {
  const idx = ((index0 % 30) + 30) % 30;
  return idx < 15 ? PAKSHA_LABELS.SHUKLA : PAKSHA_LABELS.KRISHNA;
}
