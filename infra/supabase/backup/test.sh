#!/usr/bin/env bash
# 백업 왕복 시험: 마이그레이션을 적용한 임시 Postgres에 시험 행을 넣고 dump.sh로 뜨고 암호화한 뒤,
# restore-check.sh로 풀어 복원해 행 수가 같은지 본다. 잘못된 입력에서 dump.sh가 멈추는지도 본다.
# 필요: initdb, pg_ctl, psql, pg_dump, pg_restore, age, age-keygen
set -euo pipefail
export LC_ALL=C LANG=C
export PGOPTIONS="-c client_min_messages=warning"
here="$(cd "$(dirname "$0")" && pwd)"
tmp="$(mktemp -d)"
port="${PGTEST_PORT:-5498}"
trap 'pg_ctl -D "$tmp/data" -m immediate stop >/dev/null 2>&1 || true; rm -rf "$tmp"' EXIT
initdb -D "$tmp/data" -U postgres --auth=trust --locale=C >/dev/null
pg_ctl -D "$tmp/data" -o "-p $port -k $tmp -c listen_addresses=''" -l "$tmp/log" start >/dev/null
for _ in $(seq 1 30); do pg_isready -h "$tmp" -p "$port" >/dev/null 2>&1 && break; sleep 0.2; done
run() { psql -X -q -v ON_ERROR_STOP=1 -h "$tmp" -p "$port" -U postgres "$@"; }
fail() { echo "실패: $1" >&2; exit 1; }
# 운영과 같은 X25519 키를 만든다. age 1.3 이상은 -pq=false가 필요하고, 그 전 판(러너의 Ubuntu 패키지)은 그 옵션이 없다
keygen() { age-keygen -pq=false -o "$1" 2>/dev/null || age-keygen -o "$1" 2>/dev/null; }

run -d postgres -f "$here/../test/stub-auth.sql"
for m in "$here"/../migrations/*.sql; do run -d postgres -f "$m"; done
u1='00000000-0000-4000-8000-0000000000b1'
u2='00000000-0000-4000-8000-0000000000b2'
run -d postgres -c "insert into auth.users values ('$u1'), ('$u2');
  insert into public.sync_records (user_id, kind, id, body, updated_at) values
    ('$u1', 'entry', '40000000-0000-4000-8000-000000000001', '{\"id\":\"40000000-0000-4000-8000-000000000001\",\"line\":\"backup-secret-line\"}', now()),
    ('$u1', 'segment', '40000000-0000-4000-8000-000000000002', '{\"id\":\"40000000-0000-4000-8000-000000000002\"}', now()),
    ('$u2', 'entry', '40000000-0000-4000-8000-000000000003', '{\"id\":\"40000000-0000-4000-8000-000000000003\"}', now());
  insert into public.legal_consents (user_id, terms_version, privacy_version, age_confirmed) values ('$u1', '1.1', '1.1', true);"

keygen "$tmp/key.txt"
recipient="$(age-keygen -y "$tmp/key.txt")"
url="postgresql://postgres@localhost:$port/postgres?host=$tmp"

# 덤프, 확인, 암호화
DATABASE_URL="$url" AGE_RECIPIENT="$recipient" bash "$here/dump.sh" "$tmp/backup.dump.age"
head -c 21 "$tmp/backup.dump.age" | grep -q '^age-encryption.org/v1' || fail "결과가 age 암호문이 아니다"
if grep -aq 'backup-secret-line' "$tmp/backup.dump.age"; then fail "암호문에 기록 본문이 평문으로 보인다"; fi

# 풀기, 복원, 행 수
out="$(RESTORE_PORT=$((port - 1)) bash "$here/restore-check.sh" "$tmp/backup.dump.age" "$tmp/key.txt")"
echo "$out"
echo "$out" | grep -q 'pg_restore 오류: 0' || fail "복원에 오류가 있다"
echo "$out" | grep -Eq 'public\.sync_records +\| +3$' || fail "sync_records 행 수가 3이 아니다"
echo "$out" | grep -Eq 'public\.legal_consents +\| +1$' || fail "legal_consents 행 수가 1이 아니다"
echo "$out" | grep -Eq 'auth\.users +\| +2$' || fail "auth.users 행 수가 2가 아니다"

# 다른 개인 키로는 풀리지 않는다
keygen "$tmp/other.txt"
if age --decrypt --identity "$tmp/other.txt" "$tmp/backup.dump.age" >/dev/null 2>&1; then fail "다른 키로 풀렸다"; fi

# 지켜야 할 표가 없는 DB는 올리지 않는다
run -d postgres -c "create database partial"
run -d partial -f "$here/../test/stub-auth.sql"
run -d partial -f "$here/../migrations/20261127120000_sync_records.sql"
if DATABASE_URL="postgresql://postgres@localhost:$port/partial?host=$tmp" AGE_RECIPIENT="$recipient" bash "$here/dump.sh" "$tmp/partial.age" 2>"$tmp/err"; then fail "legal_consents가 없는데 덤프가 통과했다"; fi
grep -q 'public legal_consents 데이터가 없다' "$tmp/err" || fail "빠진 표를 알리지 않았다: $(cat "$tmp/err")"

# transaction 풀러 주소와 post-quantum 공개 키는 받지 않는다
if DATABASE_URL="postgresql://u:p@aws-0-ap-northeast-2.pooler.supabase.com:6543/postgres" AGE_RECIPIENT="$recipient" bash "$here/dump.sh" "$tmp/x.age" 2>/dev/null; then fail "6543 주소를 받았다"; fi
if DATABASE_URL="$url" AGE_RECIPIENT="age1pq1abc" bash "$here/dump.sh" "$tmp/x.age" 2>/dev/null; then fail "X25519가 아닌 공개 키를 받았다"; fi
echo '백업 왕복 시험 통과'
