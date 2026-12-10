import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ARIRANG_ROUNDS } from './data/arirangRounds';
import { FlashcardItem, PlayerSettings, RoomEvent, ThemeMode } from './types/curriculum';
import { ensureAnonymousSession, isSupabaseConfigured, supabase } from './lib/supabase';
import { playCardSequence, stopAllAudio } from './utils/audioPlayer';

const THEME_STYLES: Record<
  ThemeMode,
  {
    bg: string;
    bgGradient: string;
    card: string;
    sub: string;
    text: string;
    muted: string;
    accent: string;
    accentSoft: string;
    border: string;
    shadow: string;
    banner: string;
    bannerOverlay: string;
  }
> = {
  sepia: {
    bg: '#F4ECD8',
    bgGradient: 'radial-gradient(circle at top right, #FAF3E3 0%, #EFE2C6 100%)',
    card: 'rgba(252, 245, 229, 0.94)',
    sub: '#EDE0C8',
    text: '#3A2C1C',
    muted: '#7D6852',
    accent: '#4E7A58',
    accentSoft: 'rgba(78, 122, 88, 0.14)',
    border: '#D6C6A5',
    shadow: '0 14px 36px rgba(67, 52, 34, 0.08)',
    banner: '/images/arirang-banner-sepia.jpg',
    bannerOverlay: 'linear-gradient(90deg, rgba(44, 33, 20, 0.80) 0%, rgba(44, 33, 20, 0.35) 62%, rgba(44, 33, 20, 0.12) 100%)',
  },
  dark: {
    bg: '#0E1018',
    bgGradient: 'radial-gradient(circle at top right, #1C1F33 0%, #0B0D14 100%)',
    card: 'rgba(24, 27, 40, 0.94)',
    sub: '#23273A',
    text: '#F3F4F8',
    muted: '#9CA3AF',
    accent: '#8B5CF6',
    accentSoft: 'rgba(139, 92, 246, 0.18)',
    border: '#31364F',
    shadow: '0 16px 40px rgba(0, 0, 0, 0.42)',
    banner: '/images/arirang-banner-dark.jpg',
    bannerOverlay: 'linear-gradient(90deg, rgba(14, 16, 24, 0.86) 0%, rgba(14, 16, 24, 0.42) 65%, rgba(14, 16, 24, 0.15) 100%)',
  },
  light: {
    bg: '#F3F6F4',
    bgGradient: 'radial-gradient(circle at top right, #FFFFFF 0%, #E7EFEA 100%)',
    card: 'rgba(255, 255, 255, 0.96)',
    sub: '#F1F5F3',
    text: '#16211C',
    muted: '#5C6B64',
    accent: '#2F6F4E',
    accentSoft: 'rgba(47, 111, 78, 0.12)',
    border: '#D5E0DA',
    shadow: '0 14px 34px rgba(22, 33, 28, 0.07)',
    banner: '/images/arirang-banner-light.jpg',
    bannerOverlay: 'linear-gradient(90deg, rgba(18, 34, 26, 0.80) 0%, rgba(18, 34, 26, 0.35) 62%, rgba(18, 34, 26, 0.12) 100%)',
  },
};

const ROUND_TRACK_TAGS: Record<number, string> = {
  1: 'Body to Body · Core Actions',
  2: 'Hooligan · Rhythm & Gathering',
  3: 'Aliens · Perspective & Etiquette',
  4: 'FYA · Energy & Expression',
  5: '2.0 · Senses & Seasons',
  6: 'ARIRANG · Motion & Momentum',
  7: 'ARIRANG · Mind & Renewal',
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
      setStatusMessage(`Played studio TTS (${activeCard.id}_ko.mp3)`);
    } else if (source === 'speech') {
      setStatusMessage('Played via browser Korean speech synthesis');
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
    const msg = `Practicing ${currentRound.title} · "${activeCard.targetWord}" (${activeCard.englishMeaning})`;
    if (supabase && userId) {
      await supabase.from('study_room_events').insert({
        user_id: userId,
        display_name: 'ARMY Learner',
        event_type: 'round_progress',
        round_number: currentRound.roundNumber,
        message: msg,
      });
      setStatusMessage('Broadcasted to Live Study Room!');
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
  const masteryPct = Math.round((masteredCount / 35) * 100);

  return (
    <div
      style={{
        minHeight: '100vh',
        background: palette.bgGradient,
        color: palette.text,
        padding: '20px 16px 36px',
      }}
    >
      <div style={{ maxWidth: 760, margin: '0 auto' }}>
        {/* Top Brand Header */}
        <header
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 14,
            marginBottom: 16,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <img
              src="/images/arirang-emblem.jpg"
              alt="KPOPLearn ARIRANG Emblem"
              style={{
                width: 54,
                height: 54,
                borderRadius: 16,
                objectFit: 'cover',
                border: `2px solid ${palette.border}`,
                boxShadow: palette.shadow,
              }}
            />
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <h1 style={{ margin: 0, fontSize: 22, fontWeight: 800, letterSpacing: '-0.02em' }}>
                  KPOPLearn · ARIRANG
                </h1>
                <span
                  style={{
                    fontSize: 11,
                    fontWeight: 700,
                    padding: '3px 8px',
                    borderRadius: 999,
                    backgroundColor: palette.accentSoft,
                    color: palette.accent,
                  }}
                >
                  BTS Edition
                </span>
              </div>
              <p
                style={{
                  margin: '4px 0 0',
                  color: palette.muted,
                  fontSize: 13,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                }}
              >
                <span className="kl-pulse-dot" />
                <span>
                  {isSupabaseConfigured ? `Supabase Live · ${onlineUsers} online` : 'Static Asset + Speech Ready'}
                </span>
                <span>·</span>
                <span>
                  Mastered <strong>{masteredCount}/35</strong> ({masteryPct}%)
                </span>
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 6 }}>
            {(['light', 'sepia', 'dark'] as ThemeMode[]).map((mode) => (
              <button
                key={mode}
                className="kl-btn"
                onClick={() => setSettings((s) => ({ ...s, theme: mode }))}
                style={{
                  padding: '6px 12px',
                  borderRadius: 10,
                  border: `1px solid ${palette.border}`,
                  backgroundColor: settings.theme === mode ? palette.accent : palette.card,
                  color: settings.theme === mode ? '#FFFFFF' : palette.text,
                  cursor: 'pointer',
                  fontSize: 12,
                  fontWeight: 600,
                  textTransform: 'capitalize',
                }}
              >
                {mode}
              </button>
            ))}
          </div>
        </header>

        {/* Hero Visual Banner */}
        <div
          style={{
            position: 'relative',
            borderRadius: 20,
            overflow: 'hidden',
            height: 138,
            marginBottom: 16,
            border: `1px solid ${palette.border}`,
            boxShadow: palette.shadow,
          }}
        >
          <img
            src={palette.banner}
            alt="ARIRANG Rapid Rounds Illustration"
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              display: 'block',
            }}
          />
          <div
            style={{
              position: 'absolute',
              inset: 0,
              background: palette.bannerOverlay,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '0 22px',
              color: '#FFFFFF',
            }}
          >
            <div>
              <div
                style={{
                  fontSize: 11,
                  fontWeight: 700,
                  letterSpacing: '0.08em',
                  textTransform: 'uppercase',
                  opacity: 0.9,
                }}
              >
                {ROUND_TRACK_TAGS[selectedRoundNum] ?? 'ARIRANG Rapid Rounds'}
              </div>
              <div style={{ fontSize: 19, fontWeight: 700, marginTop: 4 }}>
                Master 35 Korean Root Words Through Micro-Sentences
              </div>
              <div style={{ fontSize: 12, opacity: 0.85, marginTop: 4 }}>
                Native studio TTS · Voice shadowing · Live peer study room
              </div>
            </div>
            <img
              src="/images/arirang-badge-knot.jpg"
              alt="Korean Maedeup Medallion"
              style={{
                width: 64,
                height: 64,
                borderRadius: 999,
                objectFit: 'cover',
                border: '2px solid rgba(255,255,255,0.45)',
                flexShrink: 0,
              }}
            />
          </div>
        </div>

        {/* Overall Mastery Progress Bar */}
        <div
          style={{
            height: 6,
            borderRadius: 999,
            backgroundColor: palette.sub,
            overflow: 'hidden',
            marginBottom: 14,
            border: `1px solid ${palette.border}`,
          }}
        >
          <div
            style={{
              width: `${Math.max(4, masteryPct)}%`,
              height: '100%',
              backgroundColor: palette.accent,
              transition: 'width 0.3s ease',
            }}
          />
        </div>

        {/* Round Selector Pills */}
        <div style={{ display: 'flex', gap: 8, overflowX: 'auto', paddingBottom: 8, marginBottom: 12 }}>
          {ARIRANG_ROUNDS.map((round) => {
            const active = round.roundNumber === selectedRoundNum;
            const roundDoneCount = round.cards.filter((c) => masteredIds[c.id]).length;
            return (
              <button
                key={round.id}
                className="kl-btn"
                onClick={() => setSelectedRoundNum(round.roundNumber)}
                style={{
                  padding: '8px 14px',
                  borderRadius: 999,
                  border: `1px solid ${active ? palette.accent : palette.border}`,
                  backgroundColor: active ? palette.accent : palette.card,
                  color: active ? '#FFFFFF' : palette.text,
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                  fontSize: 13,
                  fontWeight: 700,
                }}
              >
                Round {round.roundNumber} ({roundDoneCount}/5)
              </button>
            );
          })}
        </div>

        {/* Filter Input */}
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search Korean word, romanization, or English meaning in this round..."
          style={{
            width: '100%',
            padding: '11px 14px',
            borderRadius: 12,
            border: `1px solid ${palette.border}`,
            backgroundColor: palette.card,
            color: palette.text,
            marginBottom: 16,
            fontSize: 14,
            outline: 'none',
          }}
        />

        {/* Active Flashcard */}
        {activeCard && (
          <section
            className="kl-card"
            style={{
              backgroundColor: palette.card,
              border: `1px solid ${palette.border}`,
              borderRadius: 22,
              padding: 24,
              marginBottom: 16,
              boxShadow: palette.shadow,
              backdropFilter: 'blur(8px)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span
                  style={{
                    fontSize: 12,
                    fontWeight: 700,
                    padding: '4px 10px',
                    borderRadius: 999,
                    backgroundColor: palette.sub,
                    color: palette.muted,
                  }}
                >
                  {currentRound.title} · Card {cardIndex + 1} of {visibleCards.length}
                </span>
                <div style={{ display: 'flex', gap: 4 }}>
                  {visibleCards.map((c, i) => (
                    <span
                      key={c.id}
                      style={{
                        width: i === cardIndex ? 16 : 6,
                        height: 6,
                        borderRadius: 999,
                        backgroundColor:
                          i === cardIndex
                            ? palette.accent
                            : masteredIds[c.id]
                            ? '#22c55e'
                            : palette.border,
                        transition: 'all 0.2s ease',
                      }}
                    />
                  ))}
                </div>
              </div>

              <button
                className="kl-btn"
                onClick={() => handleToggleMastered(activeCard)}
                style={{
                  padding: '6px 14px',
                  borderRadius: 10,
                  border: `1px solid ${masteredIds[activeCard.id] ? palette.accent : palette.border}`,
                  backgroundColor: masteredIds[activeCard.id] ? palette.accent : palette.sub,
                  color: masteredIds[activeCard.id] ? '#FFFFFF' : palette.text,
                  cursor: 'pointer',
                  fontSize: 12,
                  fontWeight: 700,
                }}
              >
                {masteredIds[activeCard.id] ? 'Mastered ✓' : 'Mark Mastered'}
              </button>
            </div>

            <div style={{ textAlign: 'center', padding: '14px 0 8px' }}>
              <div style={{ fontSize: 46, fontWeight: 800, letterSpacing: '-0.02em', lineHeight: 1.15 }}>
                {activeCard.targetWord}
              </div>
              {settings.showRomanization && (
                <div style={{ fontSize: 16, fontWeight: 600, color: palette.accent, marginTop: 6 }}>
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
                  marginTop: 22,
                  padding: '18px 20px',
                  borderRadius: 16,
                  backgroundColor: palette.sub,
                  border: `1px solid ${palette.border}`,
                }}
              >
                <div style={{ fontSize: 23, fontWeight: 700, lineHeight: 1.4 }}>
                  {activeCard.koreanSentence}
                </div>
                {settings.showRomanization && (
                  <div style={{ fontSize: 14, color: palette.muted, marginTop: 8 }}>
                    {activeCard.sentenceRomanization}
                  </div>
                )}
                {settings.showEnglish && (
                  <div style={{ fontSize: 15, fontWeight: 500, marginTop: 8 }}>
                    {activeCard.englishTranslation}
                  </div>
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
                marginTop: 22,
              }}
            >
              <button
                className="kl-btn"
                onClick={goPrev}
                style={{
                  padding: '11px 16px',
                  borderRadius: 12,
                  border: `1px solid ${palette.border}`,
                  backgroundColor: palette.sub,
                  color: palette.text,
                  cursor: 'pointer',
                  fontWeight: 600,
                }}
              >
                ← Prev
              </button>

              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
                <button
                  className="kl-btn"
                  onClick={handlePlay}
                  style={{
                    padding: '12px 22px',
                    borderRadius: 12,
                    border: 'none',
                    backgroundColor: palette.accent,
                    color: '#FFFFFF',
                    fontWeight: 700,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 8,
                  }}
                >
                  {isPlaying ? (
                    <>
                      <span style={{ display: 'inline-flex', gap: 2, alignItems: 'center' }}>
                        <span className="kl-wave-bar" />
                        <span className="kl-wave-bar" />
                        <span className="kl-wave-bar" />
                        <span className="kl-wave-bar" />
                      </span>
                      <span>Stop</span>
                    </>
                  ) : (
                    <span>▶ Listen</span>
                  )}
                </button>

                <button
                  className="kl-btn"
                  onClick={handleToggleRecord}
                  style={{
                    padding: '12px 16px',
                    borderRadius: 12,
                    border: `1px solid ${isRecording ? '#E53935' : palette.border}`,
                    backgroundColor: isRecording ? '#E53935' : palette.sub,
                    color: isRecording ? '#FFFFFF' : palette.text,
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  {isRecording ? '■ Stop Mic' : '● Record'}
                </button>

                {recordedBlobUrl && (
                  <button
                    className="kl-btn"
                    onClick={() => new Audio(recordedBlobUrl).play()}
                    style={{
                      padding: '12px 14px',
                      borderRadius: 12,
                      border: `1px solid ${palette.border}`,
                      backgroundColor: palette.sub,
                      color: palette.text,
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    🎧 My Clip
                  </button>
                )}
              </div>

              <button
                className="kl-btn"
                onClick={goNext}
                style={{
                  padding: '11px 16px',
                  borderRadius: 12,
                  border: `1px solid ${palette.border}`,
                  backgroundColor: palette.sub,
                  color: palette.text,
                  cursor: 'pointer',
                  fontWeight: 600,
                }}
              >
                Next →
              </button>
            </div>

            {/* Audio Upload for Current Card */}
            <div
              style={{
                marginTop: 18,
                paddingTop: 14,
                borderTop: `1px solid ${palette.border}`,
                fontSize: 13,
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 8,
              }}
            >
              <label style={{ display: 'inline-block', cursor: 'pointer', color: palette.accent, fontWeight: 700 }}>
                + Upload custom MP3/WAV for "{activeCard.targetWord}"
                <input
                  type="file"
                  accept="audio/*"
                  onChange={handleAudioFileUpload}
                  style={{ display: 'none' }}
                />
              </label>
              {statusMessage && <span style={{ color: palette.muted }}>{statusMessage}</span>}
            </div>
          </section>
        )}

        {/* Settings Strip */}
        <section
          style={{
            backgroundColor: palette.card,
            border: `1px solid ${palette.border}`,
            borderRadius: 16,
            padding: '14px 18px',
            marginBottom: 16,
            display: 'flex',
            flexWrap: 'wrap',
            gap: 16,
            alignItems: 'center',
            fontSize: 13,
            boxShadow: palette.shadow,
          }}
        >
          <label style={{ cursor: 'pointer', fontWeight: 600 }}>
            <input
              type="checkbox"
              checked={settings.showRomanization}
              onChange={(e) => setSettings((s) => ({ ...s, showRomanization: e.target.checked }))}
            />{' '}
            Romanization
          </label>
          <label style={{ cursor: 'pointer', fontWeight: 600 }}>
            <input
              type="checkbox"
              checked={settings.showEnglish}
              onChange={(e) => setSettings((s) => ({ ...s, showEnglish: e.target.checked }))}
            />{' '}
            English
          </label>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 600 }}>
            Speed: <strong>{settings.playbackSpeed.toFixed(1)}x</strong>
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
            className="kl-btn"
            onClick={handleShareRoundEvent}
            style={{
              marginLeft: 'auto',
              padding: '8px 16px',
              borderRadius: 10,
              border: 'none',
              backgroundColor: palette.accent,
              color: '#FFFFFF',
              fontWeight: 700,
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
            borderRadius: 18,
            padding: 18,
            fontSize: 13,
            boxShadow: palette.shadow,
            display: 'flex',
            gap: 16,
            alignItems: 'flex-start',
          }}
        >
          <img
            src="/images/arirang-badge-study.jpg"
            alt="Study Session Illustration"
            style={{
              width: 64,
              height: 64,
              borderRadius: 14,
              objectFit: 'cover',
              border: `1px solid ${palette.border}`,
              flexShrink: 0,
            }}
          />
          <div style={{ flex: 1 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <strong style={{ fontSize: 15 }}>Live Study Room</strong>
              <span style={{ fontSize: 12, color: palette.muted }}>{onlineUsers} active learner(s)</span>
            </div>
            <ul style={{ margin: '10px 0 0', paddingLeft: 18 }}>
              {roomEvents.length === 0 ? (
                <li style={{ color: palette.muted }}>
                  No check-ins yet — click <strong>Share Round Check-In</strong> to broadcast your progress!
                </li>
              ) : (
                roomEvents.map((ev) => (
                  <li key={ev.id} style={{ marginBottom: 5 }}>
                    <strong>{ev.display_name}:</strong> {ev.message}
                  </li>
                ))
              )}
            </ul>
          </div>
        </section>
      </div>
    </div>
  );
}
