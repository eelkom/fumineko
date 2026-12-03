#!/usr/bin/env bash
# 운영 DB의 public·auth 스키마를 custom 형식으로 뜨고, 읽히는지 확인한 뒤 age 공개 키로 암호화한다.
# 사용: DATABASE_URL=... AGE_RECIPIENT=age1... dump.sh <출력 파일.dump.age>
# 필요: pg_dump, pg_restore(서버와 같은 메이저), age. 평문 덤프는 임시 폴더에만 두고 끝나면 지운다
set -euo pipefail
out="${1:?출력 파일 경로를 준다}"
: "${DATABASE_URL:?DATABASE_URL이 비었다}"
: "${AGE_RECIPIENT:?AGE_RECIPIENT가 비었다}"

# Supabase transaction 풀러(6543)는 세션 상태를 유지하지 않아 pg_dump에 맞지 않는다. 직접 연결이나 session 풀러(5432)를 쓴다
if [[ "$DATABASE_URL" =~ :6543([/?]|$) ]]; then
  echo "transaction 풀러(6543)로는 덤프하지 않는다. session 풀러(5432) 주소를 쓴다" >&2
  exit 2
fi
# 러너의 age(Ubuntu 패키지)는 X25519 공개 키만 읽는다. 키는 age-keygen -pq=false로 만든다
if ! [[ "$AGE_RECIPIENT" =~ ^age1[02-9ac-hj-np-z]{58}$ ]]; then
  echo "AGE_RECIPIENT가 X25519 age 공개 키(age1로 시작하는 62자)가 아니다" >&2
  exit 2
fi

work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
pg_dump --format=custom --schema=public --schema=auth --file="$work/db.dump" "$DATABASE_URL"

# 올리기 전에 덤프가 읽히고 지켜야 할 표의 데이터가 들어 있는지 본다(표가 비어 있어도 항목은 있다)
pg_restore --list "$work/db.dump" >"$work/list"
for table in "public sync_records" "public legal_consents" "auth users"; do
  if ! grep -q " TABLE DATA $table " "$work/list"; then
    echo "덤프에 $table 데이터가 없다" >&2
    exit 1
  fi
done

age --encrypt --recipient "$AGE_RECIPIENT" --output "$out" "$work/db.dump"
echo "덤프 확인과 암호화 끝: $(wc -c <"$out" | tr -d ' ') 바이트"
