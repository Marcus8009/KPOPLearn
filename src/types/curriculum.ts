export type ThemeMode = 'light' | 'sepia' | 'dark';

export interface FlashcardItem {
  id: string;
  roundNumber: number;
  targetWord: string;
  romanization: string;
  englishMeaning: string;
  koreanSentence: string;
  sentenceRomanization: string;
  englishTranslation: string;
  audioKoUrl?: string | null;
  audioEnUrl?: string | null;
}

export interface RapidRound {
  id: string;
  album: string;
  artist: string;
  roundNumber: number;
  title: string;
  cards: FlashcardItem[];
}

export interface PlayerSettings {
  showRomanization: boolean;
  showEnglish: boolean;
  playbackSpeed: number;
  repeatKorean: number;
  repeatEnglish: number;
  theme: ThemeMode;
}

export interface RoomEvent {
  id: number;
  display_name: string;
  event_type: string;
  round_number: number | null;
  message: string;
  created_at: string;
}
