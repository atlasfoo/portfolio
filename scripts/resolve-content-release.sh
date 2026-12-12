#!/usr/bin/env bash
set -euo pipefail

# Resolve prev_tag: nearest reachable v[0-9]* tag, breaking ties when
# multiple tags point at the same commit by picking the greatest by
# version sort (e.g. v1.2.3-post20261120 over v1.0.0 on the same commit).
nearest_tag="$(git describe --tags --match 'v[0-9]*' --abbrev=0 2>/dev/null || true)"
if [ -n "$nearest_tag" ]; then
  last_any_tag="$(git tag --points-at "${nearest_tag}^{commit}" --list 'v[0-9]*' --sort=-v:refname | head -n 1)"
else
  last_any_tag=""
fi

print_result() {
  printf 'mode=%s\n' "$1"
  printf 'version=%s\n' "$2"
  printf 'tag=%s\n' "$3"
  printf 'prev_tag=%s\n' "$last_any_tag"
}

# Step 1 — Check releasable code commits (same window/regex as release.yml).
last_stable_tag="$(git describe --tags --match 'v[0-9]*' --exclude '*-*' --abbrev=0 2>/dev/null || true)"
stable_range="${last_stable_tag:+${last_stable_tag}..}HEAD"
messages="$(git log --format=%B "$stable_range")"
if printf '%s\n' "$messages" | grep -Eq '^(feat|feature|fix)(\([^)]*\))?: |^[[:alnum:]_-]+(\([^)]*\))?!: |^BREAKING[ -]CHANGE: '; then
  print_result "code" "" "" "${last_any_tag}"
  exit 0
fi

# Step 2 — Check changed files for content paths.
if [ -n "$last_any_tag" ]; then
  changed_files="$(git diff --name-only "${last_any_tag}..HEAD")"
else
  changed_files="$(git log --name-only --pretty=format: HEAD | sed '/^$/d' | sort -u)"
fi

if printf '%s\n' "$changed_files" | grep -Eq '^(src/content/|public/certs/|public/blog/|\.pages\.yml$)'; then
  if [ ! -f package.json ]; then
    printf 'error: package.json not found\n' >&2
    exit 1
  fi
  raw_version="$(jq -r .version package.json 2>/dev/null || true)"
  if [ -z "$raw_version" ] || [ "$raw_version" = "null" ]; then
    printf 'error: package.json .version is missing, null, or empty\n' >&2
    exit 1
  fi
  base_version="${raw_version%%[-+]*}"
  if [ -z "$base_version" ]; then
    printf 'error: package.json .version base is empty after stripping suffix: %s\n' "$raw_version" >&2
    exit 1
  fi
  date_utc="${CONTENT_RELEASE_DATE:-$(date -u +%Y%m%d)}"
  if ! printf '%s' "$date_utc" | grep -Eq '^[0-9]{8}$'; then
    printf 'error: CONTENT_RELEASE_DATE must be 8 digits (YYYYMMDD), got: %s\n' "$date_utc" >&2
    exit 1
  fi
  base_post="${base_version}-post${date_utc}"
  candidate_version="${base_post}"
  candidate_tag="v${candidate_version}"
  n=2
  while git rev-parse -q --verify "refs/tags/${candidate_tag}" >/dev/null 2>&1; do
    candidate_version="${base_post}.${n}"
    candidate_tag="v${candidate_version}"
    n=$((n + 1))
  done
  print_result "content" "$candidate_version" "$candidate_tag" "${last_any_tag}"
  exit 0
fi

# Step 3 — Otherwise (mode=none).
print_result "none" "" "" "${last_any_tag}"
exit 0
