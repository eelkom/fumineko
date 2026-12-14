// 앱용 정적 빌드(`out/`)를 로컬에서 띄운다. 앱에서만 열리는 화면의 Figma 대조(`playwright.app.config.ts`)가 쓴다.
// 정적 빌드는 페이지마다 폴더의 index.html이라, 폴더 주소는 그 안의 index.html로 답한다.
import { createReadStream, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, normalize, resolve } from "node:path";

const [dir = "out", port = "3100"] = process.argv.slice(2);
const root = resolve(dir);
const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".css": "text/css",
  ".json": "application/json",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".webp": "image/webp",
  ".woff2": "font/woff2",
  ".txt": "text/plain; charset=utf-8",
};

/** 주소를 out 안의 파일로 바꾼다. out 밖을 가리키거나 없으면 null */
function fileOf(url) {
  let path;
  try {
    path = normalize(decodeURIComponent(new URL(url, "http://local").pathname));
  } catch {
    return null;
  }
  const file = join(root, path);
  if (!file.startsWith(root)) return null;
  for (const candidate of [file, join(file, "index.html"), `${file}.html`]) {
    try {
      if (statSync(candidate).isFile()) return candidate;
    } catch {
      // 다음 후보를 본다
    }
  }
  return null;
}

createServer((req, res) => {
  const file = fileOf(req.url ?? "/");
  if (!file) {
    res.writeHead(404).end();
    return;
  }
  res.writeHead(200, { "content-type": TYPES[extname(file)] ?? "application/octet-stream" });
  createReadStream(file).pipe(res);
}).listen(Number(port), () => console.log(`앱 정적 빌드: http://localhost:${port}`));
