import type { LeaderId } from './leaders.ts'

/** 도트 그림. rows의 글자를 colors에서 찾아 칠하고, '.'은 투명 */
export interface PixelArt {
  rows: string[]
  colors: Record<string, string>
}

export interface Food extends PixelArt {
  name: string
}

const O = '#1a1424'

/** 정상마다 던지는 음식 (그림은 바깥 테두리까지 포함한 크기) */
export const FOODS: Record<LeaderId, Food> = {
  kr: {
    name: '뚝배기 김치찌개',
    rows: [
      '..OOOOOOOO..',
      '.OrrWWrgrrO.',
      'OkrWWrrrgrkO',
      'kOkkkkkkkkOk',
      '.OkKkkkkkkO.',
      '.OkkkkkkkkO.',
      '..OkkkkkkO..',
      '...OOOOOO...',
    ],
    colors: { O, r: '#e2452b', W: '#fff1d6', g: '#7ccf4f', k: '#4a3f3a', K: '#7d6c62' },
  },
  kp: {
    name: '평양냉면',
    rows: [
      '....OOOO....',
      '..OOnnnnOO..',
      '.OnNWWnNrrO.',
      'OnNWyyWnNrnO',
      'ObbbbbbbbbbO',
      '.ObBbbbbbdO.',
      '..ObbbbddO..',
      '...OOOOOO...',
    ],
    colors: { O, n: '#b98a5a', N: '#dcb684', W: '#ffffff', y: '#ffc53d', r: '#ff8f8f', b: '#c3ccd8', B: '#eef3fa', d: '#98a3b3' },
  },
  us: {
    name: '햄버거',
    rows: [
      '..OOOOOO..',
      '.ObhbbhbO.',
      'ObbbhbbbbO',
      'OgglggglgO',
      'OmmmmmmmmO',
      'OyymyyymyO',
      'ObbbbbbbbO',
      '.OOOOOOOO.',
    ],
    colors: { O, b: '#e0a04a', h: '#fff0c4', g: '#6fc24a', l: '#a4e06f', m: '#6b3a22', y: '#ffcf3f' },
  },
  fr: {
    name: '바게트',
    rows: ['.OOOOOOOOOOO.', 'ObbhhbbhhbbhO', 'ObhhbbhhbbhhO', 'OdbbbbbbbbbdO', '.OOOOOOOOOOO.'],
    colors: { O, b: '#d9963f', h: '#f9e2ad', d: '#a9682a' },
  },
  jp: {
    name: '계란초밥',
    rows: ['.OOOOOOOO.', 'OyhhnnhyyO', 'OyyynnyyyO', 'OdddnndddO', 'OwwwnnwwwO', 'OwvwnnwvwO', '.OOOOOOOO.'],
    colors: { O, y: '#ffd23f', h: '#ffec9c', d: '#e8a92a', n: '#24402f', w: '#ffffff', v: '#d5dbe6' },
  },
  cn: {
    name: '왕만두',
    rows: [
      '....OO....',
      '..OOwwOO..',
      '.OwvwwvwO.',
      'OwwvwwvwwO',
      'OwwwvvwwwO',
      'OwwwwwwwwO',
      'OvwwwwwwvO',
      '.OOOOOOOO.',
    ],
    colors: { O, w: '#fff8ea', v: '#d8c3a0' },
  },
  ru: {
    name: '샤슬릭',
    rows: ['...OOO..OOO....', '..OhmmOOhmmOO..', '.sOmmmrRmmmGgOs', '.sOmmdrrmmdggOs', '..OmddOOmddOO..', '...OOO..OOO....'],
    colors: { O, m: '#a5592f', h: '#d08a55', d: '#6f3617', r: '#ef4a3a', R: '#ff8a70', g: '#6fc24a', G: '#a4e06f', s: '#f0deb0' },
  },
  uk: {
    name: '피시앤칩스',
    rows: [
      '.OOO.OO.O.',
      'OyOyOyyOyO',
      'OyOyyOyyyO',
      'OyffffyyOO',
      'OfFffffFfO',
      'OnnnnnnnnO',
      'OntnttntnO',
      '.OnnnnnnO.',
      '.OntnttnO.',
      '..OOOOOO..',
    ],
    colors: { O, y: '#ffd75e', f: '#c98a3a', F: '#e8b56a', n: '#f4efe2', t: '#9aa0ac' },
  },
}
