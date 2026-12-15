# micro:bit 마퀸 BLE 컨트롤러

micro:bit + DFRobot **마퀸(Maqueen)** 을 **블루투스**로 조종하는 프로젝트입니다.
컴퓨터에서는 **WASD 키보드**로, 나중에는 **휴대폰 브라우저**에서 화면 버튼으로 조작할 수 있습니다.

```
┌──────────────────┐   Bluetooth UART   ┌──────────────────┐
│  컨트롤러 (웹)    │ ─────────────────▶ │  micro:bit       │
│  PC / 휴대폰      │  M,left,right      │  + 마퀸 모터      │
└──────────────────┘                    └──────────────────┘
```

## 프로젝트 구조

```text
.
├── firmware/                 # micro:bit 펌웨어 (MakeCode / TypeScript)
│   ├── main.ts               #   로봇 프로그램: 모터 제어 + BLE UART 명령 수신
│   ├── pxt.json              #   MakeCode 프로젝트 설정 (블루투스 보안 등)
│   ├── mkc.json              #   로컬 빌드 대상 (MakeCode 에디터 URL)
│   ├── package.json          #   npm 스크립트 (build / deploy / sim)
│   ├── package-lock.json
│   └── tsconfig.json
├── web/                      # 컨트롤러 (정적 페이지, 빌드 불필요)
│   ├── index.html            #   화면 + Web Bluetooth 로직
│   ├── manifest.webmanifest  #   휴대폰 홈 화면 추가용
│   └── icon.svg
├── scripts/                  # 윈도우 편의 스크립트
│   ├── build-firmware.ps1    #   빌드 + micro:bit 자동 복사
│   └── start-controller.ps1  #   로컬 서버 실행 + 브라우저 열기
├── .github/workflows/        # 푸시 시 .hex 빌드 + web(GitHub Pages) 배포
├── .editorconfig
├── .gitignore
├── CONTRIBUTING.md           # 유지보수 / 개발 메모
├── LICENSE
└── README.md
```

`.hex` 같은 빌드 산출물(`firmware/built/`)과 `node_modules` 는 저장소에 넣지 않습니다.
필요하면 빌드하거나, Releases 에 첨부하면 됩니다.

---

## 1. micro:bit 에 프로그램 넣기

### 방법 A — 이 컴퓨터에서 바로 빌드 (권장)

MakeCode 사이트에 가지 않고 여기서 `.hex` 파일을 만듭니다.
필요한 것은 **Node.js**(<https://nodejs.org>) 뿐이고, C++ 컴파일러는 필요 없습니다.

**가장 쉬운 방법:** `scripts\build-firmware.ps1` 파일을 오른쪽 클릭 → **PowerShell에서 실행**

micro:bit를 USB로 연결해 두면 빌드 후 자동으로 복사됩니다.

**터미널에서 직접 하는 방법:**

```powershell
cd firmware
npm install      # 처음 한 번만 (빌드 도구 설치)
npm run build    # firmware/built/binary.hex 생성
```

| 명령 | 역할 |
| --- | --- |
| `npm run build` | `.hex` 파일 만들기 |
| `npm run deploy` | 만들고 micro:bit(`MICROBIT` 드라이브)에 바로 복사 |
| `npm run sim` | 브라우저에서 시뮬레이터 실행 (LED 표시 정도만 확인 가능) |

빌드 결과는 `firmware/built/` 에 생깁니다.

| 파일 | 대상 |
| --- | --- |
| `binary.hex` | **micro:bit V1·V2 겸용** — 이것을 복사하면 됩니다 |
| `mbdal-binary.hex` | micro:bit V1 전용 |
| `mbcodal-binary.hex` | micro:bit V2 전용 |

> - 처음 빌드할 때 MakeCode 컴파일러를 인터넷에서 내려받습니다 (수십 MB). 이후에는 캐시를 써서 몇 초 만에 빌드됩니다.
> - 소스(`firmware/main.ts`)를 고친 뒤에는 `npm run build` 만 다시 실행하면 됩니다.
> - 확장(라이브러리) 설치는 필요 없습니다. 마퀸의 모터 드라이버는 I2C(주소 `0x10`)로 제어하고, 코드가 직접 제어합니다.
> - 이 프로젝트는 블루투스 화이트리스트를 꺼 두었습니다 (`firmware/pxt.json` 의 `yotta.config` → `whitelist: 0`).
>   그래서 한 번도 페어링한 적이 없어도 micro:bit를 켜면 바로 연결 목록에 나타납니다.
> - 보안은 **Open Link(페어링 불필요)** 입니다(`open: 1`, `security_level: SECURITY_MODE_ENCRYPTION_OPEN_LINK`).
>   윈도우에서도 PIN 입력이나 별도 페어링 없이 바로 연결됩니다.
> - **단, 예전에 페어링해 둔 기록이 남아 있으면** 윈도우가 옛 키로 암호화를 시도해서
>   `Authentication failed` / `not permitted` 가 납니다. 설정 > Bluetooth에서 `micro:bit` 항목을 **제거**하세요.

### 방법 B — MakeCode 사이트에서 만들기 (대안)

1. <https://makecode.microbit.org> 접속 → **새 프로젝트**
2. 왼쪽 위의 **`JavaScript`** 탭으로 전환
3. `firmware/main.ts` 내용을 **전부 복사해서 붙여넣기**
4. **다운로드** → 받은 `.hex` 파일을 **`MICROBIT` 드라이브**로 복사

이미 빌드해 둔 `firmware/built/binary.hex` 를 MakeCode 사이트에 끌어다 놓아도
소스가 그대로 불러와집니다 (소스가 `.hex` 안에 함께 들어 있습니다).

### 넣은 뒤 확인

프로그램이 들어가면 micro:bit 화면에 **체크 표시**가 나왔다가 가운데 점 하나만 남습니다.
이 상태에서 블루투스 이름은 `BBC micro:bit [xxxxx]` 형태입니다. (이름을 기억해 두세요)

---

## 2. 컨트롤러 실행하기

Web Bluetooth는 **https 또는 `http://localhost`** 에서만 동작합니다.
(파일을 그냥 더블클릭해서 `file://` 로 열면 연결이 안 됩니다.)

### 컴퓨터에서 (가장 쉬운 방법)

`scripts\start-controller.ps1` 오른쪽 클릭 → **PowerShell에서 실행**

또는 프로젝트 폴더에서 터미널을 열고:

```powershell
python -m http.server 8080
```

브라우저에서 <http://localhost:8080/web/> 접속 → **Chrome 또는 Edge** 사용

### 휴대폰에서 (나중에)

휴대폰에서 `http://192.168.x.x:8080` 같은 주소는 보안 연결이 아니라서 **블루투스가 막힙니다.**
`web` 폴더를 https 주소에 올려서 접속하세요.

- **GitHub Pages (권장):** 아래 8번의 "GitHub에 올리기"를 한 뒤
  Settings → **Pages** → Build and deployment → Source 를 **GitHub Actions** 로 선택.
  `web` 폴더가 `https://<사용자>.github.io/<저장소>/` 로 배포됩니다.
- **Netlify Drop**(<https://app.netlify.com/drop>): `web` 폴더를 끌어다 놓으면 https 주소가 생깁니다

그다음 브라우저에서 주소를 열고 **홈 화면에 추가**하면 앱처럼 실행됩니다.

| 기기 | 사용할 브라우저 |
| --- | --- |
| 안드로이드 | Chrome |
| 아이폰 | Safari는 미지원 → **Bluefy** 앱 사용 |
| 윈도우 | Chrome / Edge |

---

## 3. 연결하기

1. micro:bit에 전원(배터리 또는 USB)을 넣습니다
2. 컨트롤러에서 **연결** 버튼 클릭
3. 목록에서 **`BBC micro:bit [xxxxx]`** 선택
4. 상태 표시가 초록색이 되고 로그에 `← READY` 가 뜨면 성공

> 윈도우에서 목록에 micro:bit가 안 보이거나 권한 오류가 나면,
> 설정 > **Bluetooth 및 디바이스**에 `micro:bit` 항목이 있는지 확인해 **제거**한 뒤 다시 시도하세요.
> (이 펌웨어는 페어링이 필요 없으므로, 남아 있는 페어링 기록은 오히려 방해가 됩니다)
>
> 한 번에 **한 기기만** 연결할 수 있습니다.
> MakeCode의 "장치 연결", micro:bit 앱, 윈도우 블루투스 설정에서 이미 연결되어 있으면 먼저 끊어 주세요.

---

## 4. 조작 방법

`A` / `D` 는 **제자리 회전**입니다. 양쪽 바퀴를 서로 반대로 돌려서 그 자리에서 돕니다.

| 입력 | 동작 | 왼쪽 바퀴 | 오른쪽 바퀴 |
| --- | --- | --- | --- |
| `W` | 앞으로 | `+v` | `+v` |
| `S` | 뒤로 | `-v` | `-v` |
| `A` | 제자리 좌회전 | `-v` | `+v` |
| `D` | 제자리 우회전 | `+v` | `-v` |
| `W` + `A` | 전진하며 왼쪽 대각선 | `+0.35v` | `+v` |
| `W` + `D` | 전진하며 오른쪽 대각선 | `+v` | `+0.35v` |
| `S` + `A` | 후진하며 왼쪽 대각선 | `-0.35v` | `-v` |
| `S` + `D` | 후진하며 오른쪽 대각선 | `-v` | `-0.35v` |
| `W` + `S` | 정지 (서로 상쇄) | `0` | `0` |
| 정지 버튼 | 즉시 정지 | `0` | `0` |

- 방향키(↑↓←→)도 WASD와 똑같이 동작합니다.
- 속도 슬라이더는 20~100% 입니다.
- 버튼을 **동시에 누르면** 대각선으로 갑니다 (터치 멀티터치 지원).
- 회전할 때는 저속에서도 돌 수 있도록 최소 60% 출력으로 보정합니다.

---

## 5. 통신 프로토콜

Nordic UART Service(NUS)를 사용합니다. 다른 클라이언트를 직접 만들 때 참고하세요.

> **주의:** micro:bit의 UART는 일반 Nordic UART와 **방향이 반대**입니다.
> 명령은 `…0003`에 쓰고, 응답은 `…0002`로 옵니다. (실제 기기에서 확인)

| 항목 | UUID |
| --- | --- |
| Service | `6e400001-b5a3-f393-e0a9-e50e24dcca9e` |
| RX (컨트롤러 → micro:bit, write) | `6e400003-b5a3-f393-e0a9-e50e24dcca9e` |
| TX (micro:bit → 컨트롤러, indicate) | `6e400002-b5a3-f393-e0a9-e50e24dcca9e` |

명령은 **한 줄(`\n`) 단위**입니다.

| 명령 | 의미 |
| --- | --- |
| `M,<left>,<right>` | 왼쪽/오른쪽 바퀴 속도, `-100` ~ `100` (예: `M,80,-80`) |
| `S` | 정지 |
| `B` | 삐 (경적) |
| `P` | PING → `PONG` 응답 |

- 컨트롤러는 이동 중 **약 80ms 마다** 같은 명령을 반복해서 보냅니다.
- 로봇은 마지막 명령 후 **0.5초**가 지나면 **자동으로 정지**합니다.
  (휴대폰이 멀어지거나 브라우저 탭이 꺼져도 차가 계속 달리지 않습니다)

---

## 6. 동작을 바꾸고 싶을 때

| 바꾸고 싶은 것 | 위치 |
| --- | --- |
| 대각선 때 안쪽 바퀴 비율 | `web/index.html` → `computeSpeeds()` 의 `base * 0.35` |
| 제자리 회전 최소 출력 | `web/index.html` → `Math.max(60, base)` |
| 안전 정지 시간 | `firmware/main.ts` → `SAFETY_TIMEOUT_MS` |
| 모터 최대 출력(255 기준) | `firmware/main.ts` → `writeMotor()` |
| 바퀴가 반대로 돌 때 | `firmware/main.ts` → `drive()` 에서 `REG_LEFT` / `REG_RIGHT` 를 서로 바꾸기 |

펌웨어를 고친 뒤에는 꼭 다시 빌드하세요 (`npm run build` 또는 `scripts\build-firmware.ps1`).

마퀸의 모터 프로토콜은 다음 3바이트입니다 (I2C `0x10`).

```
[0x00 = 왼쪽 | 0x02 = 오른쪽] [0 = 정방향, 1 = 역방향] [0 ~ 255]
```

---

## 7. 문제 해결

| 증상 | 해결 |
| --- | --- |
| 연결 목록에 micro:bit가 안 보임 | ① 최신 `binary.hex` 를 넣었는지 확인 (페어링 불필요 설정이 없는 옛 펌웨어는 목록에 나타나지 않음) ② micro:bit 전원을 껐다 켜기 ③ 다른 기기·앱(MakeCode, micro:bit 앱, 윈도우 블루투스 설정)이 이미 연결 중인지 확인 ④ 그래도 안 되면 A와 B를 함께 누른 채 리셋 버튼을 눌렀다 떼서 페어링 모드로 진입 후 다시 시도 |
| 연결 시 숫자 입력 창이 뜸 | 이 펌웨어는 보통 PIN이 필요 없습니다. 창이 뜨면 micro:bit LED의 패턴/숫자를 그대로 입력하세요 |
| `Authentication failed` / `Insufficient Authentication` / `not permitted` | 윈도우에 **남아 있는 옛 페어링 기록** 때문에 생깁니다. 설정 > Bluetooth에서 `micro:bit`를 **제거** → 블루투스 껐다 켜기 → 컨트롤러 새로고침 후 다시 연결. (이 펌웨어는 페어링이 필요 없습니다) |
| `[UART 서비스 찾기] GATT Server is disconnected` | 연결 직후 다른 앱/탭이 끼어들었거나 micro:bit가 재부팅된 경우입니다. 다른 블루투스 앱을 모두 닫고 **다시 연결**하세요 |
| 연결은 되는데 `READY` 가 안 옴 | 펌웨어가 안 들어갔거나 다른 프로그램이 들어가 있음 → 1단계 다시 |
| `이 브라우저는 Web Bluetooth를 지원하지 않습니다` | Chrome/Edge로 열기. 아이폰은 Bluefy |
| `보안 연결(https/localhost)이 아닙니다` | `localhost` 또는 https 주소로 접속 |
| 차가 안 움직임 | 배터리 전압 확인(마퀸은 AAA 3개 또는 3.7V 리튬), USB 전원만으로는 모터가 약할 수 있음 |
| 차가 반대로 감 | 6번 표의 "바퀴가 반대로 돌 때" 참고 |
| 잠깐 갔다가 멈춤 | 0.5초 자동 정지가 동작한 것. 브라우저 탭이 백그라운드면 명령 전송이 멈출 수 있음 |
| 빌드가 `getaddrinfo ENOTFOUND` 로 실패 | `firmware/mkc.json` 의 주소 끝에 `/` 가 있는지 확인 (`https://makecode.microbit.org/`). 인터넷 연결도 확인 |
| 빌드 도구가 내려받은 컴파일러를 최신으로 바꾸고 싶음 | `firmware` 폴더에서 `npx mkc -u` (캐시를 강제로 새로 받음) |

---

## 8. GitHub에 올리기

처음 한 번만:

```powershell
git init -b main
git add .
git commit -m "Add micro:bit Maqueen BLE controller"
git remote add origin https://github.com/<사용자>/<저장소>.git
git push -u origin main
```

이후 유지보수:

```powershell
git add -A
git commit -m "변경 내용"
git push
```

- 푸시하면 `.github/workflows/build-firmware.yml` 이 `.hex` 를 자동으로 빌드해서
  Actions 실행 페이지의 **Artifacts** 에 올립니다. (저장소에는 `.hex` 를 넣지 않습니다)
- `web/` 을 고쳐 푸시하면 `.github/workflows/deploy-web.yml` 이 **GitHub Pages** 로 배포합니다.
  처음 한 번은 Settings → **Pages** → Source 를 **GitHub Actions** 로 설정하세요.
- 만든 `.hex` 를 배포하려면 GitHub **Releases** 에 `binary.hex` 를 첨부하면 됩니다.

빌드·프로토콜·주의사항은 [CONTRIBUTING.md](CONTRIBUTING.md) 에 정리해 두었습니다.

---

## 참고

- 로컬 빌드는 Microsoft 의 공식 CLI 인 **`makecode`(mkc)** 를 사용합니다.
  MakeCode 웹 에디터의 컴파일러를 내려받아 Node.js 에서 실행하는 방식이라 C++ 툴체인이 필요 없습니다.
- 마퀸 **Plus / V5** 는 모터 I2C 레지스터가 달라서 `writeMotor()` 부분을 수정해야 합니다.
  (Plus 계열은 DFRobot의 `pxt-DFRobot_MaqueenPlus_v20` 확장을 참고)
- micro:bit는 블루투스 연결을 **한 개만** 허용합니다.
- 이 프로젝트는 micro:bit의 **Bluetooth UART 서비스**만 사용하므로 별도 앱 설치가 필요 없습니다.
- **보안은 Open Link(페어링 없음):** 근처의 누구나 이 차에 연결할 수 있습니다 (한 번에 한 대만).
  더 엄격하게 하려면 `firmware/pxt.json` 의 `yotta.config` 에서 `open` 을 `0` 으로,
  `security_level` 을 `SECURITY_MODE_ENCRYPTION_WITH_MITM` 으로 바꿔 빌드하세요.
  이 경우 micro:bit BLE 스택이 특성 접근에 암호화를 요구하므로 **페어링이 필수**가 되고,
  연결할 때 micro:bit LED에 표시되는 패턴을 입력해야 합니다.
