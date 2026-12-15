/**
 * ============================================================================
 *  Maqueen BLE 컨트롤러  (로봇 쪽 = micro:bit 에 넣는 프로그램)
 * ============================================================================
 *
 *  넣는 방법 (이 컴퓨터에서 빌드 — 권장)
 *    1. 프로젝트 폴더의 build-firmware.ps1 실행
 *       (또는 firmware 폴더에서  npm install  →  npm run build)
 *    2. firmware/built/binary.hex 를 MICROBIT 드라이브로 복사
 *
 *  넣는 방법 (MakeCode 사이트 이용)
 *    1. https://makecode.microbit.org 접속 → 새 프로젝트
 *    2. 왼쪽 위 "JavaScript" 탭으로 전환
 *    3. 이 파일 내용을 전부 복사해서 붙여넣기
 *    4. "다운로드" → 받은 .hex 파일을 MICROBIT 드라이브로 복사
 *
 *  확장(extension) 필요 없음!
 *    Maqueen 의 모터 드라이버는 I2C(0x10)로 제어합니다.
 *      [0x00 = 왼쪽 | 0x02 = 오른쪽] [0 = 정방향, 1 = 역방향] [0~255]
 *
 *  Bluetooth UART (Nordic UART Service) 로 한 줄(\n) 단위 명령을 받습니다.
 *      M,<left>,<right>   왼/오른쪽 바퀴 속도  -100 ~ 100   (예: M,80,-80)
 *      S                  정지
 *      B                  삐 (경적)
 *      P                  PING → PONG 응답
 *
 *  안전장치
 *    마지막 명령을 받은 뒤 0.5초 동안 명령이 없으면 자동으로 멈춥니다.
 *    (휴대폰이 멀어지거나 브라우저 탭이 꺼져도 차가 계속 달리지 않음)
 * ============================================================================
 */

const MAQUEEN_ADDR = 0x10
const REG_LEFT = 0x00
const REG_RIGHT = 0x02
const SAFETY_TIMEOUT_MS = 500

let speedLeft = 0
let speedRight = 0
let lastCommandAt = 0
let isConnected = false
let lastIconKey = ""

// 블루투스 이벤트 처리 안에서는 오래 걸리는 일을 하지 않는다.
// (경적/응답 전송은 메인 루프에서 처리 → BLE 스택 과부하 방지)
let beepRequested = false
let pendingReply = ""

/* ---------------------------------------------------------------------------
 *  LED 표시
 * ------------------------------------------------------------------------- */

const ICON_UP = [
    "..#..",
    ".###.",
    "#.#.#",
    "..#..",
    "..#.."
]
const ICON_DOWN = [
    "..#..",
    "..#..",
    "#.#.#",
    ".###.",
    "..#.."
]
const ICON_LEFT = [
    "..#..",
    ".#...",
    "#####",
    ".#...",
    "..#.."
]
const ICON_RIGHT = [
    "..#..",
    "...#.",
    "#####",
    "...#.",
    "..#.."
]
const ICON_STOP = [
    ".....",
    ".###.",
    ".###.",
    ".###.",
    "....."
]
const ICON_WAIT = [
    ".....",
    ".....",
    "..#..",
    ".....",
    "....."
]

function paint(rows: string[]) {
    basic.clearScreen()
    for (let y = 0; y < 5; y++) {
        const row = rows[y]
        for (let x = 0; x < 5; x++) {
            if (row.charAt(x) == "#") {
                led.plot(x, y)
            }
        }
    }
}

function currentIconKey(): string {
    if (!isConnected) return "wait"
    if (speedLeft == 0 && speedRight == 0) return "stop"
    const sum = speedLeft + speedRight
    if (sum > 0) return "up"
    if (sum < 0) return "down"
    return speedLeft > 0 ? "right" : "left"
}

function drawIcon() {
    const key = currentIconKey()
    if (key == lastIconKey) return
    lastIconKey = key
    if (key == "up") paint(ICON_UP)
    else if (key == "down") paint(ICON_DOWN)
    else if (key == "left") paint(ICON_LEFT)
    else if (key == "right") paint(ICON_RIGHT)
    else if (key == "stop") paint(ICON_STOP)
    else paint(ICON_WAIT)
}

/* ---------------------------------------------------------------------------
 *  모터 제어
 * ------------------------------------------------------------------------- */

function clampSpeed(value: number): number {
    if (isNaN(value)) return 0
    if (value > 100) return 100
    if (value < -100) return -100
    return Math.round(value)
}

function writeMotor(reg: number, speed: number) {
    let dir = 0
    let mag = speed
    if (mag < 0) {
        dir = 1
        mag = -mag
    }
    let pwm = Math.round(mag * 255 / 100)
    if (pwm > 255) pwm = 255

    const buf = pins.createBuffer(3)
    buf[0] = reg
    buf[1] = dir
    buf[2] = pwm
    pins.i2cWriteBuffer(MAQUEEN_ADDR, buf)
}

// 왼쪽/오른쪽 바퀴 속도(-100~100)를 한 번에 지정
function drive(left: number, right: number) {
    speedLeft = clampSpeed(left)
    speedRight = clampSpeed(right)
    writeMotor(REG_LEFT, speedLeft)
    writeMotor(REG_RIGHT, speedRight)
}

/* ---------------------------------------------------------------------------
 *  명령 처리
 * ------------------------------------------------------------------------- */

function handleLine(raw: string) {
    const line = raw.trim()
    if (line.length == 0) return

    const parts = line.split(",")
    const cmd = parts[0].trim().toUpperCase()
    lastCommandAt = control.millis()

    if (cmd == "M" && parts.length >= 3) {
        drive(parseFloat(parts[1]), parseFloat(parts[2]))
    } else if (cmd == "S" || cmd == "STOP") {
        drive(0, 0)
    } else if (cmd == "B") {
        beepRequested = true
    } else if (cmd == "P") {
        pendingReply = "PONG"
    }
}

/* ---------------------------------------------------------------------------
 *  시작
 * ------------------------------------------------------------------------- */

bluetooth.onUartDataReceived(serial.delimiters(Delimiters.NewLine), function () {
    handleLine(bluetooth.uartReadUntil(serial.delimiters(Delimiters.NewLine)))
})

bluetooth.onBluetoothConnected(function () {
    isConnected = true
    lastCommandAt = control.millis()
    pendingReply = "READY"
})

bluetooth.onBluetoothDisconnected(function () {
    isConnected = false
    drive(0, 0)
})

// 블루투스 UART 시작 + 모터 정지
bluetooth.startUartService()
drive(0, 0)

// 시작 알림: 체크 표시 (이후에는 대기 상태를 가운데 점으로 표시)
basic.showIcon(IconNames.Yes)
basic.clearScreen()
lastIconKey = ""

// 신호가 끊기면 자동 정지 + 화면 갱신 + 대기 중인 응답 처리
basic.forever(function () {
    if ((speedLeft != 0 || speedRight != 0) && control.millis() - lastCommandAt > SAFETY_TIMEOUT_MS) {
        drive(0, 0)
    }

    if (beepRequested) {
        beepRequested = false
        music.playTone(880, 100)
    }

    if (pendingReply.length > 0) {
        const reply = pendingReply
        pendingReply = ""
        bluetooth.uartWriteLine(reply)
    }

    drawIcon()
    basic.pause(50)
})
