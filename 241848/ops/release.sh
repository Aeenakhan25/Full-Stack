#!/usr/bin/env bash
set -euo pipefail
: "${IMAGE:?provide an immutable image reference}"
: "${RELEASE_DIR:?private path on release host}"
mkdir -p "$RELEASE_DIR"
cp "$RELEASE_DIR/.env" .env
previous=$(cat "$RELEASE_DIR/active" 2>/dev/null || true)
launch() {
  IMAGE="$1" docker compose -p umbra up -d --no-build --wait --wait-timeout 150 || return 1
  docker compose -p umbra exec -T edge nginx -s reload || return 1
  curl -fsS --retry 5 --retry-connrefused http://127.0.0.1:8080/health || return 1
  BASE_URL=http://127.0.0.1:8080 node --env-file=.env scripts/rehearsal.cjs || return 1
}
docker pull "$IMAGE"
if launch "$IMAGE"; then
  printf '%s\n' "$IMAGE" > "$RELEASE_DIR/active"
else
  if [ -n "$previous" ]; then launch "$previous"; fi
  exit 1
fi
