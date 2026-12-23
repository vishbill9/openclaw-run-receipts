#!/bin/sh
# Sends one plain-text email through himalaya (works with himalaya v1.x).
# Usage: mail.sh TO SUBJECT BODY
# Uses the default himalaya account; set HIMALAYA_ACCOUNT to pick another.
set -e
TO="$1"; SUBJECT="$2"; BODY="$3"
[ -n "$TO" ] || { echo "mail.sh: no recipient" >&2; exit 2; }
FROM="${RECEIPTS_FROM:-$TO}"
ACC=""
[ -n "$HIMALAYA_ACCOUNT" ] && ACC="--account $HIMALAYA_ACCOUNT"
printf 'From: %s\nTo: %s\nSubject: %s\nMIME-Version: 1.0\nContent-Type: text/plain; charset=utf-8\nContent-Transfer-Encoding: 8bit\n\n%s\n' \
  "$FROM" "$TO" "$SUBJECT" "$BODY" | himalaya $ACC message send
