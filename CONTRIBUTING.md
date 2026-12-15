# 기여 / 유지보수 안내

이 문서는 이 저장소를 **계속 고쳐 쓰는 사람**을 위한 메모입니다.
사용 방법은 [README.md](README.md) 를 보세요.

---

## 1. 준비물

| 용도 | 필요한 것 |
| --- | --- |
| 펌웨어 빌드 | Node.js 18 이상 (C++ 툴체인 불필요) |
| 펌웨어 업로드 | micro:bit + USB 케이블 (MICROBIT 드라이브) |
| 컨트롤러 실행 | Chrome 또는 Edge (Web Bluetooth) |
| 휴대폰 테스트 | 안드로이드 Chrome / 아이폰 Bluefy |

## 2. 처음 한 번

```powershell
cd firmware
npm install
npm run build
```

`npm run build` 는 Microsoft MakeCode CLI(`mkc`)를 사용합니다.
첫 실행 때 MakeCode 컴파일러를 내려받고, 이후에는 캐시를 씁니다.

## 3. 폴더별 역할

```text
firmware/main.ts   로봇 쪽 프로그램 (BLE UART 수신 + I2C 모터 제어)
firmware/pxt.json  MakeCode 프로젝트 설정 (블루투스 보안/화이트리스트)
firmware/mkc.json  로컬 빌드가 바라보는 MakeCode 에디터 주소
web/index.html     컨트롤러 한 파일 (화면 + 스타일 + Web Bluetooth 로직)
scripts/           윈도우에서 더블클릭으로 쓰는 편의 스크립트
.github/workflows/ 푸시 시 .hex 빌드 / web 배포
```

## 4. 동작 구조

### 펌웨어

1. 부팅 → 화면에 체크 표시 → 가운데 점
2. `bluetooth.onUartDataReceived` 로 **줄(`\n`) 단위** 명령 수신
3. `basic.forever` 에서
   - 마지막 명령 후 `SAFETY_TIMEOUT_MS`(0.5초) 지나면 자동 정지
   - 경적/응답 전송처럼 시간이 걸리는 일을 처리
   - 방향 아이콘 갱신

블루투스 이벤트 핸들러 안에서는 **오래 걸리는 작업을 하지 않습니다.**
(소리 재생이나 UART 쓰기를 그 자리에서 하면 스택이 밀려 `070` 패닉이 날 수 있습니다)

### 모터 (마퀸, I2C `0x10`)

```text
[0x00 = 왼쪽 | 0x02 = 오른쪽] [0 = 정방향, 1 = 역방향] [0 ~ 255]
```

`drive(left, right)` 가 `-100 ~ 100` 을 받아 위 3바이트로 변환합니다.

### 컨트롤러

- `hold{w,a,s,d}` 에 **누른 개수(refcount)** 를 저장 → 키보드와 터치 멀티터치를 함께 처리
- `computeSpeeds()` 가 좌/우 바퀴 속도 계산 (제자리 회전, 대각선)
- `pump()` 가 `M,l,r\n` 전송. 이동 중 80ms 간격, 정지는 즉시
- `sendText()` 는 **최신 명령 하나만** 유지합니다 (밀린 옛 명령이 늦게 도착하는 것을 방지)
- 연결 시 `P\n` 을 보내 `PONG` 으로 왕복을 확인한 뒤 `READY` 로그 표시

## 5. 통신 프로토콜

| 항목 | UUID |
| --- | --- |
| Service | `6e400001-b5a3-f393-e0a9-e50e24dcca9e` |
| 명령 (컨트롤러 → micro:bit, write) | `6e400003-b5a3-f393-e0a9-e50e24dcca9e` |
| 응답 (micro:bit → 컨트롤러, indicate) | `6e400002-b5a3-f393-e0a9-e50e24dcca9e` |

| 명령 | 의미 |
| --- | --- |
| `M,<left>,<right>` | 바퀴 속도 `-100 ~ 100` |
| `S` | 정지 |
| `B` | 경적 |
| `P` | PING → `PONG` |

## 6. 꼭 알아야 할 함정

### (1) micro:bit 의 UART 특성 방향이 반대

일반 Nordic UART 예제는 `0002` 에 쓰고 `0003` 을 구독하지만,
**micro:bit(codal)은 반대**입니다. `firmware/built/codal.json` 없이도
`codal_uart.cpp` 의 `charUUID[mbbs_cIdxCOUNT]` 에서 확인할 수 있습니다.

```c
// MICROBIT_BLE_NORDIC_STYLE_UART 가 꺼져 있으면
charUUID = { 0x0002, 0x0003 };  // RX=0002, TX=0003
```

방향을 반대로 쓰면 다음 오류가 납니다.

- `0003` 에 알림 구독 → `GATT Error: Not supported` (알림 속성 없음)
- `0002` 에 쓰기 → `GATT operation not permitted` (쓰기 속성 없음)

### (2) 보안 설정이 특성 권한에 그대로 적용됨

V2 BLE 스택은 `MICROBIT_BLE_SECURITY_MODE` 를 특성 접근 권한으로 씁니다.

```c
params.write_access      = (security_req_t) MICROBIT_BLE_SECURITY_MODE;
params.cccd_write_access = (security_req_t) MICROBIT_BLE_SECURITY_MODE;
```

| 설정 | 결과 |
| --- | --- |
| `SECURITY_MODE_ENCRYPTION_OPEN_LINK` (`open: 1`) | 페어링 없이 연결·조작 가능 |
| `SECURITY_MODE_ENCRYPTION_NO_MITM` | `SEC_JUST_WORKS` → **페어링 강제**, 없으면 `Insufficient Authentication` |
| `SECURITY_MODE_ENCRYPTION_WITH_MITM` | PIN 입력 페어링 강제 |

이 프로젝트는 **Open Link** 입니다. 보안을 올리면 사용자가 반드시 페어링해야 하므로
README 의 연결 절차도 함께 고쳐야 합니다.

### (3) 펌웨어를 새로 쓰면 페어링 키가 사라짐

예전에 페어링한 기록이 윈도우에 남아 있으면, 새 펌웨어와 키가 맞지 않아
`Authentication failed` 가 납니다. 설정 > Bluetooth에서 `micro:bit` 를 **제거**한 뒤
다시 연결하세요. Open Link 펌웨어에서는 페어링 기록 자체가 방해가 됩니다.

### (4) `070` 패닉

`070` 은 micro:bit 펌웨어의 **블루투스 스택 패닉**입니다. 하드웨어 고장이 아니고,
패닉 후 자동 재부팅되어 가운데 점으로 돌아옵니다. 주요 원인은

- 여러 클라이언트가 동시에 접속 (Chrome + Python + PowerShell 등)
- BLE 이벤트 핸들러 안에서 긴 작업 (소리, 대량 전송)

디버깅할 때는 **한 번에 한 클라이언트만** 붙이세요.

### (5) `mkc.json` 주소 끝의 `/`

`"targetWebsite": "https://makecode.microbit.org/"` 에서 `/` 를 빼면
`getaddrinfo ENOTFOUND makecode.microbit.org---asseteditor` 로 빌드가 실패합니다.

### (6) 윈도우 Chrome 은 자동 페어링을 하지 않음

Chromium 이슈로 윈도우에서는 BLE 기기를 OS 수준에서 페어링하지 않습니다.
Open Link 펌웨어는 이 문제가 없지만, 보안을 올린 펌웨어로 바꾸면
윈도우 사용자는 설정에서 직접 페어링해야 합니다.

## 7. 코드 스타일

- 인코딩 UTF-8, 줄바꿈 **LF** (`.editorconfig` 참고)
- TypeScript / JSON / PowerShell: 공백 4칸
- HTML / CSS / JS / SVG: 공백 2칸
- 주석은 한국어로 작성합니다
- `web/index.html` 은 **단일 파일**로 유지합니다 (빌드 도구 없이 배포하기 위해)

## 8. 변경 후 확인 목록

1. `cd firmware && npm run build` → `Build OK`
2. `web/index.html` 의 인라인 스크립트 문법 확인
   (예: `<script>` 내용을 임시 `.js` 로 저장 후 `node --check`)
3. `.hex` 를 micro:bit 에 넣고 전원을 껐다 켜기
4. 컨트롤러 연결 → 로그에 `← READY`, `← PONG`
5. `W/A/S/D` 주행, 키를 **짧게** 눌렀을 때 더 가지 않는지 확인
6. 연결을 끊거나 탭을 닫았을 때 0.5초 안에 멈추는지 확인

## 9. 배포

- 푸시하면 Actions 가 `.hex` 를 빌드해 Artifacts 로 올립니다
- `web/` 변경은 GitHub Pages 로 자동 배포됩니다 (Settings → Pages → GitHub Actions)
- 사용자에게 줄 빌드는 **Releases** 에 `binary.hex` 를 첨부하세요
