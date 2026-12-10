import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ARIRANG_ROUNDS } from './data/arirangRounds';
import { FlashcardItem, PlayerSettings, RoomEvent, ThemeMode } from './types/curriculum';
import { ensureAnonymousSession, isSupabaseConfigured, supabase } from './lib/supabase';
import { playCardSequence, stopAllAudio } from './utils/audioPlayer';

const THEME_STYLES: Record<
  ThemeMode,
  { bg: string; card: string; sub: string; text: string; muted: string; accent: string; border: string }
> = {
  sepia: {
    bg: '#F4ECD8',
    card: '#FCF5E5',
    sub: '#EDE0C8',
    text: '#433422',
    muted: '#8A7560',
    accent: '#6B8F71',
    border: '#D6C6A5',
  },
  dark: {
    bg: '#121212',
    card: '#1E1E1E',
    sub: '#2C2C2E',
    text: '#E0E0E0',
    muted: '#8E8E93',
    accent: '#5A9EFF',
    border: '#38383A',
  },
  light: {
    bg: '#F2F2F7',
    card: '#FFFFFF',
    sub: '#F2F2F7',
    text: '#1A1A1A',
    muted: '#6C6C70',
    accent: '#007AFF',
    border: '#D1D1D6',
  },
};

export default function App() {
  const [selectedRoundNum, setSelectedRoundNum] = useState<number>(1);
  const [cardIndex, setCardIndex] = useState<number>(0);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [masteredIds, setMasteredIds] = useState<Record<string, boolean>>({});
  const [userId, setUserId] = useState<string | null>(null);
  const [roomEvents, setRoomEvents] = useState<RoomEvent[]>([]);
  const [onlineUsers, setOnlineUsers] = useState<number>(1);
  const [customAudioUrls, setCustomAudioUrls] = useState<Record<string, string>>({});
  const [statusMessage, setStatusMessage] = useState<string>('');
  const [isRecording, setIsRecording] = useState<boolean>(false);
  const [recordedBlobUrl, setRecordedBlobUrl] = useState<string | null>(null);

  const [settings, setSettings] = useState<PlayerSettings>({
    showRomanization: true,
    showEnglish: true,
    playbackSpeed: 1.0,
    repeatKorean: 1,
    repeatEnglish: 1,
    theme: 'sepia',
  });

  const cancelPlaybackRef = useRef<boolean>(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const palette = THEME_STYLES[settings.theme];

  const currentRound = useMemo(
    () => ARIRANG_ROUNDS.find((r) => r.roundNumber === selectedRoundNum) ?? ARIRANG_ROUNDS[0],
    [selectedRoundNum]
  );

  const visibleCards: FlashcardItem[] = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return currentRound.cards;
    return currentRound.cards.filter(
      (c) =>
        c.targetWord.toLowerCase().includes(q) ||
        c.romanization.toLowerCase().includes(q) ||
        c.englishMeaning.toLowerCase().includes(q) ||
        c.koreanSentence.toLowerCase().includes(q) ||
        c.englishTranslation.toLowerCase().includes(q)
    );
  }, [currentRound, searchQuery]);

  const activeCard = visibleCards[cardIndex] ?? visibleCards[0] ?? currentRound.cards[0];
  const resolvedKoAudio =
    customAudioUrls[activeCard.id] ??
    activeCard.audioKoUrl ??
    `/audio/arirang/${activeCard.id}_ko.mp3`;

  useEffect(() => {
    setCardIndex(0);
    setRecordedBlobUrl(null);
  }, [selectedRoundNum, searchQuery]);

  useEffect(() => {
    setRecordedBlobUrl(null);
  }, [cardIndex]);

  useEffect(() => {
    let mounted = true;
    (async () => {
      const uid = await ensureAnonymousSession();
      if (!mounted) return;
      setUserId(uid);

      if (supabase) {
        const { data: dbCards } = await supabase
          .from('flashcards')
          .select('id, audio_ko_url')
          .not('audio_ko_url', 'is', null);

        if (mounted && dbCards) {
          const audioMap: Record<string, string> = {};
          for (const row of dbCards) {
            if (row.audio_ko_url) audioMap[row.id] = row.audio_ko_url;
          }
          setCustomAudioUrls((prev) => ({ ...audioMap, ...prev }));
        }

        if (uid) {
          const { data: progressRows } = await supabase
            .from('user_card_progress')
            .select('card_id, mastered')
            .eq('user_id', uid);

          if (mounted && progressRows) {
            const map: Record<string, boolean> = {};
            for (const row of progressRows) {
              if (row.mastered) map[row.card_id] = true;
            }
            setMasteredIds(map);
          }
        }

        const { data: events } = await supabase
          .from('study_room_events')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(5);

        if (mounted && events) {
          setRoomEvents(events);
        }
      }
    })();

    return () => {
      mounted = false;
      cancelPlaybackRef.current = true;
      stopAllAudio();
    };
  }, []);

  useEffect(() => {
    if (!supabase) return;
    const channel = supabase
      .channel('arirang-study-room', {
        config: { presence: { key: userId || 'guest-' + Math.random().toString(36).slice(2, 7) } },
      })
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'study_room_events' },
        (payload) => {
          const nextEvent = payload.new as RoomEvent;
          setRoomEvents((prev) => [nextEvent, ...prev.slice(0, 4)]);
        }
      )
      .on('presence', { event: 'sync' }, () => {
        const state = channel.presenceState();
        setOnlineUsers(Math.max(1, Object.keys(state).length));
      })
      .subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          await channel.track({ round: selectedRoundNum, online_at: new Date().toISOString() });
        }
      });

    return () => {
      supabase?.removeChannel(channel);
    };
  }, [userId, selectedRoundNum]);

  const handlePlay = async () => {
    if (isPlaying) {
      cancelPlaybackRef.current = true;
      stopAllAudio();
      setIsPlaying(false);
      return;
    }

    cancelPlaybackRef.current = false;
    setIsPlaying(true);

    const source = await playCardSequence({
      cardId: activeCard.id,
      koreanText: activeCard.koreanSentence,
      englishText: activeCard.englishTranslation,
      audioKoUrl: resolvedKoAudio,
      audioEnUrl: activeCard.audioEnUrl,
      playbackSpeed: settings.playbackSpeed,
      repeatKorean: settings.repeatKorean,
      repeatEnglish: settings.repeatEnglish,
      shouldCancel: () => cancelPlaybackRef.current,
    });

    if (source === 'mp3') {
      setStatusMessage(`Played static MP3 (${activeCard.id}_ko.mp3)`);
    } else if (source === 'speech') {
      setStatusMessage('Played via browser speech synthesis (no MP3 file found yet)');
    }

    setIsPlaying(false);
  };

  const handleToggleRecord = async () => {
    if (isRecording) {
      mediaRecorderRef.current?.stop();
      setIsRecording(false);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      recordedChunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) recordedChunksRef.current.push(e.data);
      };
      recorder.onstop = async () => {
        const blob = new Blob(recordedChunksRef.current, { type: 'audio/webm' });
        const url = URL.createObjectURL(blob);
        setRecordedBlobUrl(url);
        stream.getTracks().forEach((t) => t.stop());

        if (supabase && userId) {
          const path = `${userId}/${activeCard.id}_${Date.now()}.webm`;
          await supabase.storage.from('user-recordings').upload(path, blob, { upsert: true });
          setStatusMessage('Pronunciation clip saved to Supabase Storage!');
        }
      };
      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
    } catch {
      setStatusMessage('Microphone permission denied or unavailable.');
    }
  };

  const handleToggleMastered = async (card: FlashcardItem) => {
    const nextVal = !masteredIds[card.id];
    setMasteredIds((prev) => ({ ...prev, [card.id]: nextVal }));

    if (supabase && userId) {
      await supabase.from('user_card_progress').upsert({
        user_id: userId,
        card_id: card.id,
        mastered: nextVal,
        review_count: 1,
        updated_at: new Date().toISOString(),
      });
    }
  };

  const handleShareRoundEvent = async () => {
    const msg = `Practicing ${currentRound.title} (${activeCard.targetWord})`;
    if (supabase && userId) {
      await supabase.from('study_room_events').insert({
        user_id: userId,
        display_name: 'ARMY Learner',
        event_type: 'round_progress',
        round_number: currentRound.roundNumber,
        message: msg,
      });
      setStatusMessage('Posted to live study room!');
    } else {
      setRoomEvents((prev) => [
        {
          id: Date.now(),
          display_name: 'You (Local)',
          event_type: 'round_progress',
          round_number: currentRound.roundNumber,
          message: msg,
          created_at: new Date().toISOString(),
        },
        ...prev.slice(0, 4),
      ]);
      setStatusMessage('Logged locally (connect Supabase for live sync).');
    }
  };

  const handleAudioFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const localObjectUrl = URL.createObjectURL(file);
    setCustomAudioUrls((prev) => ({ ...prev, [activeCard.id]: localObjectUrl }));

    if (supabase) {
      const storagePath = `arirang/${activeCard.id}_ko.mp3`;
      const { error } = await supabase.storage
        .from('kpop-audio')
        .upload(storagePath, file, { contentType: file.type || 'audio/mpeg', upsert: true });

      if (!error) {
        const { data } = supabase.storage.from('kpop-audio').getPublicUrl(storagePath);
        setCustomAudioUrls((prev) => ({ ...prev, [activeCard.id]: data.publicUrl }));
        await supabase
          .from('flashcards')
          .update({ audio_ko_url: data.publicUrl })
          .eq('id', activeCard.id);
        setStatusMessage(`Uploaded audio for ${activeCard.targetWord} to Supabase Storage.`);
        return;
      }
    }

    setStatusMessage(`Loaded audio locally for ${activeCard.targetWord}.`);
  };

  const goNext = () => {
    cancelPlaybackRef.current = true;
    stopAllAudio();
    setIsPlaying(false);
    setCardIndex((prev) => (prev + 1) % visibleCards.length);
  };

  const goPrev = () => {
    cancelPlaybackRef.current = true;
    stopAllAudio();
    setIsPlaying(false);
    setCardIndex((prev) => (prev - 1 + visibleCards.length) % visibleCards.length);
  };

  const masteredCount = Object.values(masteredIds).filter(Boolean).length;

  return (
    <div
      style={{
        minHeight: '100vh',
        backgroundColor: palette.bg,
        color: palette.text,
        fontFamily: 'system-ui, -apple-system, sans-serif',
        padding: 16,
      }}
    >
      <div style={{ maxWidth: 720, margin: '0 auto' }}>
        {/* Header */}
        <header
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 12,
            marginBottom: 16,
          }}
        >
          <div>
            <h1 style={{ margin: 0, fontSize: 24 }}>BTS · ARIRANG Korean Rapid Rounds</h1>
            <p style={{ margin: '4px 0 0', color: palette.muted, fontSize: 13 }}>
              {isSupabaseConfigured ? `Supabase Live · ${onlineUsers} online` : 'Static Asset + Speech Ready'} · Mastered {masteredCount}/35
            </p>
          </div>

          <div style={{ display: 'flex', gap: 6 }}>
            {(['light', 'sepia', 'dark'] as ThemeMode[]).map((mode) => (
              <button
                key={mode}
                onClick={() => setSettings((s) => ({ ...s, theme: mode }))}
                style={{
                  padding: '6px 10px',
                  borderRadius: 8,
                  border: `1px solid ${palette.border}`,
                  backgroundColor: settings.theme === mode ? palette.accent : palette.card,
                  color: settings.theme === mode ? '#FFFFFF' : palette.text,
                  cursor: 'pointer',
                  fontSize: 12,
                }}
              >
                {mode}
              </button>
            ))}
          </div>
        </header>

        {/* Round Selector */}
        <div style={{ display: 'flex', gap: 8, overflowX: 'auto', paddingBottom: 8, marginBottom: 12 }}>
          {ARIRANG_ROUNDS.map((round) => {
            const active = round.roundNumber === selectedRoundNum;
            return (
              <button
                key={round.id}
                onClick={() => setSelectedRoundNum(round.roundNumber)}
                style={{
                  padding: '8px 14px',
                  borderRadius: 999,
                  border: `1px solid ${palette.border}`,
                  backgroundColor: active ? palette.accent : palette.card,
                  color: active ? '#FFFFFF' : palette.text,
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                  fontSize: 13,
                  fontWeight: 600,
                }}
              >
                Round {round.roundNumber}
              </button>
            );
          })}
        </div>

        {/* Filter Input */}
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Filter words, romanization, or meaning in this round..."
          style={{
            width: '100%',
            padding: '10px 12px',
            borderRadius: 10,
            border: `1px solid ${palette.border}`,
            backgroundColor: palette.card,
            color: palette.text,
            marginBottom: 16,
            boxSizing: 'border-box',
          }}
        />

        {/* Flashcard */}
        {activeCard && (
          <section
            style={{
              backgroundColor: palette.card,
              border: `1px solid ${palette.border}`,
              borderRadius: 18,
              padding: 24,
              marginBottom: 16,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <span style={{ fontSize: 13, color: palette.muted }}>
                {currentRound.title} · Card {cardIndex + 1} / {visibleCards.length}
              </span>
              <button
                onClick={() => handleToggleMastered(activeCard)}
                style={{
                  padding: '5px 12px',
                  borderRadius: 8,
                  border: `1px solid ${palette.border}`,
                  backgroundColor: masteredIds[activeCard.id] ? palette.accent : palette.sub,
                  color: masteredIds[activeCard.id] ? '#FFFFFF' : palette.text,
                  cursor: 'pointer',
                  fontSize: 12,
                }}
              >
                {masteredIds[activeCard.id] ? 'Mastered ✓' : 'Mark Mastered'}
              </button>
            </div>

            <div style={{ textAlign: 'center', padding: '12px 0' }}>
              <div style={{ fontSize: 40, fontWeight: 700 }}>{activeCard.targetWord}</div>
              {settings.showRomanization && (
                <div style={{ fontSize: 15, color: palette.accent, marginTop: 4 }}>
                  {activeCard.romanization}
                </div>
              )}
              {settings.showEnglish && (
                <div style={{ fontSize: 15, color: palette.muted, marginTop: 4 }}>
                  {activeCard.englishMeaning}
                </div>
              )}

              <div
                style={{
                  marginTop: 20,
                  padding: 16,
                  borderRadius: 12,
                  backgroundColor: palette.sub,
                }}
              >
                <div style={{ fontSize: 22, fontWeight: 600 }}>{activeCard.koreanSentence}</div>
                {settings.showRomanization && (
                  <div style={{ fontSize: 14, color: palette.muted, marginTop: 6 }}>
                    {activeCard.sentenceRomanization}
                  </div>
                )}
                {settings.showEnglish && (
                  <div style={{ fontSize: 15, marginTop: 6 }}>{activeCard.englishTranslation}</div>
                )}
              </div>
            </div>

            {/* Playback, Mic & Navigation Controls */}
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 10,
                marginTop: 20,
              }}
            >
              <button
                onClick={goPrev}
                style={{
                  padding: '10px 16px',
                  borderRadius: 10,
                  border: `1px solid ${palette.border}`,
                  backgroundColor: palette.sub,
                  color: palette.text,
                  cursor: 'pointer',
                }}
              >
                ← Prev
              </button>

              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  onClick={handlePlay}
                  style={{
                    padding: '12px 20px',
                    borderRadius: 12,
                    border: 'none',
                    backgroundColor: palette.accent,
                    color: '#FFFFFF',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  {isPlaying ? 'Stop' : 'Listen'}
                </button>

                <button
                  onClick={handleToggleRecord}
                  style={{
                    padding: '12px 16px',
                    borderRadius: 12,
                    border: `1px solid ${palette.border}`,
                    backgroundColor: isRecording ? '#E53935' : palette.sub,
                    color: isRecording ? '#FFFFFF' : palette.text,
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  {isRecording ? 'Stop Mic' : 'Record'}
                </button>

                {recordedBlobUrl && (
                  <button
                    onClick={() => new Audio(recordedBlobUrl).play()}
                    style={{
                      padding: '12px 14px',
                      borderRadius: 12,
                      border: `1px solid ${palette.border}`,
                      backgroundColor: palette.sub,
                      color: palette.text,
                      cursor: 'pointer',
                    }}
                  >
                    My Clip
                  </button>
                )}
              </div>

              <button
                onClick={goNext}
                style={{
                  padding: '10px 16px',
                  borderRadius: 10,
                  border: `1px solid ${palette.border}`,
                  backgroundColor: palette.sub,
                  color: palette.text,
                  cursor: 'pointer',
                }}
              >
                Next →
              </button>
            </div>

            {/* Audio Upload for Current Card */}
            <div style={{ marginTop: 16, paddingTop: 14, borderTop: `1px solid ${palette.border}`, fontSize: 13 }}>
              <label style={{ display: 'inline-block', cursor: 'pointer', color: palette.accent, fontWeight: 600 }}>
                Upload MP3/WAV for "{activeCard.targetWord}"
                <input
                  type="file"
                  accept="audio/*"
                  onChange={handleAudioFileUpload}
                  style={{ display: 'none' }}
                />
              </label>
              {statusMessage && (
                <div style={{ marginTop: 6, color: palette.muted }}>{statusMessage}</div>
              )}
            </div>
          </section>
        )}

        {/* Settings Strip */}
        <section
          style={{
            backgroundColor: palette.card,
            border: `1px solid ${palette.border}`,
            borderRadius: 14,
            padding: 16,
            marginBottom: 16,
            display: 'flex',
            flexWrap: 'wrap',
            gap: 16,
            alignItems: 'center',
            fontSize: 13,
          }}
        >
          <label>
            <input
              type="checkbox"
              checked={settings.showRomanization}
              onChange={(e) => setSettings((s) => ({ ...s, showRomanization: e.target.checked }))}
            />{' '}
            Romanization
          </label>
          <label>
            <input
              type="checkbox"
              checked={settings.showEnglish}
              onChange={(e) => setSettings((s) => ({ ...s, showEnglish: e.target.checked }))}
            />{' '}
            English
          </label>
          <label>
            Speed: <strong>{settings.playbackSpeed.toFixed(1)}x</strong>{' '}
            <input
              type="range"
              min={0.6}
              max={1.5}
              step={0.1}
              value={settings.playbackSpeed}
              onChange={(e) => setSettings((s) => ({ ...s, playbackSpeed: parseFloat(e.target.value) }))}
            />
          </label>
          <button
            onClick={handleShareRoundEvent}
            style={{
              marginLeft: 'auto',
              padding: '7px 14px',
              borderRadius: 8,
              border: `1px solid ${palette.border}`,
              backgroundColor: palette.sub,
              color: palette.text,
              cursor: 'pointer',
            }}
          >
            Share Round Check-In
          </button>
        </section>

        {/* Live Study Room Feed */}
        <section
          style={{
            backgroundColor: palette.card,
            border: `1px solid ${palette.border}`,
            borderRadius: 14,
            padding: 16,
            fontSize: 13,
          }}
        >
          <strong>Live Study Room</strong>
          <ul style={{ margin: '8px 0 0', paddingLeft: 18 }}>
            {roomEvents.length === 0 ? (
              <li style={{ color: palette.muted }}>No check-ins yet. Click "Share Round Check-In" to test.</li>
            ) : (
              roomEvents.map((ev) => (
                <li key={ev.id} style={{ marginBottom: 4 }}>
                  <strong>{ev.display_name}:</strong> {ev.message}
                </li>
              ))
            )}
          </ul>
        </section>
      </div>
    </div>
  );
}