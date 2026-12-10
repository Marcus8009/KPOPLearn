import { RapidRound, FlashcardItem } from '../types/curriculum';

const RAW_CARDS: Omit<FlashcardItem, 'id'>[] = [
  // Round 1
  { roundNumber: 1, targetWord: '비우다', romanization: 'biuda', englishMeaning: 'to empty / clear out', koreanSentence: '커피 마시기 전에 컵을 비워요.', sentenceRomanization: 'Keopi masigi jeone keobeul biwoyo.', englishTranslation: 'I empty the cup before drinking coffee.' },
  { roundNumber: 1, targetWord: '가깝다', romanization: 'gakkapda', englishMeaning: 'to be close / near', koreanSentence: '지하철역이 회사에서 아주 가까워요.', sentenceRomanization: 'Jihacheolyeogi hoesaeseo aju gakkawoyo.', englishTranslation: 'The subway station is very close to the office.' },
  { roundNumber: 1, targetWord: '손', romanization: 'son', englishMeaning: 'hand', koreanSentence: '손을 씻고 저녁을 먹어요.', sentenceRomanization: 'Soneul ssikgo jeonyeogeul meogeoyo.', englishTranslation: 'I wash my hands and eat dinner.' },
  { roundNumber: 1, targetWord: '밤', romanization: 'bam', englishMeaning: 'night', koreanSentence: '밤에 공원에서 가볍게 걸어요.', sentenceRomanization: 'Bame gongwoneseo gabyeopge georeoyo.', englishTranslation: 'I take a light walk in the park at night.' },
  { roundNumber: 1, targetWord: '마음', romanization: 'maeum', englishMeaning: 'heart / mind / feeling', koreanSentence: '친구의 친절한 마음에 감사해요.', sentenceRomanization: 'Chinguui chinjeolhan maeume gamsahaeyo.', englishTranslation: "I'm thankful for my friend's kind heart." },

  // Round 2
  { roundNumber: 2, targetWord: '넘다', romanization: 'neomda', englishMeaning: 'to cross / go over', koreanSentence: '주말에 작은 다리를 넘었어요.', sentenceRomanization: 'Jumare jageun darireul neomeosseoyo.', englishTranslation: 'I crossed a small bridge on the weekend.' },
  { roundNumber: 2, targetWord: '춤추다', romanization: 'chumchuda', englishMeaning: 'to dance', koreanSentence: '동생이 음악에 맞춰 춤춰요.', sentenceRomanization: 'Dongsaengi eumage matchwo chumchwoyo.', englishTranslation: 'My younger sibling dances to the music.' },
  { roundNumber: 2, targetWord: '모이다', romanization: 'moida', englishMeaning: 'to gather / meet up', koreanSentence: '금요일 저녁에 카페에서 모여요.', sentenceRomanization: 'Geumyoil jeonyeoge kapeeseo moyeoyo.', englishTranslation: 'We meet up at a cafe on Friday evening.' },
  { roundNumber: 2, targetWord: '시간', romanization: 'sigan', englishMeaning: 'time', koreanSentence: '아침에는 시간이 항상 빨라요.', sentenceRomanization: 'Achimeneun sigani hangsang ppallayo.', englishTranslation: 'Time always goes fast in the morning.' },
  { roundNumber: 2, targetWord: '고민하다', romanization: 'gominhada', englishMeaning: 'to worry / think over', koreanSentence: '점심 메뉴를 오래 고민했어요.', sentenceRomanization: 'Jeomsim menyureul orae gominhaesseoyo.', englishTranslation: 'I thought over the lunch menu for a long time.' },

  // Round 3
  { roundNumber: 3, targetWord: '다르다', romanization: 'dareuda', englishMeaning: 'to be different', koreanSentence: '우리 둘은 취향이 많이 달라요.', sentenceRomanization: 'Uri dureun chwihyangi mani dallayo.', englishTranslation: 'Our tastes are quite different.' },
  { roundNumber: 3, targetWord: '배우다', romanization: 'baeuda', englishMeaning: 'to learn', koreanSentence: '퇴근 후에 한국어를 배워요.', sentenceRomanization: 'Toegeun hue hangugeoreul baewoyo.', englishTranslation: 'I learn Korean after getting off work.' },
  { roundNumber: 3, targetWord: '벗다', romanization: 'beotda', englishMeaning: 'to take off (shoes/clothes)', koreanSentence: '현관에서 신발을 바로 벗어요.', sentenceRomanization: 'Hyeongwaneseo sinbareul baro beoseoyo.', englishTranslation: 'I take off my shoes right at the entryway.' },
  { roundNumber: 3, targetWord: '예의', romanization: 'yeui', englishMeaning: 'manners / politeness', koreanSentence: '어른께 예의를 지키는 게 중요해요.', sentenceRomanization: 'Eoreunkke yeuireul jikineun ge jungyohaeyo.', englishTranslation: 'Keeping good manners with elders is important.' },
  { roundNumber: 3, targetWord: '해', romanization: 'hae', englishMeaning: 'sun / year', koreanSentence: '아침 해가 창문으로 들어와요.', sentenceRomanization: 'Achim haega changmuneuro deureowayo.', englishTranslation: 'The morning sun comes in through the window.' },

  // Round 4
  { roundNumber: 4, targetWord: '빠르다', romanization: 'ppareuda', englishMeaning: 'to be fast / quick', koreanSentence: '버스가 생각보다 아주 빨라요.', sentenceRomanization: 'Beoseuga saenggakboda aju ppallayo.', englishTranslation: 'The bus is faster than I expected.' },
  { roundNumber: 4, targetWord: '밤새우다', romanization: 'bamsaeuda', englishMeaning: 'to stay up all night', koreanSentence: '시험 때문에 어제 밤새웠어요.', sentenceRomanization: 'Siheom ttaemune eoje bamsaewosseoyo.', englishTranslation: 'I stayed up all night because of an exam.' },
  { roundNumber: 4, targetWord: '눈', romanization: 'nun', englishMeaning: 'eye / snow', koreanSentence: '눈이 피곤해서 잠시 쉬어요.', sentenceRomanization: 'Nuni pigonhaeseo jamsi swieoyo.', englishTranslation: 'My eyes are tired, so I rest a bit.' },
  { roundNumber: 4, targetWord: '말하다', romanization: 'malhada', englishMeaning: 'to speak / say', koreanSentence: '천천히 또박또박 말해 주세요.', sentenceRomanization: 'Cheoncheonhi ttobaktttobak malhae juseyo.', englishTranslation: 'Please speak slowly and clearly.' },
  { roundNumber: 4, targetWord: '찍다', romanization: 'jjikda', englishMeaning: 'to stamp / take (a photo)', koreanSentence: '여행지에서 예쁜 사진을 찍었어요.', sentenceRomanization: 'Yeohaengjieseo yeppeun sajineul jjigeosseoyo.', englishTranslation: 'I took pretty photos at the travel spot.' },

  // Round 5
  { roundNumber: 5, targetWord: '뜨겁다', romanization: 'tteugeopda', englishMeaning: 'to be hot (temperature)', koreanSentence: '국물이 아직 너무 뜨거워요.', sentenceRomanization: 'Gungmuri ajik neomu tteugeowoyo.', englishTranslation: 'The soup is still too hot.' },
  { roundNumber: 5, targetWord: '무섭다', romanization: 'museopda', englishMeaning: 'to be scary / afraid', koreanSentence: '어두운 골목길이 조금 무서워요.', sentenceRomanization: 'Eoduun golmokgiri jogeum museowoyo.', englishTranslation: 'The dark alley is a little scary.' },
  { roundNumber: 5, targetWord: '겨울', romanization: 'gyeoul', englishMeaning: 'winter', koreanSentence: '겨울에는 따뜻한 코트를 입어요.', sentenceRomanization: 'Gyeoureneun ttatteuthan koteureul ibeoyo.', englishTranslation: 'In winter, I wear a warm coat.' },
  { roundNumber: 5, targetWord: '돌다', romanization: 'dolda', englishMeaning: 'to turn / spin', koreanSentence: '선풍기가 천천히 돌고 있어요.', sentenceRomanization: 'Seonpunggiga cheoncheonhi dolgo isseoyo.', englishTranslation: 'The fan is spinning slowly.' },
  { roundNumber: 5, targetWord: '괴롭다', romanization: 'goeropda', englishMeaning: 'to be distressed / painful', koreanSentence: '감기 때문에 몸이 많이 괴로워요.', sentenceRomanization: 'Gamgi ttaemune momi mani goerowoyo.', englishTranslation: 'My body feels really rough because of a cold.' },

  // Round 6
  { roundNumber: 6, targetWord: '끼어들다', romanization: 'kkieodeulda', englishMeaning: 'to jump in / cut in', koreanSentence: '대화 중간에 자연스럽게 끼어들었어요.', sentenceRomanization: 'Daehwa junggane jayeonseureopge kkieodeureosseoyo.', englishTranslation: 'I naturally jumped into the middle of the conversation.' },
  { roundNumber: 6, targetWord: '뛰어들다', romanization: 'ttwieodeulda', englishMeaning: 'to leap into / dive in', koreanSentence: '새로운 프로젝트에 용기 내어 뛰어들었어요.', sentenceRomanization: 'Saeroun peurojekteue yonggi naeeo ttwieodeureosseoyo.', englishTranslation: 'I bravely dove into a new project.' },
  { roundNumber: 6, targetWord: '쉽다', romanization: 'swipda', englishMeaning: 'to be easy', koreanSentence: '이 요리법은 정말 쉬워요.', sentenceRomanization: 'I yoribeobeun jeongmal swiwoyo.', englishTranslation: 'This recipe is really easy.' },
  { roundNumber: 6, targetWord: '웃기다', romanization: 'utgida', englishMeaning: 'to be funny / laughable', koreanSentence: '그 코미디 영화가 정말 웃겨요.', sentenceRomanization: 'Geu komidi yeonghwaga jeongmal utgyeoyo.', englishTranslation: 'That comedy movie is really funny.' },
  { roundNumber: 6, targetWord: '타다', romanization: 'tada', englishMeaning: 'to ride / burn', koreanSentence: '출근할 때 지하철을 타요.', sentenceRomanization: 'Chulgeunhal ttae jihacheoreul tayo.', englishTranslation: 'I take the subway when commuting.' },

  // Round 7
  { roundNumber: 7, targetWord: '기분', romanization: 'gibun', englishMeaning: 'mood / feeling', koreanSentence: '맑은 하늘을 보니 기분이 좋아요.', sentenceRomanization: 'Malgeun haneureul boni gibuni joayo.', englishTranslation: 'Looking at the clear sky puts me in a good mood.' },
  { roundNumber: 7, targetWord: '버리다', romanization: 'beorida', englishMeaning: 'to throw away / discard', koreanSentence: '다 쓴 건전지는 분리수거함에 버려요.', sentenceRomanization: 'Da sseun geonjeonjineun bullisugeohame beoryeoyo.', englishTranslation: 'I throw used batteries in the recycling bin.' },
  { roundNumber: 7, targetWord: '수거하다', romanization: 'sugeohada', englishMeaning: 'to collect / pick up', koreanSentence: '내일 아침에 재활용품을 수거해요.', sentenceRomanization: 'Naeil achime jaehwaryongpumeul sugeohaeyo.', englishTranslation: 'Recycling is picked up tomorrow morning.' },
  { roundNumber: 7, targetWord: '여유', romanization: 'yeoyu', englishMeaning: 'leisure / breathing room', koreanSentence: '주말에는 마음의 여유가 생겨요.', sentenceRomanization: 'Jumareneun maeumui yeoyuga saenggyeoyo.', englishTranslation: 'On weekends, I get some breathing room in my mind.' },
  { roundNumber: 7, targetWord: '다시', romanization: 'dasi', englishMeaning: 'again', koreanSentence: '내일 아침에 다시 연락할게요.', sentenceRomanization: 'Naeil achime dasi yeollakhalkkeyo.', englishTranslation: "I'll contact you again tomorrow morning." },
];

const ROUND_TITLES: Record<number, string> = {
  1: 'Round 1 · Closeness & Night',
  2: 'Round 2 · Rhythm & Gathering',
  3: 'Round 3 · Manners & Morning Sun',
  4: 'Round 4 · Speed & Moments',
  5: 'Round 5 · Heat & Motion',
  6: 'Round 6 · Jumping In & Ease',
  7: 'Round 7 · Fresh Mood & Reset',
};

export const ARIRANG_ROUNDS: RapidRound[] = [1, 2, 3, 4, 5, 6, 7].map((roundNumber) => {
  const cards: FlashcardItem[] = RAW_CARDS
    .filter((c) => c.roundNumber === roundNumber)
    .map((c, idx) => ({
      ...c,
      id: `arirang-r${roundNumber}-c${idx + 1}`,
    }));

  return {
    id: `arirang-round-${roundNumber}`,
    album: 'ARIRANG',
    artist: 'BTS',
    roundNumber,
    title: ROUND_TITLES[roundNumber],
    cards,
  };
});
