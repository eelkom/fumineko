/** 한글 끝 글자에 받침이 있는지. 한글이 아니면 받침이 없는 것으로 본다(조사 고르기용) */
export function endsWithConsonant(word: string): boolean {
  const code = word.charCodeAt(word.length - 1) - 0xac00;
  return code >= 0 && code <= 0xd7a3 - 0xac00 && code % 28 !== 0;
}
