#!/usr/bin/env bash
# Ambil statistik penonton dan sosmed Kantor Digital dari server, simpan ke data/kantor-digital.json.
# Kredensial SSH dibaca dari .env proyek kantor-digital (SSH_HOST, SSH_PORT, SSH_CREDENTIAL_USER,
# SSH_CREDENTIAL_PASSWORD), dan tidak pernah ditulis ke situs ini.
#   bash scripts/kantor-stats.sh [path/ke/kantor-digital/.env]
set -euo pipefail
HERE="$(cd "$(dirname "$0")/.." && pwd)"
ENV_FILE="${1:-$HOME/kantor-digital/.env}"
[ -f "$ENV_FILE" ] || { echo "Tidak menemukan $ENV_FILE" >&2; exit 1; }

val() { grep -E "^$1[[:space:]]*=" "$ENV_FILE" | tail -1 | sed -E 's/^[^=]*=[[:space:]]*//; s/[[:space:]]+$//; s/^"(.*)"$/\1/'; }
HOST="$(val SSH_HOST)"; PORT="$(val SSH_PORT)"; PORT="${PORT:-22}"
USER_="$(val SSH_USER)"; [ -n "$USER_" ] || USER_="$(val SSH_CREDENTIAL_USER)"
PASS="$(val SSH_CREDENTIAL_PASSWORD)"
[ -n "$HOST" ] && [ -n "$USER_" ] || { echo "SSH_HOST atau user SSH kosong di $ENV_FILE" >&2; exit 1; }

# Password diberikan lewat SSH_ASKPASS (tanpa sshpass); helper-nya dihapus setelah selesai.
TMP="$(mktemp -d)"; trap 'rm -rf "$TMP"' EXIT
SSH=(ssh -p "$PORT" -o ConnectTimeout=15 -o StrictHostKeyChecking=accept-new)
if [ -n "$PASS" ]; then
  printf '#!/bin/sh\nprintf "%%s\\n" "$KD_PASS"\n' > "$TMP/askpass"; chmod 700 "$TMP/askpass"
  export KD_PASS="$PASS" SSH_ASKPASS="$TMP/askpass" SSH_ASKPASS_REQUIRE=force DISPLAY="${DISPLAY:-:0}"
  SSH+=(-o PreferredAuthentications=password,keyboard-interactive -o PubkeyAuthentication=no)
fi

# Di server: cari folder aplikasi dari service systemd, lalu baca state.json (pakai sudo bila perlu).
# Password untuk sudo dikirim lewat stdin, bukan lewat argumen perintah.
REMOTE='IFS= read -r KD_PASS_REMOTE || true
WD="$(systemctl show -p WorkingDirectory --value kantor-digital 2>/dev/null || true)"
for d in "$WD" "$HOME/kantor-digital" /home/*/kantor-digital /opt/kantor-digital; do
  if [ -n "$d" ] && sudo -n test -f "$d/server.js" 2>/dev/null || [ -f "$d/server.js" ]; then WD="$d"; break; fi
done
sc() { if [ -r "$1" ]; then cat "$1"; else printf "%s\n" "$KD_PASS_REMOTE" | sudo -S -p "" cat "$1"; fi; }
DATA="$(sc "$WD/.env" 2>/dev/null | grep -E "^DATA_DIR=" | tail -1 | cut -d= -f2 | tr -d "\" ")"
case "$DATA" in /*) ;; "") DATA="$WD/data" ;; *) DATA="$WD/${DATA#./}" ;; esac
sc "$DATA/state.json"'

mkdir -p "$HERE/data"
printf '%s\n' "$PASS" | "${SSH[@]}" "$USER_@$HOST" "bash -c '$(printf %s "$REMOTE" | sed "s/'/'\\\\''/g")'" \
  | node "$HERE/scripts/kantor-stats.mjs" > "$TMP/out.json"
mv "$TMP/out.json" "$HERE/data/kantor-digital.json"
echo "Tersimpan: data/kantor-digital.json"
