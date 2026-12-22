// 게임 월드는 480×270 픽셀(도트 1칸 = 1픽셀)로 계산하고, 화면에서는 확대만 한다.
export const W = 480
export const H = 270

// 탄도: 같은 각도·파워·바람이면 항상 같은 곳에 떨어지도록 고정 간격으로만 계산한다.
export const GRAVITY = 180 // px/s²
export const POWER_TO_SPEED = 3.1 // 파워 100 → 310 px/s
export const WIND_ACCEL = 5 // 바람 1칸당 수평 가속도 px/s²
export const WIND_MAX = 10
export const SIM_DT = 1 / 240
export const PATH_EVERY = 4 // 4스텝마다 기록 → 초당 60개
export const PATH_FPS = 240 / PATH_EVERY
export const MAX_FLIGHT_TIME = 14

// 이동
export const MOVE_BUDGET = 48 // 한 턴에 걸을 수 있는 거리(px)
export const MOVE_SPEED = 30 // px/s
export const MAX_STEP_UP = 3 // 1px 옆으로 갈 때 오를 수 있는 높이

// 체력·피해
export const BASE_HP = 100
export const DIRECT_DAMAGE = 25 // 직격 4방이면 쓰러짐
export const SPLASH_RADIUS = 16
export const SPLASH_MAX = 12
export const CRATER_RADIUS = 8

// 조작
export const POWER_RATE = 50 // 초당 파워 증가량 (2초면 100)
export const ANGLE_RATE = 30 // ↑↓를 누르고 있을 때 초당 각도 변화

// 지형
export const SEA_Y = 250
export const ISLAND_LEFT = 12
export const ISLAND_RIGHT = W - 12

// 캐릭터 판정 상자 (발 위치 기준)
export const HIT_HALF_W = 5
export const HIT_H = 21

export const ONLINE_TURN_TIME = 30
export const NET_VERSION = 1
