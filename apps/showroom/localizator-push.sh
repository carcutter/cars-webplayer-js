#!/bin/bash
#
# Uploads catalogues to Localizator, the counterpart of ./localizator-pull.sh.
#
#   ./localizator-push.sh           # English, the source (the usual case)
#   ./localizator-push.sh de fr     # named languages, e.g. after a key moved
#
# The other languages belong to the translators, so they are pushed only when
# named. Environment as in ./localizator-pull.sh, plus:
#   OVERWRITE=false      fill in blank values only
#   SKIP_I18N_CHECK=1    skip the "is en.json current?" guard
#
set -eo pipefail

ROOT_DIR=$(cd "$(dirname "$0")" && pwd)

# shellcheck source=/dev/null
if [ -f "$ROOT_DIR/.env" ]; then
    source "$ROOT_DIR/.env"
fi

LOCALIZATOR_API_URL="${LOCALIZATOR_API_URL:-https://localizator.carcutter.io}"
LOCALIZATOR_API_URL="${LOCALIZATOR_API_URL%/}"
LOCALIZATOR_PROJECT_ID="${LOCALIZATOR_PROJECT_ID:-cmx66pmi5000008jss5z2pwub}"

if [ -z "$LOCALIZATOR_TOKEN" ]; then
    echo "LOCALIZATOR_TOKEN is not set: put it in apps/showroom/.env." >&2
    exit 1
fi

FILES_URL="$LOCALIZATOR_API_URL/api/v1/projects/$LOCALIZATOR_PROJECT_ID/files"
LOCALES_DIR="$ROOT_DIR/src/locales"

LANG_CODES=("$@")
if [ ${#LANG_CODES[@]} -eq 0 ]; then
    LANG_CODES=("en")
fi

# A changed English text must replace the old one, hence overwrite by default
OVERWRITE="${OVERWRITE:-true}"

# Translators work from what lands there: never a stale en.json
if [ "${SKIP_I18N_CHECK:-}" != "1" ]; then
    if ! (cd "$ROOT_DIR" && pnpm i18n:check >/dev/null 2>&1); then
        echo "!!! src/locales/en.json is out of date: run 'pnpm i18n:extract'." >&2
        exit 1
    fi
fi

for lang in "${LANG_CODES[@]}"; do
    SOURCE_FILE="$LOCALES_DIR/$lang.json"

    if [ ! -f "$SOURCE_FILE" ]; then
        echo "!!! No catalogue at $SOURCE_FILE, skipping '$lang'" >&2
        continue
    fi

    RESPONSE=$(curl -sS -X POST "$FILES_URL" \
        -H "X-Api-Token: $LOCALIZATOR_TOKEN" \
        -F "file=@$SOURCE_FILE" \
        -F "lang_code=$lang" \
        -F "format=JSON" \
        -F "overwrite=$OVERWRITE" \
        -w '\n%{http_code}') || {
        echo "!!! Could not reach $LOCALIZATOR_API_URL for '$lang'." >&2
        exit 1
    }

    STATUS=$(printf '%s' "$RESPONSE" | tail -n1)
    BODY=$(printf '%s' "$RESPONSE" | sed '$d')

    if [ "$STATUS" != "200" ] && [ "$STATUS" != "201" ]; then
        echo "!!! Upload failed for '$lang' (HTTP $STATUS): $BODY" >&2
        exit 1
    fi

    echo "Uploaded '$lang': $BODY"
done
