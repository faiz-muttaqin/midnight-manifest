#!/usr/bin/env bash
# Deploy Midnight Manifest on the production host. Run it on the server, from the repo.
#
# Usage: deploy/deploy.sh [--no-test] [--dry-run] [git-ref]
#   git-ref    commit, tag or remote branch to deploy (default: origin/main)
#   --no-test  skip npm test (npm run check and npm run build still run)
#   --dry-run  print the plan and exit without fetching, changing or restarting anything
#
# After the checkout, any failure restores the previous commit, rebuilds it,
# restarts the service and exits non-zero. The script never deletes .env and
# never changes nginx.
set -Eeuo pipefail

readonly SERVICE="midnight-manifest"
readonly UNIT_SRC_REL="deploy/midnight-manifest.service"
readonly UNIT_DST="/etc/systemd/system/midnight-manifest.service"
readonly EXPECTED_DIR="/root/projects/midnight-manifest"
readonly LOCK_FILE="/run/midnight-manifest-deploy.lock"
readonly HEALTH_TIMEOUT=30

APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
REF="origin/main"
REF_SET=0
RUN_TESTS=1
DRY_RUN=0
PREVIOUS=""
TARGET=""
DEPLOY_ACTIVE=0
HEALTH_BODY=""
PORT=""
HEALTH_URL=""

log() { printf '[deploy] %s\n' "$*"; }

die() {
  log "ERROR: $*" >&2
  exit 1
}

usage() {
  printf '%s\n' \
    "Usage: deploy/deploy.sh [--no-test] [--dry-run] [git-ref]" \
    "  git-ref    commit, tag or remote branch (default: origin/main)" \
    "  --no-test  skip npm test" \
    "  --dry-run  print the plan without changing anything"
}

# Read KEY from .env without sourcing the file. Prints the default when absent.
env_value() {
  local key=$1 default=$2 value=""
  if [[ -f "$APP_DIR/.env" ]]; then
    value="$(grep -E "^${key}=" "$APP_DIR/.env" | tail -n 1 | cut -d= -f2- || true)"
  fi
  printf '%s' "${value:-$default}"
}

# Rollback path: any failure after the checkout restores the previous commit.
fail() {
  log "ERROR: $*" >&2
  if ((DEPLOY_ACTIVE)); then
    rollback
  fi
  exit 1
}

on_error() {
  local status=$1 line=$2 cmd=$3
  fail "command failed with exit ${status} at line ${line}: ${cmd}"
}

rollback_failed() {
  trap - ERR
  log "ROLLBACK FAILED at: $1" >&2
  log "The service state is unknown. On the host, check: git -C ${APP_DIR} status; systemctl status ${SERVICE}; journalctl -u ${SERVICE} -n 100" >&2
  exit 2
}

trap 'on_error $? "$LINENO" "$BASH_COMMAND"' ERR

check_node() {
  command -v node >/dev/null 2>&1 || die "node is not installed"
  node -e 'const [a, b] = process.versions.node.split(".").map(Number); process.exit(a > 22 || (a === 22 && b >= 12) ? 0 : 1)' \
    || die "Node.js 22.12 or newer is required (found $(node -v))"
}

check_tools() {
  local tool
  for tool in git npm node curl awk grep; do
    command -v "$tool" >/dev/null 2>&1 || die "missing command: ${tool}"
  done
  # Host-only tools are needed for a real deploy, not for --dry-run.
  if ((DRY_RUN == 0)); then
    for tool in systemctl flock install cmp; do
      command -v "$tool" >/dev/null 2>&1 || die "missing command: ${tool}"
    done
  fi
}

# Refresh the systemd unit from deploy/ only when it differs from the installed copy.
sync_unit() {
  local src="$APP_DIR/$UNIT_SRC_REL"
  if [[ ! -f "$UNIT_DST" ]] || ! cmp -s "$src" "$UNIT_DST"; then
    install -m 0644 "$src" "$UNIT_DST"
    systemctl daemon-reload
    log "installed updated systemd unit: ${UNIT_DST}"
  fi
}

# Set BUILD_ID in .env. Creates .env from .env.example if missing. Keeps other lines.
write_build_id() {
  local short=$1 env_file="$APP_DIR/.env" tmp
  if [[ ! -f "$env_file" ]]; then
    install -m 0600 "$APP_DIR/.env.example" "$env_file"
    log "created .env from .env.example"
  fi
  tmp="$(mktemp "${env_file}.XXXXXX")"
  awk -v id="$short" '
    /^BUILD_ID=/ { if (!seen) { print "BUILD_ID=" id; seen = 1 }; next }
    { print }
    END { if (!seen) print "BUILD_ID=" id }
  ' "$env_file" > "$tmp"
  chmod 0600 "$tmp"
  mv "$tmp" "$env_file"
  log "BUILD_ID=${short} written to .env"
}

# Poll /health until it reports ok and, when present, the expected build.
health_ok() {
  node -e '
    const body = JSON.parse(process.argv[1]);
    const want = process.argv[2];
    if (body.status !== "ok") process.exit(1);
    const build = body.build;
    if (build !== undefined && build !== null && build !== "" && !want.startsWith(String(build))) process.exit(1);
  ' "$1" "$2" 2>/dev/null
}

wait_for_health() {
  local expected=$1 deadline body
  deadline=$((SECONDS + HEALTH_TIMEOUT))
  while ((SECONDS < deadline)); do
    if body="$(curl -fsS --max-time 2 "$HEALTH_URL" 2>/dev/null)" && health_ok "$body" "$expected"; then
      HEALTH_BODY="$body"
      return 0
    fi
    sleep 1
  done
  return 1
}

# Restore the previous commit, rebuild, restart and verify. Exits non-zero on the caller's behalf.
rollback() {
  DEPLOY_ACTIVE=0
  trap 'rollback_failed "$BASH_COMMAND"' ERR
  log "rolling back to ${PREVIOUS:0:12}"
  git checkout --detach "$PREVIOUS"
  npm ci --include=dev --no-audit --no-fund
  npm run build
  write_build_id "${PREVIOUS:0:12}"
  sync_unit
  systemctl restart "$SERVICE"
  if wait_for_health "$PREVIOUS"; then
    trap - ERR
    log "rollback complete: running ${PREVIOUS:0:12}"
    log "health after rollback: ${HEALTH_BODY}"
  else
    rollback_failed "health check after rollback"
  fi
}

parse_args() {
  while (($#)); do
    case "$1" in
      --no-test) RUN_TESTS=0 ;;
      --dry-run) DRY_RUN=1 ;;
      -h|--help) usage; exit 0 ;;
      -*) usage >&2; die "unknown option: $1" ;;
      *)
        ((REF_SET == 0)) || die "only one git ref may be given"
        REF="$1"
        REF_SET=1
        ;;
    esac
    shift
  done
}

main() {
  parse_args "$@"
  check_tools
  check_node
  if ((DRY_RUN == 0)) && ((EUID != 0)); then
    die "run as root (the systemd unit is installed under /etc/systemd/system)"
  fi

  cd "$APP_DIR"
  [[ -d "$APP_DIR/.git" ]] || die "not a git checkout: ${APP_DIR}"
  if [[ -n "$(git status --porcelain --untracked-files=no)" ]]; then
    die "tracked files have local changes on the server; commit or discard them before deploying"
  fi
  if [[ "$APP_DIR" != "$EXPECTED_DIR" ]]; then
    log "warning: repo is at ${APP_DIR}, but ${UNIT_SRC_REL} expects ${EXPECTED_DIR}"
  fi

  PORT="$(env_value PORT 2567)"
  HEALTH_URL="http://127.0.0.1:${PORT}/health"
  PREVIOUS="$(git rev-parse HEAD)"

  if ((DRY_RUN)); then
    TARGET="$(git rev-parse --verify --quiet "${REF}^{commit}" || true)"
    log "dry run: no fetch, checkout, install, build, or restart"
    log "current commit: ${PREVIOUS:0:12}"
    log "requested ref:  ${REF} -> ${TARGET:-unresolved (fetch first, or pass a full commit SHA)}"
    log "steps: git fetch --prune origin; checkout --detach; npm ci; npm run check; $( ((RUN_TESTS)) && echo 'npm test; ' || echo '(npm test skipped); ')npm run build; BUILD_ID in .env; sync systemd unit; systemctl restart ${SERVICE}; health on ${HEALTH_URL} for ${HEALTH_TIMEOUT} s"
    exit 0
  fi

  exec 9>"$LOCK_FILE"
  flock -n 9 || die "another deploy is already running (lock: ${LOCK_FILE})"

  log "fetching origin"
  git fetch --prune origin
  TARGET="$(git rev-parse --verify --quiet "${REF}^{commit}" || true)"
  [[ -n "$TARGET" ]] || die "unknown git ref: ${REF}"
  local target_short="${TARGET:0:12}"

  DEPLOY_ACTIVE=1
  log "deploying ${target_short} (previous: ${PREVIOUS:0:12})"
  git checkout --detach "$TARGET"
  npm ci --include=dev --no-audit --no-fund
  npm run check
  if ((RUN_TESTS)); then
    npm test
  else
    log "skipping npm test (--no-test)"
  fi
  npm run build
  write_build_id "$target_short"
  sync_unit
  systemctl restart "$SERVICE"
  if ! wait_for_health "$TARGET"; then
    fail "health check did not pass within ${HEALTH_TIMEOUT} s on ${HEALTH_URL}"
  fi
  DEPLOY_ACTIVE=0
  trap - ERR

  if ! systemctl is-enabled --quiet "$SERVICE" 2>/dev/null; then
    log "note: ${SERVICE} is not enabled at boot. Run: systemctl enable ${SERVICE}"
  fi
  if ! grep -rqs "127.0.0.1:${PORT}" /etc/nginx 2>/dev/null; then
    log "reminder: no nginx site proxies to 127.0.0.1:${PORT}. Install deploy/nginx-midnight-manifest.conf.example (see docs/deploy.md). This script does not change nginx."
  fi

  log "----------------------------------------"
  log "deployed: ${target_short} (${TARGET})"
  log "previous: ${PREVIOUS:0:12} (${PREVIOUS})"
  log "health:   ${HEALTH_BODY}"
  log "roll back with: ./deploy/deploy.sh ${PREVIOUS:0:12}"
}

main "$@"
