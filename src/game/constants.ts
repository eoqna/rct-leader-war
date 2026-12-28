// 게임 월드는 480×270 픽셀(도트 1칸 = 1픽셀)로 계산하고, 화면에서는 확대만 한다.
export const W = 480
export const H = 270

// 탄도: 같은 각도·파워·바람이면 항상 같은 곳에 떨어지도록 고정 간격으로만 계산한다.
export const GRAVITY = 180 // px/s²
export const POWER_TO_SPEED = 3.1 // 파워 100 → 310 px/s
// 바람: 가장 센 맞바람에서도 섬 끝에서 끝까지 거의 다 닿도록 맞춘 값이다. 둘 중 하나라도 키우면 못 닿는 지형이 금방 늘어난다
export const WIND_ACCEL = 3 // 바람 1칸당 수평 가속도 px/s²
export const WIND_MAX = 8
export const SIM_DT = 1 / 240
export const PATH_EVERY = 4 // 4스텝마다 기록 → 초당 60개
export const PATH_FPS = 240 / PATH_EVERY
export const MAX_FLIGHT_TIME = 14

// 이동
export const MOVE_BUDGET = 48 // 한 턴에 걸을 수 있는 거리(px)
export const MOVE_SPEED = 30 // px/s
export const MAX_STEP_UP = 10 // 1px 옆으로 갈 때 오를 수 있는 높이. 구덩이 하나에서는 걸어 나올 수 있어야 붕괴를 피할 수 있다
export const MAX_STEP_DOWN = 3 // 이보다 낮아지면 걷지 않고 떨어진다

// 체력·피해
export const BASE_HP = 100
export const DIRECT_DAMAGE = 25 // 직격 4방이면 쓰러짐
export const SPLASH_RADIUS = 16
export const SPLASH_MAX = 12
export const CRATER_RADIUS = 8
export const POWER_ITEM_MULT = 1.5 // 파워 아이템을 쓴 턴의 피해 배수

// 조작
export const POWER_RATE = 50 // 초당 파워 증가량 (2초면 100)
export const ANGLE_RATE = 30 // ↑↓를 누르고 있을 때 초당 각도 변화

// 지형
export const SEA_Y = 250
export const ISLAND_LEFT = 12
export const ISLAND_RIGHT = W - 12

// 섬 붕괴: 판이 길어지면 섬 양 끝이 한 줄씩 바다로 무너지고, 끝까지 가면 섬이 모두 사라진다
export const COLLAPSE_FIRST_TURN = 10 // 이 턴이 끝나면 처음 무너짐 (둘이 5번씩 던진 뒤)
export const COLLAPSE_EVERY = 2 // 그 뒤로 몇 턴마다 (2 = 둘이 한 번씩 던질 때마다)
export const COLLAPSE_WIDTH = 24 // 한 번에 한쪽에서 사라지는 줄 수(px)
export const COLLAPSE_LINE_TIME = 0.05 // 한 줄이 무너지는 간격(초)

// 캐릭터 판정 상자 (발 위치 기준)
export const HIT_HALF_W = 5
export const HIT_H = 21

// 머리 위 이름표 (화면 요소라서 캔버스 그림을 가린다)
export const NAME_TAG_Y = 30 // 발에서 이름표 아래쪽까지
export const NAME_TAG_H = 12

export const ONLINE_TURN_TIME = 30
export const NET_VERSION = 2
