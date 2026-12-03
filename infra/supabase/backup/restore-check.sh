#!/usr/bin/env bash
# 암호화된 백업을 개인 키로 풀어 임시 로컬 Postgres에 복원하고, 표마다 행 수를 보인다.
# 사용: restore-check.sh <백업.dump.age> <age 개인 키 파일>
# 필요: age, initdb, pg_ctl, psql, pg_restore(Homebrew postgresql, 백업과 같거나 새 메이저)
# RESTORE_KEEP=1이면 끝난 뒤에도 임시 Postgres를 켜 두고 접속 방법을 알린다(복원 연습에서 더 들여다볼 때)
set -euo pipefail
export LC_ALL=C LANG=C
backup="${1:?백업 파일을 준다}"
identity="${2:?age 개인 키 파일을 준다}"
port="${RESTORE_PORT:-5497}"
tmp="$(mktemp -d)"
cleanup() {
  rm -f "$tmp/db.dump"
  if [ "${RESTORE_KEEP:-}" = 1 ]; then
    echo "임시 Postgres를 켜 두었다: psql -h $tmp -p $port -U postgres"
    echo "다 보면 끄고 지운다: pg_ctl -D $tmp/data stop && rm -rf $tmp"
  else
    pg_ctl -D "$tmp/data" -m immediate stop >/dev/null 2>&1 || true
    rm -rf "$tmp"
  fi
}
trap cleanup EXIT

age --decrypt --identity "$identity" --output "$tmp/db.dump" "$backup"
initdb -D "$tmp/data" -U postgres --auth=trust --locale=C >/dev/null
pg_ctl -D "$tmp/data" -o "-p $port -k $tmp -c listen_addresses=''" -l "$tmp/log" start >/dev/null
for _ in $(seq 1 30); do pg_isready -h "$tmp" -p "$port" >/dev/null 2>&1 && break; sleep 0.2; done
run() { psql -X -q -v ON_ERROR_STOP=1 -h "$tmp" -p "$port" -U postgres -d postgres "$@"; }

# 정책과 함수가 가리키는 Supabase 역할을 빈 역할로 만든다. 소유자와 권한은 복원하지 않는다(--no-owner --no-acl)
run -c "do \$\$ declare r text; begin
  foreach r in array array['anon','authenticated','service_role','authenticator','supabase_admin','supabase_auth_admin','dashboard_user'] loop
    if not exists (select from pg_roles where rolname = r) then execute format('create role %I nologin', r); end if;
  end loop; end \$\$;"
# 덤프에 public 스키마 만들기가 들어 있어, 빈 DB의 기본 public을 비켜 둔다
run -c "drop schema public cascade"

set +e
pg_restore --no-owner --no-acl -h "$tmp" -p "$port" -U postgres -d postgres "$tmp/db.dump" 2>"$tmp/restore.log"
set -e
errors="$(grep -c 'error:' "$tmp/restore.log" || true)"
echo "pg_restore 오류: $errors"
if [ "$errors" != 0 ]; then
  cp "$tmp/restore.log" ./restore-errors.log
  echo "오류 내용은 ./restore-errors.log에 있다. Supabase 전용 확장·역할에 관한 오류인지, 표나 데이터에 관한 오류인지 본다"
fi

query="$(run -At -c "select string_agg(format('select %L as table_name, count(*) as row_count from %I.%I', n.nspname || '.' || c.relname, n.nspname, c.relname), ' union all ' order by n.nspname, c.relname)
  from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where c.relkind in ('r', 'p') and n.nspname in ('public', 'auth')")"
run -c "$query order by 1"
