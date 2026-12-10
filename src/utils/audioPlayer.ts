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

function playAudioUrl(url: string, rate: number): Promise<void> {
  return new Promise((resolve) => {
    const audio = new Audio(url);
    audio.playbackRate = Math.min(2, Math.max(0.5, rate));
    audio.onended = () => resolve();
    audio.onerror = () => resolve();
    audio.play().catch(() => resolve());
  });
}

export async function playCardSequence(params: {
  koreanText: string;
  englishText: string;
  audioKoUrl?: string | null;
  audioEnUrl?: string | null;
  playbackSpeed: number;
  repeatKorean: number;
  repeatEnglish: number;
  shouldCancel: () => boolean;
}): Promise<void> {
  const {
    koreanText,
    englishText,
    audioKoUrl,
    audioEnUrl,
    playbackSpeed,
    repeatKorean,
    repeatEnglish,
    shouldCancel,
  } = params;

  for (let i = 0; i < repeatKorean; i++) {
    if (shouldCancel()) return;
    if (audioKoUrl) {
      await playAudioUrl(audioKoUrl, playbackSpeed);
    } else {
      await speakBrowserText(koreanText, 'ko-KR', playbackSpeed);
    }
  }

  for (let j = 0; j < repeatEnglish; j++) {
    if (shouldCancel()) return;
    if (audioEnUrl) {
      await playAudioUrl(audioEnUrl, playbackSpeed);
    } else {
      await speakBrowserText(englishText, 'en-US', playbackSpeed);
    }
  }
}

export function stopAllAudio(): void {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}
