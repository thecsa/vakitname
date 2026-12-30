export type Language = 'tr' | 'en';
export type TimeFormat = '24h' | '12h';
export type ThemeMode = 'light' | 'dark';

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
