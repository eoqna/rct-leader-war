/** 이름 뒤 조사 고르기 (이태명과 / 도람프와, 이태명으로 / 도람프로) */
type Pair = '와/과' | '을/를' | '이/가' | '은/는' | '으로/로'

function lastSyllable(word: string): number | null {
  const ch = word.trim().slice(-1)
  const code = ch.charCodeAt(0) - 0xac00
  return code >= 0 && code <= 11171 ? code : null
}

export function josa(word: string, pair: Pair): string {
  const code = lastSyllable(word)
  const jong = code === null ? 0 : code % 28
  const has = jong !== 0
  switch (pair) {
    case '와/과':
      return word + (has ? '과' : '와')
    case '을/를':
      return word + (has ? '을' : '를')
    case '이/가':
      return word + (has ? '이' : '가')
    case '은/는':
      return word + (has ? '은' : '는')
    case '으로/로':
      // ㄹ 받침(8)은 '로'
      return word + (has && jong !== 8 ? '으로' : '로')
  }
}
