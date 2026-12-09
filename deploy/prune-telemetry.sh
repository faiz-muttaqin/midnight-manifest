#!/usr/bin/env bash
# Delete raw telemetry files older than 7 days (DEC-020). Run daily by midnight-manifest-prune.timer.
#
# Usage: deploy/prune-telemetry.sh [--dry-run] [--today YYYY-MM-DD]
#   --dry-run   list what would be removed and remove nothing
#   --today     use this UTC date instead of the current one (for checks)
#
# Reads TELEMETRY_DIR from the environment (the systemd unit loads .env). It does nothing when
# TELEMETRY_DIR is unset or empty, or when the directory does not exist.
#
# Only regular files named exactly events-YYYY-MM-DD.jsonl are considered, and only by the date in
# the name, never by modification time. A file is removed when its date is more than 7 days before
# today (UTC): with today 2026-12-10, 2026-12-02 is removed and 2026-12-03 is kept. Symbolic links,
# other file names, other directories and everything else are never touched.
set -Eeuo pipefail

readonly KEEP_DAYS=7
DRY_RUN=0
TODAY=""

log() { printf '[prune-telemetry] %s\n' "$*"; }
die() { log "ERROR: $*" >&2; exit 1; }

# Days since 1970-01-01 for a civil date, and back. Pure bash, so the result does not depend on the date command's flavour.
days_from_civil() {
  local y=$((10#$1)) m=$((10#$2)) d=$((10#$3))
  ((m <= 2)) && y=$((y - 1))
  local era=$((y >= 0 ? y / 400 : (y - 399) / 400))
  local yoe=$((y - era * 400))
  local mp=$(((m + 9) % 12))
  local doy=$(((153 * mp + 2) / 5 + d - 1))
  local doe=$((yoe * 365 + yoe / 4 - yoe / 100 + doy))
  printf '%d' $((era * 146097 + doe - 719468))
}
civil_from_days() {
  local z=$(($1 + 719468))
  local era=$((z >= 0 ? z / 146097 : (z - 146096) / 146097))
  local doe=$((z - era * 146097))
  local yoe=$(((doe - doe / 1460 + doe / 36524 - doe / 146096) / 365))
  local y=$((yoe + era * 400))
  local doy=$((doe - (365 * yoe + yoe / 4 - yoe / 100)))
  local mp=$(((5 * doy + 2) / 153))
  local d=$((doy - (153 * mp + 2) / 5 + 1))
  local m=$((mp < 10 ? mp + 3 : mp - 9))
  ((m <= 2)) && y=$((y + 1))
  printf '%04d-%02d-%02d' "$y" "$m" "$d"
}
# Day number of an ISO date, or nothing when it is not a real calendar date.
day_number() {
  local iso=$1 n
  [[ "$iso" =~ ^([0-9]{4})-([0-9]{2})-([0-9]{2})$ ]] || return 1
  n="$(days_from_civil "${BASH_REMATCH[1]}" "${BASH_REMATCH[2]}" "${BASH_REMATCH[3]}")"
  [[ "$(civil_from_days "$n")" == "$iso" ]] || return 1
  printf '%s' "$n"
}

while (($#)); do
  case "$1" in
    --dry-run) DRY_RUN=1 ;;
    --today)
      shift
      [[ $# -gt 0 ]] || die "--today needs a date"
      TODAY="$1"
      ;;
    -h|--help) sed -n '2,15p' "$0"; exit 0 ;;
    *) die "unknown argument: $1" ;;
  esac
  shift
done

dir="${TELEMETRY_DIR:-}"
if [[ -z "$dir" ]]; then
  log "TELEMETRY_DIR is unset, nothing to do"
  exit 0
fi
[[ "$dir" == /* ]] || die "TELEMETRY_DIR must be an absolute path: $dir"
[[ "$dir" != "/" ]] || die "refusing to use / as TELEMETRY_DIR"
if [[ ! -d "$dir" ]]; then
  log "$dir does not exist, nothing to do"
  exit 0
fi

if [[ -z "$TODAY" ]]; then
  TODAY="$(date -u +%Y-%m-%d)"
fi
today_n="$(day_number "$TODAY")" || die "bad date: $TODAY"
cutoff_n=$((today_n - KEEP_DAYS))
cutoff="$(civil_from_days "$cutoff_n")"

shopt -s nullglob
removed=0
for file in "$dir"/events-*.jsonl; do
  name="${file##*/}"
  [[ "$name" =~ ^events-([0-9]{4}-[0-9]{2}-[0-9]{2})\.jsonl$ ]] || continue
  day="${BASH_REMATCH[1]}"
  # A real calendar date only (2026-13-45 is skipped), and a regular file only (no symbolic links).
  day_n="$(day_number "$day")" || continue
  [[ -f "$file" && ! -L "$file" ]] || continue
  if ((day_n < cutoff_n)); then
    if ((DRY_RUN)); then
      log "would remove $name"
    else
      rm -f -- "$file"
      log "removed $name"
    fi
    removed=$((removed + 1))
  fi
done

if ((DRY_RUN)); then
  log "dry run: $removed file(s) would be removed from $dir (dates before $cutoff, today $TODAY UTC)"
else
  log "removed $removed file(s) from $dir (dates before $cutoff, today $TODAY UTC)"
fi
