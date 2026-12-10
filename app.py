"""
KPOPLearn - BTS ARIRANG Korean Rapid Rounds
Location: C:\\Users\\hp\\Documents\\GenAI\\KPOPLearn\\app.py

Usage:
  python app.py                  # Starts local web app on http://127.0.0.1:8000 (opens browser)
  python app.py generate-audio   # Generates MP3 assets once using GOOGLE_API_KEY & uploads to Supabase Storage
  python app.py seed-supabase    # Seeds rapid_rounds & flashcards rows into Supabase Postgres
"""

import base64
import json
import os
import sys
import urllib.request
import webbrowser
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
AUDIO_DIR = BASE_DIR / "public" / "audio" / "arirang"


def load_dotenv(env_path: Path) -> None:
    if not env_path.exists():
        return
    for line in env_path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        k, v = line.split("=", 1)
        os.environ.setdefault(k.strip(), v.strip().strip('"').strip("'"))


load_dotenv(BASE_DIR / ".env")

CARDS = [
    # Round 1
    {"id": "arirang-r1-c1", "roundNumber": 1, "targetWord": "비우다", "romanization": "biuda", "englishMeaning": "to empty / clear out", "koreanSentence": "커피 마시기 전에 컵을 비워요.", "sentenceRomanization": "Keopi masigi jeone keobeul biwoyo.", "englishTranslation": "I empty the cup before drinking coffee."},
    {"id": "arirang-r1-c2", "roundNumber": 1, "targetWord": "가깝다", "romanization": "gakkapda", "englishMeaning": "to be close / near", "koreanSentence": "지하철역이 회사에서 아주 가까워요.", "sentenceRomanization": "Jihacheolyeogi hoesaeseo aju gakkawoyo.", "englishTranslation": "The subway station is very close to the office."},
    {"id": "arirang-r1-c3", "roundNumber": 1, "targetWord": "손", "romanization": "son", "englishMeaning": "hand", "koreanSentence": "손을 씻고 저녁을 먹어요.", "sentenceRomanization": "Soneul ssikgo jeonyeogeul meogeoyo.", "englishTranslation": "I wash my hands and eat dinner."},
    {"id": "arirang-r1-c4", "roundNumber": 1, "targetWord": "밤", "romanization": "bam", "englishMeaning": "night", "koreanSentence": "밤에 공원에서 가볍게 걸어요.", "sentenceRomanization": "Bame gongwoneseo gabyeopge georeoyo.", "englishTranslation": "I take a light walk in the park at night."},
    {"id": "arirang-r1-c5", "roundNumber": 1, "targetWord": "마음", "romanization": "maeum", "englishMeaning": "heart / mind / feeling", "koreanSentence": "친구의 친절한 마음에 감사해요.", "sentenceRomanization": "Chinguui chinjeolhan maeume gamsahaeyo.", "englishTranslation": "I'm thankful for my friend's kind heart."},
    # Round 2
    {"id": "arirang-r2-c1", "roundNumber": 2, "targetWord": "넘다", "romanization": "neomda", "englishMeaning": "to cross / go over", "koreanSentence": "주말에 작은 다리를 넘었어요.", "sentenceRomanization": "Jumare jageun darireul neomeosseoyo.", "englishTranslation": "I crossed a small bridge on the weekend."},
    {"id": "arirang-r2-c2", "roundNumber": 2, "targetWord": "춤추다", "romanization": "chumchuda", "englishMeaning": "to dance", "koreanSentence": "동생이 음악에 맞춰 춤춰요.", "sentenceRomanization": "Dongsaengi eumage matchwo chumchwoyo.", "englishTranslation": "My younger sibling dances to the music."},
    {"id": "arirang-r2-c3", "roundNumber": 2, "targetWord": "모이다", "romanization": "moida", "englishMeaning": "to gather / meet up", "koreanSentence": "금요일 저녁에 카페에서 모여요.", "sentenceRomanization": "Geumyoil jeonyeoge kapeeseo moyeoyo.", "englishTranslation": "We meet up at a cafe on Friday evening."},
    {"id": "arirang-r2-c4", "roundNumber": 2, "targetWord": "시간", "romanization": "sigan", "englishMeaning": "time", "koreanSentence": "아침에는 시간이 항상 빨라요.", "sentenceRomanization": "Achimeneun sigani hangsang ppallayo.", "englishTranslation": "Time always goes fast in the morning."},
    {"id": "arirang-r2-c5", "roundNumber": 2, "targetWord": "고민하다", "romanization": "gominhada", "englishMeaning": "to worry / think over", "koreanSentence": "점심 메뉴를 오래 고민했어요.", "sentenceRomanization": "Jeomsim menyureul orae gominhaesseoyo.", "englishTranslation": "I thought over the lunch menu for a long time."},
    # Round 3
    {"id": "arirang-r3-c1", "roundNumber": 3, "targetWord": "다르다", "romanization": "dareuda", "englishMeaning": "to be different", "koreanSentence": "우리 둘은 취향이 많이 달라요.", "sentenceRomanization": "Uri dureun chwihyangi mani dallayo.", "englishTranslation": "Our tastes are quite different."},
    {"id": "arirang-r3-c2", "roundNumber": 3, "targetWord": "배우다", "romanization": "baeuda", "englishMeaning": "to learn", "koreanSentence": "퇴근 후에 한국어를 배워요.", "sentenceRomanization": "Toegeun hue hangugeoreul baewoyo.", "englishTranslation": "I learn Korean after getting off work."},
    {"id": "arirang-r3-c3", "roundNumber": 3, "targetWord": "벗다", "romanization": "beotda", "englishMeaning": "to take off (shoes/clothes)", "koreanSentence": "현관에서 신발을 바로 벗어요.", "sentenceRomanization": "Hyeongwaneseo sinbareul baro beoseoyo.", "englishTranslation": "I take off my shoes right at the entryway."},
    {"id": "arirang-r3-c4", "roundNumber": 3, "targetWord": "예의", "romanization": "yeui", "englishMeaning": "manners / politeness", "koreanSentence": "어른께 예의를 지키는 게 중요해요.", "sentenceRomanization": "Eoreunkke yeuireul jikineun ge jungyohaeyo.", "englishTranslation": "Keeping good manners with elders is important."},
    {"id": "arirang-r3-c5", "roundNumber": 3, "targetWord": "해", "romanization": "hae", "englishMeaning": "sun / year", "koreanSentence": "아침 해가 창문으로 들어와요.", "sentenceRomanization": "Achim haega changmuneuro deureowayo.", "englishTranslation": "The morning sun comes in through the window."},
    # Round 4
    {"id": "arirang-r4-c1", "roundNumber": 4, "targetWord": "빠르다", "romanization": "ppareuda", "englishMeaning": "to be fast / quick", "koreanSentence": "버스가 생각보다 아주 빨라요.", "sentenceRomanization": "Beoseuga saenggakboda aju ppallayo.", "englishTranslation": "The bus is faster than I expected."},
    {"id": "arirang-r4-c2", "roundNumber": 4, "targetWord": "밤새우다", "romanization": "bamsaeuda", "englishMeaning": "to stay up all night", "koreanSentence": "시험 때문에 어제 밤새웠어요.", "sentenceRomanization": "Siheom ttaemune eoje bamsaewosseoyo.", "englishTranslation": "I stayed up all night because of an exam."},
    {"id": "arirang-r4-c3", "roundNumber": 4, "targetWord": "눈", "romanization": "nun", "englishMeaning": "eye / snow", "koreanSentence": "눈이 피곤해서 잠시 쉬어요.", "sentenceRomanization": "Nuni pigonhaeseo jamsi swieoyo.", "englishTranslation": "My eyes are tired, so I rest a bit."},
    {"id": "arirang-r4-c4", "roundNumber": 4, "targetWord": "말하다", "romanization": "malhada", "englishMeaning": "to speak / say", "koreanSentence": "천천히 또박또박 말해 주세요.", "sentenceRomanization": "Cheoncheonhi ttobaktttobak malhae juseyo.", "englishTranslation": "Please speak slowly and clearly."},
    {"id": "arirang-r4-c5", "roundNumber": 4, "targetWord": "찍다", "romanization": "jjikda", "englishMeaning": "to stamp / take (a photo)", "koreanSentence": "여행지에서 예쁜 사진을 찍었어요.", "sentenceRomanization": "Yeohaengjieseo yeppeun sajineul jjigeosseoyo.", "englishTranslation": "I took pretty photos at the travel spot."},
    # Round 5
    {"id": "arirang-r5-c1", "roundNumber": 5, "targetWord": "뜨겁다", "romanization": "tteugeopda", "englishMeaning": "to be hot (temperature)", "koreanSentence": "국물이 아직 너무 뜨거워요.", "sentenceRomanization": "Gungmuri ajik neomu tteugeowoyo.", "englishTranslation": "The soup is still too hot."},
    {"id": "arirang-r5-c2", "roundNumber": 5, "targetWord": "무섭다", "romanization": "museopda", "englishMeaning": "to be scary / afraid", "koreanSentence": "어두운 골목길이 조금 무서워요.", "sentenceRomanization": "Eoduun golmokgiri jogeum museowoyo.", "englishTranslation": "The dark alley is a little scary."},
    {"id": "arirang-r5-c3", "roundNumber": 5, "targetWord": "겨울", "romanization": "gyeoul", "englishMeaning": "winter", "koreanSentence": "겨울에는 따뜻한 코트를 입어요.", "sentenceRomanization": "Gyeoureneun ttatteuthan koteureul ibeoyo.", "englishTranslation": "In winter, I wear a warm coat."},
    {"id": "arirang-r5-c4", "roundNumber": 5, "targetWord": "돌다", "romanization": "dolda", "englishMeaning": "to turn / spin", "koreanSentence": "선풍기가 천천히 돌고 있어요.", "sentenceRomanization": "Seonpunggiga cheoncheonhi dolgo isseoyo.", "englishTranslation": "The fan is spinning slowly."},
    {"id": "arirang-r5-c5", "roundNumber": 5, "targetWord": "괴롭다", "romanization": "goeropda", "englishMeaning": "to be distressed / painful", "koreanSentence": "감기 때문에 몸이 많이 괴로워요.", "sentenceRomanization": "Gamgi ttaemune momi mani goerowoyo.", "englishTranslation": "My body feels really rough because of a cold."},
    # Round 6
    {"id": "arirang-r6-c1", "roundNumber": 6, "targetWord": "끼어들다", "romanization": "kkieodeulda", "englishMeaning": "to jump in / cut in", "koreanSentence": "대화 중간에 자연스럽게 끼어들었어요.", "sentenceRomanization": "Daehwa junggane jayeonseureopge kkieodeureosseoyo.", "englishTranslation": "I naturally jumped into the middle of the conversation."},
    {"id": "arirang-r6-c2", "roundNumber": 6, "targetWord": "뛰어들다", "romanization": "ttwieodeulda", "englishMeaning": "to leap into / dive in", "koreanSentence": "새로운 프로젝트에 용기 내어 뛰어들었어요.", "sentenceRomanization": "Saeroun peurojekteue yonggi naeeo ttwieodeureosseoyo.", "englishTranslation": "I bravely dove into a new project."},
    {"id": "arirang-r6-c3", "roundNumber": 6, "targetWord": "쉽다", "romanization": "swipda", "englishMeaning": "to be easy", "koreanSentence": "이 요리법은 정말 쉬워요.", "sentenceRomanization": "I yoribeobeun jeongmal swiwoyo.", "englishTranslation": "This recipe is really easy."},
    {"id": "arirang-r6-c4", "roundNumber": 6, "targetWord": "웃기다", "romanization": "utgida", "englishMeaning": "to be funny / laughable", "koreanSentence": "그 코미디 영화가 정말 웃겨요.", "sentenceRomanization": "Geu komidi yeonghwaga jeongmal utgyeoyo.", "englishTranslation": "That comedy movie is really funny."},
    {"id": "arirang-r6-c5", "roundNumber": 6, "targetWord": "타다", "romanization": "tada", "englishMeaning": "to ride / burn", "koreanSentence": "출근할 때 지하철을 타요.", "sentenceRomanization": "Chulgeunhal ttae jihacheoreul tayo.", "englishTranslation": "I take the subway when commuting."},
    # Round 7
    {"id": "arirang-r7-c1", "roundNumber": 7, "targetWord": "기분", "romanization": "gibun", "englishMeaning": "mood / feeling", "koreanSentence": "맑은 하늘을 보니 기분이 좋아요.", "sentenceRomanization": "Malgeun haneureul boni gibuni joayo.", "englishTranslation": "Looking at the clear sky puts me in a good mood."},
    {"id": "arirang-r7-c2", "roundNumber": 7, "targetWord": "버리다", "romanization": "beorida", "englishMeaning": "to throw away / discard", "koreanSentence": "다 쓴 건전지는 분리수거함에 버려요.", "sentenceRomanization": "Da sseun geonjeonjineun bullisugeohame beoryeoyo.", "englishTranslation": "I throw used batteries in the recycling bin."},
    {"id": "arirang-r7-c3", "roundNumber": 7, "targetWord": "수거하다", "romanization": "sugeohada", "englishMeaning": "to collect / pick up", "koreanSentence": "내일 아침에 재활용품을 수거해요.", "sentenceRomanization": "Naeil achime jaehwaryongpumeul sugeohaeyo.", "englishTranslation": "Recycling is picked up tomorrow morning."},
    {"id": "arirang-r7-c4", "roundNumber": 7, "targetWord": "여유", "romanization": "yeoyu", "englishMeaning": "leisure / breathing room", "koreanSentence": "주말에는 마음의 여유가 생겨요.", "sentenceRomanization": "Jumareneun maeumui yeoyuga saenggyeoyo.", "englishTranslation": "On weekends, I get some breathing room in my mind."},
    {"id": "arirang-r7-c5", "roundNumber": 7, "targetWord": "다시", "romanization": "dasi", "englishMeaning": "again", "koreanSentence": "내일 아침에 다시 연락할게요.", "sentenceRomanization": "Naeil achime dasi yeollakhalkkeyo.", "englishTranslation": "I'll contact you again tomorrow morning."},
]


def seed_supabase() -> None:
    url = os.environ.get("VITE_SUPABASE_URL")
    key = os.environ.get("SUPABASE_SERVICE_ROLE_KEY") or os.environ.get("VITE_SUPABASE_ANON_KEY")
    if not url or not key:
        print("Set VITE_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env first.")
        return

    rounds = [
        {"id": f"arirang-round-{r}", "album": "ARIRANG", "artist": "BTS", "round_number": r, "title": f"Round {r}"}
        for r in range(1, 8)
    ]
    req = urllib.request.Request(
        f"{url}/rest/v1/rapid_rounds",
        data=json.dumps(rounds).encode("utf-8"),
        headers={
            "apikey": key,
            "Authorization": f"Bearer {key}",
            "Content-Type": "application/json",
            "Prefer": "resolution=merge-duplicates",
        },
        method="POST",
    )
    urllib.request.urlopen(req)

    rows = []
    for idx, c in enumerate(CARDS):
        rows.append({
            "id": c["id"],
            "round_id": f"arirang-round-{c['roundNumber']}",
            "round_number": c["roundNumber"],
            "position": idx + 1,
            "target_word": c["targetWord"],
            "romanization": c["romanization"],
            "english_meaning": c["englishMeaning"],
            "korean_sentence": c["koreanSentence"],
            "sentence_romanization": c["sentenceRomanization"],
            "english_translation": c["englishTranslation"],
        })

    req2 = urllib.request.Request(
        f"{url}/rest/v1/flashcards",
        data=json.dumps(rows).encode("utf-8"),
        headers={
            "apikey": key,
            "Authorization": f"Bearer {key}",
            "Content-Type": "application/json",
            "Prefer": "resolution=merge-duplicates",
        },
        method="POST",
    )
    urllib.request.urlopen(req2)
    print(f"Seeded {len(rows)} flashcards into Supabase!")


def generate_audio() -> None:
    google_key = os.environ.get("GOOGLE_API_KEY") or os.environ.get("GEMINI_API_KEY")
    if not google_key:
        print("Missing GOOGLE_API_KEY in environment or .env")
        return

    AUDIO_DIR.mkdir(parents=True, exist_ok=True)
    supa_url = os.environ.get("VITE_SUPABASE_URL")
    supa_key = os.environ.get("SUPABASE_SERVICE_ROLE_KEY")

    for card in CARDS:
        out_path = AUDIO_DIR / f"{card['id']}_ko.mp3"
        if not out_path.exists():
            payload = json.dumps({
                "input": {"text": card["koreanSentence"]},
                "voice": {"languageCode": "ko-KR"},
                "audioConfig": {"audioEncoding": "MP3"},
            }).encode("utf-8")
            req = urllib.request.Request(
                f"https://texttospeech.googleapis.com/v1/text:synthesize?key={google_key}",
                data=payload,
                headers={"Content-Type": "application/json"},
                method="POST",
            )
            with urllib.request.urlopen(req) as resp:
                result = json.loads(resp.read().decode("utf-8"))
                out_path.write_bytes(base64.b64decode(result["audioContent"]))
            print(f"Generated {out_path.name}")

        if supa_url and supa_key:
            storage_path = f"arirang/{card['id']}_ko.mp3"
            up_req = urllib.request.Request(
                f"{supa_url}/storage/v1/object/kpop-audio/{storage_path}",
                data=out_path.read_bytes(),
                headers={
                    "apikey": supa_key,
                    "Authorization": f"Bearer {supa_key}",
                    "Content-Type": "audio/mpeg",
                    "x-upsert": "true",
                },
                method="POST",
            )
            urllib.request.urlopen(up_req)
            public_url = f"{supa_url}/storage/v1/object/public/kpop-audio/{storage_path}"
            patch_req = urllib.request.Request(
                f"{supa_url}/rest/v1/flashcards?id=eq.{card['id']}",
                data=json.dumps({"audio_ko_url": public_url}).encode("utf-8"),
                headers={
                    "apikey": supa_key,
                    "Authorization": f"Bearer {supa_key}",
                    "Content-Type": "application/json",
                },
                method="PATCH",
            )
            urllib.request.urlopen(patch_req)
            print(f"Uploaded & linked {storage_path}")


STANDALONE_HTML = """<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1"/>
<title>KPOPLearn · BTS ARIRANG Korean Rapid Rounds</title>
<style>
  body { font-family: system-ui, -apple-system, sans-serif; margin: 0; padding: 16px; background: #F4ECD8; color: #433422; }
  .wrap { max-width: 700px; margin: 0 auto; }
  .card { background: #FCF5E5; border: 1px solid #D6C6A5; border-radius: 18px; padding: 24px; margin-top: 14px; }
  .sub { background: #EDE0C8; border-radius: 12px; padding: 16px; margin-top: 16px; text-align: center; }
  button { padding: 9px 15px; border-radius: 10px; border: 1px solid #D6C6A5; background: #EDE0C8; color: #433422; cursor: pointer; font-weight: 600; }
  button.primary { background: #6B8F71; color: #fff; border: none; }
  .rounds { display: flex; gap: 8px; overflow-x: auto; padding-bottom: 6px; }
</style>
</head>
<body>
<div class="wrap">
  <h2 style="margin:0 0 4px;">BTS · ARIRANG Korean Rapid Rounds</h2>
  <p style="margin:0 0 14px;color:#8A7560;font-size:13px;">35 Root Words · 7 Rapid Rounds · Plays static MP3 asset if present, else browser Korean speech</p>
  <div class="rounds" id="rounds"></div>
  <div class="card">
    <div style="display:flex;justify-content:space-between;font-size:13px;color:#8A7560;">
      <span id="meta"></span>
      <span id="audioStatus"></span>
    </div>
    <div style="text-align:center;margin-top:14px;">
      <div id="word" style="font-size:40px;font-weight:700;"></div>
      <div id="rom" style="color:#6B8F71;margin-top:4px;"></div>
      <div id="mean" style="color:#8A7560;margin-top:4px;"></div>
      <div class="sub">
        <div id="sentKo" style="font-size:22px;font-weight:600;"></div>
        <div id="sentRom" style="font-size:14px;color:#8A7560;margin-top:6px;"></div>
        <div id="sentEn" style="font-size:15px;margin-top:6px;"></div>
      </div>
    </div>
    <div style="display:flex;justify-content:space-between;margin-top:20px;">
      <button onclick="prevCard()">← Prev</button>
      <button class="primary" onclick="playCard()">Play Audio</button>
      <button onclick="nextCard()">Next →</button>
    </div>
  </div>
</div>
<script>
const CARDS = __CARDS_JSON__;
let roundNum = 1;
let idx = 0;

function roundCards() { return CARDS.filter(c => c.roundNumber === roundNum); }

function renderRounds() {
  const el = document.getElementById('rounds');
  el.innerHTML = '';
  for (let r = 1; r <= 7; r++) {
    const b = document.createElement('button');
    b.textContent = 'Round ' + r;
    if (r === roundNum) b.className = 'primary';
    b.onclick = () => { roundNum = r; idx = 0; renderRounds(); renderCard(); };
    el.appendChild(b);
  }
}

function renderCard() {
  const list = roundCards();
  const c = list[idx];
  document.getElementById('meta').textContent = 'Round ' + roundNum + ' · Card ' + (idx + 1) + '/' + list.length;
  document.getElementById('word').textContent = c.targetWord;
  document.getElementById('rom').textContent = c.romanization;
  document.getElementById('mean').textContent = c.englishMeaning;
  document.getElementById('sentKo').textContent = c.koreanSentence;
  document.getElementById('sentRom').textContent = c.sentenceRomanization;
  document.getElementById('sentEn').textContent = c.englishTranslation;
  document.getElementById('audioStatus').textContent = '';
}

function playCard() {
  const c = roundCards()[idx];
  const mp3Url = '/public/audio/arirang/' + c.id + '_ko.mp3';
  const audio = new Audio(mp3Url);
  audio.oncanplaythrough = () => {
    document.getElementById('audioStatus').textContent = 'Playing Static MP3';
    audio.play();
  };
  audio.onerror = () => {
    if ('speechSynthesis' in window) {
      document.getElementById('audioStatus').textContent = 'Speech Synthesis';
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(c.koreanSentence);
      u.lang = 'ko-KR';
      window.speechSynthesis.speak(u);
    } else {
      document.getElementById('audioStatus').textContent = 'Text-only mode';
    }
  };
}

function nextCard() { idx = (idx + 1) % roundCards().length; renderCard(); }
function prevCard() { const l = roundCards().length; idx = (idx - 1 + l) % l; renderCard(); }

renderRounds();
renderCard();
</script>
</body>
</html>
"""


class AppHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(BASE_DIR), **kwargs)

    def do_GET(self):
        if self.path in ("/", "/index.html"):
            html = STANDALONE_HTML.replace("__CARDS_JSON__", json.dumps(CARDS, ensure_ascii=False))
            body = html.encode("utf-8")
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return
        return super().do_GET()


def serve() -> None:
    port = 8000
    server = ThreadingHTTPServer(("127.0.0.1", port), AppHandler)
    url = f"http://127.0.0.1:{port}"
    print(f"KPOPLearn running at {url} (Ctrl+C to stop)")
    webbrowser.open(url)
    server.serve_forever()


if __name__ == "__main__":
    cmd = sys.argv[1] if len(sys.argv) > 1 else "serve"
    if cmd == "generate-audio":
        generate_audio()
    elif cmd == "seed-supabase":
        seed_supabase()
    else:
        serve()