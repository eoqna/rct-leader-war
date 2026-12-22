export type LeaderId = 'kr' | 'kp' | 'us' | 'fr' | 'jp' | 'cn' | 'ru' | 'uk'
export type Outfit = 'suit' | 'mao' | 'jacket'

/**
 * 도트 팔레트 문자
 *  O 외곽선  H 머리카락  h 머리 하이라이트  k 짧게 민 옆머리
 *  S 피부  s 피부 그늘  W 흰자  P 눈동자  B 눈썹  M 입
 */
export interface LeaderLook {
  head: string[] // 16×13
  hair: string
  hairLight: string
  buzz?: string
  skin: string
  skinShade: string
  eye: string
  brow: string
  mouth: string
  outfit: Outfit
  coat: string
  coatShade: string
  shirt: string
  tie: string | null
  longTie?: boolean
  pants: string
}

export interface Leader {
  id: LeaderId
  name: string
  country: string
  title: string
  taunt: string
  throwable: string
  accent: string
  look: LeaderLook
}

// 공통 얼굴 아랫부분 (6~12행)
const FACE_LOWER = [
  '.OSSBBSSSSBBSSO.',
  '.OSSWPSSSSWPSSO.',
  'OsSSSSSSSSSSSSsO',
  '.OSSSSSssSSSSSO.',
  '.OSSSSMMMMSSSSO.',
  '..OSSSSSSSSSSO..',
  '...OOOOOOOOOO...',
]

export const LEADERS: Leader[] = [
  {
    id: 'kr',
    name: '이태명',
    country: '한국',
    title: '대통령',
    taunt: '이태명은 합니다. 명중도 합니다!',
    throwable: '돌멩이',
    accent: '#0047a0',
    look: {
      head: [
        '....OOOOOOOO....',
        '...OHHHHHHHHO...',
        '..OHHHHHHhhHHO..',
        '..OHHHHHHHHhHO..',
        '.OHHHHHHHHHHHHO.',
        '.OHSSSSSHHHHHHO.',
        ...FACE_LOWER,
      ],
      hair: '#1b1b24',
      hairLight: '#3d3d4f',
      skin: '#f2c7a0',
      skinShade: '#d9a57e',
      eye: '#2b1d14',
      brow: '#1b1b24',
      mouth: '#9c4a3c',
      outfit: 'suit',
      coat: '#233a6b',
      coatShade: '#182850',
      shirt: '#ffffff',
      tie: '#4da3ff',
      pants: '#1a2747',
    },
  },
  {
    id: 'kp',
    name: '초콜릿',
    country: '북한',
    title: '국무위원장',
    taunt: '내래 뜨거운 맛을 보여주갓어!',
    throwable: '돌멩이',
    accent: '#ed1c27',
    look: {
      head: [
        '....OOOOOOOO....',
        '...OHHHHHHHHO...',
        '..OHHHhhhHHHHO..',
        '..OkHHHHHHHHkO..',
        '.OkkHHHHHHHHkkO.',
        '.OkSSSSSSSSSSkO.',
        ...FACE_LOWER,
      ],
      hair: '#15151c',
      hairLight: '#3a3a46',
      buzz: '#6e5d55',
      skin: '#f0c39b',
      skinShade: '#d6a079',
      eye: '#2b1d14',
      brow: '#15151c',
      mouth: '#9c4a3c',
      outfit: 'mao',
      coat: '#2b2b33',
      coatShade: '#1c1c22',
      shirt: '#2b2b33',
      tie: null,
      pants: '#24242b',
    },
  },
  {
    id: 'us',
    name: '도람프',
    country: '미국',
    title: '대통령',
    taunt: '돌을 다시 위대하게! 날 믿어!',
    throwable: '돌멩이',
    accent: '#b22234',
    look: {
      head: [
        '...OOOOOOOOOO...',
        '..OHHHHHHHHHHO..',
        '.OHHhhhhhHHHHHO.',
        '.OHHHHHHHHhhHHHO',
        'OHHHHHHHHHHHHHHO',
        '.OHHHHHHHHHHSSO.',
        '.OSSBBSSSSBBSSO.',
        '.OSSWPSSSSWPSSO.',
        'OsSSSSSSSSSSSSsO',
        '.OSSSSSssSSSSSO.',
        '.OSSSSSMMSSSSSO.',
        '..OSSSSSSSSSSO..',
        '...OOOOOOOOOO...',
      ],
      hair: '#ffd34d',
      hairLight: '#fff2a8',
      skin: '#f5c49a',
      skinShade: '#dca37a',
      eye: '#3d7bff',
      brow: '#d9a92a',
      mouth: '#b0503f',
      outfit: 'suit',
      coat: '#2f55c4',
      coatShade: '#213f99',
      shirt: '#ffffff',
      tie: '#e03131',
      longTie: true,
      pants: '#1f3a8a',
    },
  },
  {
    id: 'fr',
    name: '마카롱',
    country: '프랑스',
    title: '대통령',
    taunt: '봉주르~ 우아하게 맞혀 주지!',
    throwable: '돌멩이',
    accent: '#0055a4',
    look: {
      head: [
        '....OOOOOOOO....',
        '...OHHHHHHHHO...',
        '..OHHhhhHHHHHO..',
        '..OHHHHHHHHHHO..',
        '.OHHHHHHHHHHHHO.',
        '.OHHSSSSSSSSHHO.',
        '.OSSBBSSSSBBSSO.',
        '.OSSWPSSSSWPSSO.',
        'OsSSSSSSSSSSSSsO',
        '.OSSSSSssSSSSSO.',
        '.OSSSMMMMMMSSSO.',
        '..OSSSSSSSSSSO..',
        '...OOOOOOOOOO...',
      ],
      hair: '#7a4b2a',
      hairLight: '#a3703f',
      skin: '#f3c8a2',
      skinShade: '#d9a680',
      eye: '#3d7bff',
      brow: '#6a4024',
      mouth: '#a3483a',
      outfit: 'suit',
      coat: '#3a3f4f',
      coatShade: '#2a2e3b',
      shirt: '#ffffff',
      tie: '#15151f',
      pants: '#2c3040',
    },
  },
  {
    id: 'jp',
    name: '다카이찌',
    country: '일본',
    title: '총리',
    taunt: '던지고 던지고 던지고 던지고 던지겠습니다!',
    throwable: '돌멩이',
    accent: '#bc002d',
    look: {
      head: [
        '....OOOOOOOO....',
        '...OHHHHHHHHO...',
        '..OHHHHHHhhHHO..',
        '.OHHHHHHHHHHHHO.',
        '.OHHHHHHHHHHHHO.',
        'OHHHHSSSSSSHHHHO',
        'OHHSBBSSSSBBSHHO',
        'OHHSWPSSSSWPSHHO',
        'OHHSSSSSSSSSSHHO',
        'OHHSSSSssSSSSHHO',
        'OHHSSSSMMSSSSHHO',
        'OHHHSSSSSSSSHHHO',
        '.OOOOOOOOOOOOOO.',
      ],
      hair: '#3a2418',
      hairLight: '#63402b',
      skin: '#f4caa6',
      skinShade: '#dba886',
      eye: '#2b1d14',
      brow: '#3a2418',
      mouth: '#c0394a',
      outfit: 'jacket',
      coat: '#1f5c7a',
      coatShade: '#164660',
      shirt: '#ffffff',
      tie: null,
      pants: '#173f55',
    },
  },
  {
    id: 'cn',
    name: '핑핑이',
    country: '중국',
    title: '국가주석',
    taunt: '핑핑~ 일대일로 돌 배송 출발!',
    throwable: '돌멩이',
    accent: '#de2910',
    look: {
      head: [
        '....OOOOOOOO....',
        '...OHHhHHhHHO...',
        '..OHHhHHhHHHHO..',
        '..OHHHHHHHHHHO..',
        '.OHHHHHHHHHHHHO.',
        '.OHSSSSSSSSSSHO.',
        '.OSSBBSSSSBBSSO.',
        '.OSSWPSSSSWPSSO.',
        'OsSSSSSSSSSSSSsO',
        '.OSSSSSssSSSSSO.',
        '.OSSSMSSSSMSSSO.',
        '..OSSSMMMMSSSO..',
        '...OOOOOOOOOO...',
      ],
      hair: '#121218',
      hairLight: '#41414f',
      skin: '#f2c6a0',
      skinShade: '#d8a47e',
      eye: '#2b1d14',
      brow: '#121218',
      mouth: '#9c4a3c',
      outfit: 'suit',
      coat: '#262a33',
      coatShade: '#1a1d24',
      shirt: '#ffffff',
      tie: '#e03131',
      pants: '#1e2129',
    },
  },
  {
    id: 'ru',
    name: '푸딩',
    country: '러시아',
    title: '대통령',
    taunt: '시베리아보다 차가운 돌맛을 보여주지.',
    throwable: '돌멩이',
    accent: '#0039a6',
    look: {
      head: [
        '....OOOOOOOO....',
        '...OHhHHHHhHO...',
        '..OHHSSSSSSHHO..',
        '..OHSSSSSSSSHO..',
        '.OHSSSSSSSSSSHO.',
        '.OSSSSSSSSSSSSO.',
        '.OSSBBSSSSBBSSO.',
        '.OSSWPSSSSWPSSO.',
        'OsSSSSSSSSSSSSsO',
        '.OSSSSSssSSSSSO.',
        '.OSSSSSMMSSSSSO.',
        '..OSSSSSSSSSSO..',
        '...OOOOOOOOOO...',
      ],
      hair: '#d8c08a',
      hairLight: '#f2e2b8',
      skin: '#f4cdb0',
      skinShade: '#dbab8e',
      eye: '#3d7bff',
      brow: '#b89a60',
      mouth: '#a0544a',
      outfit: 'suit',
      coat: '#4a4d57',
      coatShade: '#383a42',
      shirt: '#ffffff',
      tie: '#7a1f2b',
      pants: '#33353d',
    },
  },
  {
    id: 'uk',
    name: '앤디 버남',
    country: '영국',
    title: '총리',
    taunt: '티타임 전에 끝내 주지!',
    throwable: '돌멩이',
    accent: '#c8102e',
    look: {
      head: [
        '....OOOOOOOO....',
        '...OHHHHHHHHO...',
        '..OHhHHHHHHHHO..',
        '..OHHhHHHHHHHO..',
        '.OHHHHHHHHHHHHO.',
        '.OHHHSSSSSSSHHO.',
        '.OSBBBSSSSBBBSO.',
        '.OSSWPSSSSWPSSO.',
        'OsSSSSSSSSSSSSsO',
        '.OSSSSSssSSSSSO.',
        '.OSSSSMMMMSSSSO.',
        '..OSSSSSSSSSSO..',
        '...OOOOOOOOOO...',
      ],
      hair: '#4a3022',
      hairLight: '#74503a',
      skin: '#f3c8a4',
      skinShade: '#daa682',
      eye: '#4a3326',
      brow: '#2a1a12',
      mouth: '#a3483a',
      outfit: 'suit',
      coat: '#1e2d4f',
      coatShade: '#152140',
      shirt: '#ffffff',
      tie: '#b8323a',
      pants: '#18243f',
    },
  },
]

const BY_ID = new Map(LEADERS.map((l) => [l.id, l]))

export function getLeader(id: LeaderId): Leader {
  const leader = BY_ID.get(id)
  if (!leader) throw new Error(`알 수 없는 정상: ${id}`)
  return leader
}

export function isLeaderId(value: unknown): value is LeaderId {
  return typeof value === 'string' && BY_ID.has(value as LeaderId)
}
