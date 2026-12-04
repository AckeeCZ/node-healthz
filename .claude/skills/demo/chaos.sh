#!/bin/bash
# Usage: chaos.sh up | down | status | fix | slow <target> <ms> | freeze <target> | kill <target> | fail api [code]
# Targets: db (primary), replica, redis, api (payments)
set -euo pipefail

dir="$(cd "$(dirname "$0")" && pwd)"
api=http://localhost:48474
compose() { docker compose -f "$dir/compose.yml" "$@"; }

service() {
  case "$1" in
    db) echo postgres ;;
    replica) echo replica ;;
    redis) echo redis ;;
    api) echo payments ;;
    *) echo "unknown target: $1 (db|replica|redis|api)" >&2; exit 1 ;;
  esac
}

proxy() { curl -sf -o /dev/null -X POST "$api/proxies" -d "{\"name\":\"$1\",\"listen\":\"0.0.0.0:$2\",\"upstream\":\"$3\"}" || true; }
clear() { curl -s -o /dev/null -X DELETE "$api/proxies/$1/toxics/latency" || true; }

latency() {
  local name; name=$(service "$1")
  clear "$name"
  curl -sf -o /dev/null -X POST "$api/proxies/$name/toxics" \
    -d "{\"name\":\"latency\",\"type\":\"latency\",\"attributes\":{\"latency\":$2}}"
}

case "${1:-}" in
  up)
    compose up -d --wait
    proxy postgres 45432 postgres:5432
    proxy replica 45433 replica:5432
    proxy redis 46379 redis:6379
    proxy payments 47080 payments:8080
    echo "DATABASE_URL=postgres://demo:demo@localhost:45432/demo"
    echo "REPLICA_URL=postgres://demo:demo@localhost:45433/demo"
    echo "REDIS_URL=redis://localhost:46379"
    echo "PAYMENTS_URL=http://localhost:47080"
    ;;
  down) compose down -v ;;
  slow) latency "$2" "${3:?ms}" ;;
  freeze) latency "$2" 6000 ;;
  kill) compose stop "$(service "$2")" ;;
  fail) curl -sf -o /dev/null "localhost:47081/__status?code=${3:-503}" ;;
  fix)
    compose start postgres replica redis payments
    for name in postgres replica redis payments; do clear "$name"; done
    curl -sf -o /dev/null "localhost:47081/__status?code=200"
    ;;
  status)
    compose ps --format '{{.Service}} {{.State}}'
    for name in postgres replica redis payments; do
      echo "$name toxics: $(curl -s "$api/proxies/$name/toxics")"
    done
    ;;
  *) sed -n 2,3p "$0"; exit 1 ;;
esac
