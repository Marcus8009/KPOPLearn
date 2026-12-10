function speakBrowserText(text: string, lang: 'ko-KR' | 'en-US', rate: number): Promise<void> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      resolve();
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = lang;
    utterance.rate = Math.min(2, Math.max(0.5, rate));
    utterance.onend = () => resolve();
    utterance.onerror = () => resolve();
    window.speechSynthesis.speak(utterance);
  });
}

function tryPlayAudioUrl(url: string, rate: number): Promise<boolean> {
  return new Promise((resolve) => {
    const audio = new Audio(url);
    audio.playbackRate = Math.min(2, Math.max(0.5, rate));
    audio.onended = () => resolve(true);
    audio.onerror = () => resolve(false);
    audio.play().catch(() => resolve(false));
  });
}

export async function playCardSequence(params: {
  cardId: string;
  koreanText: string;
  englishText: string;
  audioKoUrl?: string | null;
  audioEnUrl?: string | null;
  playbackSpeed: number;
  repeatKorean: number;
  repeatEnglish: number;
  shouldCancel: () => boolean;
}): Promise<'mp3' | 'speech' | 'none'> {
  const {
    cardId,
    koreanText,
    englishText,
    audioKoUrl,
    audioEnUrl,
    playbackSpeed,
    repeatKorean,
    repeatEnglish,
    shouldCancel,
  } = params;

  const resolvedKoUrl = audioKoUrl || `/audio/arirang/${cardId}_ko.mp3`;
  const resolvedEnUrl = audioEnUrl || `/audio/arirang/${cardId}_en.mp3`;
  let playedSource: 'mp3' | 'speech' | 'none' = 'none';

  for (let i = 0; i < repeatKorean; i++) {
    if (shouldCancel()) return playedSource;
    const ok = await tryPlayAudioUrl(resolvedKoUrl, playbackSpeed);
    if (ok) {
      playedSource = 'mp3';
    } else {
      await speakBrowserText(koreanText, 'ko-KR', playbackSpeed);
      if (playedSource === 'none') playedSource = 'speech';
    }
  }

  for (let j = 0; j < repeatEnglish; j++) {
    if (shouldCancel()) return playedSource;
    const ok = await tryPlayAudioUrl(resolvedEnUrl, playbackSpeed);
    if (ok) {
      playedSource = 'mp3';
    } else {
      await speakBrowserText(englishText, 'en-US', playbackSpeed);
      if (playedSource === 'none') playedSource = 'speech';
    }
  }

  return playedSource;
}

export function stopAllAudio(): void {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}