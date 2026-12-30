import type { CadenceMode } from './caliber';

export type Language = 'tr' | 'en';
export type TimeFormat = '24h' | '12h';
export type ThemeMode = 'light' | 'dark';
export type DayPhase = 'dawn' | 'day' | 'golden' | 'night';
export type ReversoPhase = 'front' | 'opening' | 'back' | 'closing' | 'scrubbing';

export interface QuoteEntry {
  quote: string;
  highlight: string;
  title: string;
  author: string;
  source?: string;
  source_type?: 'tr_original' | 'translated_classic' | 'en_original';
  original_title?: string;
}

export type QuoteDataset = Record<string, QuoteEntry[]>;

export interface ClockSettings {
  lang: Language;
  format: TimeFormat;
  theme: ThemeMode;
}

declare global {
  interface Window {
    __authorClock?: {
      triggerMinuteTransition: () => void;
      probeMinuteRender: (useRollerTransition: boolean) => void;
      setTimeOverride: (hhmm: string | null) => void;
      windCrown: (deltaRad: number) => void;
      setCadence: (mode: CadenceMode) => void;
      getCadence: () => CadenceMode;
      getCaliberSnapshot: () => {
        simTimeMs: number;
        crownAngleRad: number;
        ratchetAngleRad: number;
        barrelAngleRad: number;
        centerAngleRad: number;
        thirdAngleRad: number;
        fourthAngleRad: number;
        escapeAngleRad: number;
        palletAngleRad: number;
        balanceAngleRad: number;
        rollerAngleRad: number;
        entryStoneR: number;
        exitStoneR: number;
        cliquetFlex: number;
        phaseName: string;
        slitGlint: number;
      };
      getState: () => {
        phase: ReversoPhase;
        angleDeg: number;
        theme: ThemeMode;
        lang: Language;
        format: TimeFormat;
        dayPhase: DayPhase;
        webglReady: boolean;
        rollerActive: boolean;
        minuteKey: string;
        reducedMotion: boolean;
      };
    };
  }
}
