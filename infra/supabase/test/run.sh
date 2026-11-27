#!/usr/bin/env bash
# 마이그레이션을 임시 로컬 Postgres에 적용하고 시험한다. 필요: initdb, pg_ctl, psql(Homebrew postgresql)
set -euo pipefail
# 맥에서 한국어 로케일이면 postgres가 멀티쓰레드 로케일 오류로 뜨지 않는다
export LC_ALL=C LANG=C
here="$(cd "$(dirname "$0")" && pwd)"
tmp="$(mktemp -d)"
port="${PGTEST_PORT:-5499}"
trap 'pg_ctl -D "$tmp/data" -m immediate stop >/dev/null 2>&1 || true; rm -rf "$tmp"' EXIT
initdb -D "$tmp/data" -U postgres --auth=trust --locale=C >/dev/null
pg_ctl -D "$tmp/data" -o "-p $port -k $tmp" -l "$tmp/log" start >/dev/null
for _ in $(seq 1 30); do pg_isready -h "$tmp" -p "$port" >/dev/null 2>&1 && break; sleep 0.2; done
run() { psql -X -q -v ON_ERROR_STOP=1 -h "$tmp" -p "$port" -U postgres -d postgres "$@"; }
run -f "$here/stub-auth.sql"
for m in "$here"/../migrations/*.sql; do run -f "$m"; done
# 같은 마이그레이션을 다시 돌려도 깨지지 않는다
for m in "$here"/../migrations/*.sql; do run -f "$m"; done
for t in "$here"/*.test.sql; do run -f "$t"; done

# AC-9 같은 사용자의 올리기 둘이 겹치면 뒤에 온 쪽은 앞쪽이 커밋할 때까지 기다린다.
# 그래야 커서 순서와 커밋 순서가 같아, 받기가 늦게 커밋된 행을 건너뛰지 않는다
c='00000000-0000-4000-8000-00000000000c'
as_c="set role authenticated; set request.jwt.claim.sub = '$c';"
rec() { echo "[{\"kind\":\"entry\",\"id\":\"$1\",\"updatedAt\":\"2026-11-27T10:00:00.000Z\",\"enc\":\"none\",\"body\":{\"id\":\"$1\"}}]"; }
first='30000000-0000-4000-8000-000000000001'
second='30000000-0000-4000-8000-000000000002'
run -c "insert into auth.users values ('$c')"
run -c "$as_c begin; select public.push_records('$(rec $first)'); select pg_sleep(2); commit;" >/dev/null &
slow=$!
# 앞쪽이 올리고 커밋 전에 쉬는 중일 때까지 기다린다(시간에 기대지 않게)
for _ in $(seq 1 50); do
  [ "$(run -At -c "select count(*) from pg_stat_activity where wait_event = 'PgSleep'")" = "1" ] && break
  sleep 0.1
done
seen="$(run -At -c "$as_c select public.push_records('$(rec $second)');" -c "$as_c select count(*) from public.sync_records where id = '$first';" | tail -1)"
wait "$slow"
if [ "$seen" != "1" ]; then echo "겹친 올리기가 앞쪽 커밋을 기다리지 않았다"; exit 1; fi
echo 'sync_records: 겹친 올리기 검사 통과'
