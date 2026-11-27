// 테스트가 파일 내용을 문자열로 가져온다(vitest의 ?raw)
declare module "*?raw" {
  const content: string;
  export default content;
}
