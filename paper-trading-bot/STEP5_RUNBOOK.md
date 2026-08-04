# STEP 5 실행 런북 — 2주 모의투자 (Windows / macOS / Linux)

이 문서는 봇을 **내 컴퓨터에서 실제로 켜서 2주간 모의투자**하는 순서입니다.
위에서 아래로 복사·붙여넣기 하면 됩니다. 명령마다 "왜 하는지"를 붙였습니다.

> ⚠️ 이 봇은 교육용입니다. 수익을 보장하지 않습니다. 모의투자 통과는
> **"수익이 난다"가 아니라 "코드가 안 깨진다"**의 증거일 뿐입니다.

---

## 0) 준비물

- Python 3.10 이상
- Alpaca **모의(Paper)** 계정 + Paper API 키 (무료, 입금 불필요)
- Git

---

## 1) 코드 내려받기 ⚠️ 순서 주의

`paper-trading-bot` 폴더는 **브랜치에만** 있습니다. 기본 브랜치(main)에는
없으니, **체크아웃을 먼저** 한 뒤에 폴더로 들어가야 합니다.

```bash
git clone https://github.com/orionhwan-code/accounting-dashboard.git
cd accounting-dashboard
git checkout claude/automated-trading-bot-guide-8tynpb
cd paper-trading-bot
```

> ❌ 흔한 실수: 클론 직후 `cd accounting-dashboard/paper-trading-bot` →
> "경로 없음" 오류. 위처럼 **repo 루트로 먼저 들어가 checkout → 그다음 cd** 하세요.

확인:
```bash
# Windows PowerShell:  dir
# macOS / Linux:       ls
```
`main.py`, `config.yaml`, `README.md`가 보이면 제대로 온 겁니다.

---

## 2) 가상환경 + 설치

### Windows (PowerShell)
```powershell
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
```
> `Activate.ps1`이 **빨간 보안 오류**로 막히면:
> ```powershell
> Set-ExecutionPolicy -Scope Process -Bypass
> ```
> 그래도 안 되면: `.venv\Scripts\activate.bat`

### macOS / Linux
```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

터미널 앞에 `(.venv)`가 붙으면 성공.

---

## 3) 코드가 내 컴퓨터에서 도는지 확인 (키 불필요)

```bash
python -m pytest -q          # 기대: 18 passed
python main.py backtest --months 6   # 결과표 + results/ 폴더 생성
```
> `backtest`는 키가 없으면 **합성(가짜) 데이터**로 돕니다. 숫자 자체는 의미
> 없고, 파이프라인이 안 깨지는지만 확인하는 용도입니다.

---

## 4) 진짜 모의 키 넣기

`.env` 파일을 만들고 편집:

```bash
# Windows PowerShell
Copy-Item .env.example .env
notepad .env

# macOS / Linux
cp .env.example .env
nano .env      # 또는 원하는 편집기
```

아래 **두 줄만** 진짜 Paper 키로 교체 → 저장 → 닫기:
```
ALPACA_API_KEY=진짜_모의_키
ALPACA_SECRET_KEY=진짜_모의_시크릿
```
- `ALPACA_PAPER=true` 는 **그대로 두기** (실계좌 잠금 유지)
- `.env`는 git이 무시하므로 커밋되지 않음 (키 유출 없음)

> 키 발급: Alpaca 대시보드 → 왼쪽 위 **Paper** 확인 → `API Keys` →
> `Generate` → **Secret은 그 순간 딱 한 번만** 보이니 즉시 복사.

---

## 5) 연결 점검

```bash
python main.py account
```
기대 출력:
```
✅ Connected. Account status: ACTIVE
   Equity : $100,000.00
```
`❌ Connection FAILED`가 나오면 `.env`의 Paper 키를 다시 확인하세요.
(키 값은 화면에 안 뜹니다 — 정상)

---

## 6) 🛑 멈추는 법 먼저 익히기 (가장 중요)

실거래 전에 **정지 회로가 진짜 작동하는지** 손으로 확인합니다.

```bash
python main.py stop --close-all   # 주문 취소 + 전량 청산 요청 + STOPPED
python main.py status             # State : STOPPED, 포지션 0 확인
python main.py resume             # 다시 RUNNING (이 명령 전엔 자동 재개 안 됨)
```
이게 10% 폭락 시 봇이 스스로 멈추는 것과 같은 회로입니다.

---

## 7) 모의투자 시작

주문 없이 계획만:
```bash
python main.py paper --dry-run
```
- `MODE: PAPER (safe)` + `DRY-RUN: order not sent` 확인
- 매 사이클 끝에 **하트비트 한 줄**이 뜹니다 — 봇이 살아있다는 증거:
  ```
  [PAPER] cycle done @ 05:08 UTC — SPY=closed-mkt QQQ=closed-mkt BTC/USD=hold GLD=closed-mkt USO=closed-mkt | orders=0 | equity $100,000.00
  ```
  `closed-mkt`=장 마감(ETF는 장중만), `hold`=신호 없음, `OPEN-long`/`CLOSE`=주문.
  ETF는 장중에만, **BTC/USD는 24시간**이라 마감 시간엔 BTC만 평가됩니다.

모의계좌에 한 번 실행 → 상태:
```bash
python main.py paper --once
python main.py status
```
`status`의 포지션·잔고가 Alpaca 웹(Paper)의 Positions와 **일치**하면 완벽.

2주간 연속 가동:
```bash
python main.py paper       # 연속 루프. 끄기: Ctrl-C
```

---

## 8) 2주 동안 매일 볼 6가지

매일 `python main.py status` + `trades.csv`를 열어 확인:

1. 같은 신호로 **주문이 두 번** 안 들어갔나 (중복 주문)
2. 장 닫힌 시간에 **ETF 주문이 막혔나** (거래시간)
3. **BTC와 ETF가 다른 일정**으로 도나 (24h vs 장중)
4. 주문 거절·부분 체결·재시도가 **기록에 남나** (오류 처리)
5. 프로그램 **껐다 켜도 같은 신호 재전송 안 하나** (상태 보존)
6. 봇 포지션 = **Alpaca 화면 포지션** 일치하나 (정합성)

> 모의투자는 시장 충격·체결 지연·대기 순서·수수료·배당을 재현하지 못합니다.
> 그래서 통과 = "코드가 안 깨진다"이지 "돈을 번다"가 아닙니다.

---

## STEP 7 — 아침·저녁 텔레그램 리포트 (선택)

하루 두 번 요약만 받고 차트는 안 보는 상태를 만듭니다. 리포트 코드는 이미
있으므로 할 일은 **텔레그램 연결 + 예약**뿐입니다.

### 7-1) 텔레그램 봇 만들기
1. 텔레그램에서 **@BotFather** → `/newbot` → 봇 이름/사용자명 입력 → **토큰** 복사
   (형태: `123456789:AAF...`)
2. 방금 만든 **내 봇에게** 아무 메시지나 한 번 보냄 (이 단계 필수)
3. **@userinfobot** 에게 메시지 → 답으로 오는 **`Id` 숫자** = 내 대화 ID

### 7-2) `.env`에 추가 (터미널 아님, 파일 편집)
```
TELEGRAM_DRY_RUN=true
TELEGRAM_BOT_TOKEN=123456789:AAF...본인토큰
TELEGRAM_CHAT_ID=본인_ID_숫자
```
> `TELEGRAM_DRY_RUN`, `TELEGRAM_BOT_TOKEN=...` 는 **`.env` 파일 안의 줄**입니다.
> 터미널에 `TELEGRAM_DRY_RUN=false` 처럼 치면 오류납니다 (PowerShell 문법 아님).

### 7-3) 미리보기 (전송 안 함) — 한 번에 한 줄씩
```bash
python report.py morning --dry-run
python report.py evening --dry-run
```
> ⚠️ 두 명령을 `/` 로 한 줄에 붙이지 마세요. **각각 따로** 실행.
> `----- TELEGRAM PREVIEW -----` 아래에 내용이 뜨면 성공. (거래 전이면 값이 비어있는 게 정상)

### 7-4) 실제 전송 (봇 토큰이 있을 때만)
`.env`에서 `TELEGRAM_DRY_RUN=false` 로 바꿔 저장 → `--dry-run` **빼고** 실행:
```bash
python report.py morning
```
텔레그램에 도착 + 터미널에 `Telegram message sent.` 이면 완성.
`PREVIEW (no token/chat id)` 가 뜨면 `.env`에 토큰/ID가 아직 없는 것.

### 7-5) 예약 — 아침 7시 · 저녁 9시 자동 발송
> **리포트만 예약하세요. 주문 루프(`main.py paper`)는 예약에 넣지 않습니다.**
> 컴퓨터(또는 VPS)가 그 시각에 켜져 있어야 발송됩니다.

**Windows (작업 스케줄러 / schtasks)** — 경로는 본인 것으로:
```powershell
schtasks /create /tn "TradingBot-Morning" /sc daily /st 07:00 /tr "cmd /c cd /d C:\Users\orion\accounting-dashboard\paper-trading-bot && .venv\Scripts\python.exe report.py morning"
schtasks /create /tn "TradingBot-Evening" /sc daily /st 21:00 /tr "cmd /c cd /d C:\Users\orion\accounting-dashboard\paper-trading-bot && .venv\Scripts\python.exe report.py evening"
```
확인: `schtasks /query /tn "TradingBot-Morning"` · 삭제: `schtasks /delete /tn "TradingBot-Morning" /f`

**macOS / Linux (cron)** — `crontab -e` 에 추가 (경로는 본인 것으로, 서버 시간 기준):
```
0 7 * * * cd /절대경로/paper-trading-bot && .venv/bin/python report.py morning
0 21 * * * cd /절대경로/paper-trading-bot && .venv/bin/python report.py evening
```

---

## 실계좌로 넘어가려면 (STEP 8)

아래를 **전부** 만족할 때만:
- 모의투자 2주 완주
- 모의 결과가 백테스트와 크게 어긋나지 않음
- 정지 명령이 실제로 작동하는 걸 눈으로 확인
- 전부 잃어도 되는 소액으로 시작

실계좌는 **3중 잠금**이 모두 있어야 열립니다:
`ALPACA_PAPER=false` + `ALPACA_LIVE_CONFIRM=I_UNDERSTAND_REAL_MONEY` + `live` 서브커맨드.
하나라도 빠지면 자동으로 모의로 강등됩니다.

---

## 문제 해결 (우리가 실제로 겪은 것들)

| 증상 | 원인 / 해결 |
|---|---|
| `cd ...\paper-trading-bot` → "경로 없음" | 브랜치 체크아웃을 안 함. §1 순서대로 (checkout 먼저) |
| `Activate.ps1` 빨간 오류 | `Set-ExecutionPolicy -Scope Process -Bypass` 후 재시도 |
| `account`가 프록시/403으로 죽음 | `.env`에 예시 placeholder가 남아있음 → 진짜 키로 교체 |
| `subscription does not permit querying recent SIP data` (403) | 무료 계정은 주식 IEX 피드만 가능. `.env`에 `ALPACA_DATA_FEED=iex` (기본값). `git pull`로 최신 코드 받기 |
| `Status is not ACTIVE` 경고 (연결은 됐는데) | 구버전 버그. `git pull`로 최신 코드 받기 |
| 매 사이클 로그가 조용함 | 이제 사이클 끝마다 하트비트 한 줄이 뜸 (BTC=hold 등) |
| ETF가 계속 `closed-mkt` | 정상. 미국 장 시간에만 평가됨 |
| `TELEGRAM_DRY_RUN=false` "인식되지 않습니다" | 터미널 명령 아님. `.env` 파일 안의 줄을 편집 |
| `report.py: unrecognized arguments: / evening` | `/` 로 두 명령을 붙임. `morning`/`evening` 각각 따로 실행 |
| 리포트가 `(not sent)` | `TELEGRAM_DRY_RUN=true`이거나 토큰/ID 없음. 전송하려면 §7-4 |
| 리포트 값이 전부 0/none | 정상. 아직 체결된 거래가 없어서. 거래 생기면 채워짐 |
