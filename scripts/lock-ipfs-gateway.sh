#!/usr/bin/env bash
# Locks the public IPFS gateway behind HME app keys (checked by the control room).
set -euo pipefail
CF=/etc/caddy/Caddyfile
AUTH_HOST=project--f20d1791-d38d-4742-9c64-edfef9f13800.lovable.app
HASH_LINE=$(grep -E '^\s*hme-control-room\s+\$2' "$CF" | head -1 | sed -E 's/^\s+//' || true)
if [ -z "$HASH_LINE" ]; then echo "Could not find the hme-control-room login in $CF - nothing changed."; exit 1; fi
STATUS=$(curl -sS --max-time 20 -o /dev/null -w '%{http_code}' "https://$AUTH_HOST/api/public/v1/gateway-auth" || true)
if [ "$STATUS" != 401 ]; then
  echo "The app key checker did not return 401 (returned $STATUS). Nothing changed."
  exit 1
fi
BACKUP="$CF.bak-$(date +%s)"
cp "$CF" "$BACKUP"
NEW=$(mktemp /tmp/hme-gateway.XXXXXX)
trap 'rm -f "$NEW"' EXIT
cat > "$NEW" <<EOF
(gateway_locked) {
  @open method OPTIONS
  handle @open {
    header Access-Control-Allow-Origin *
    header Access-Control-Allow-Headers "authorization, x-api-key"
    header Access-Control-Allow-Methods "GET, HEAD, OPTIONS"
    respond 204
  }
  handle {
    forward_auth https://$AUTH_HOST {
      uri /api/public/v1/gateway-auth
      header_up Host $AUTH_HOST
      transport http {
        dial_timeout 3s
        response_header_timeout 5s
      }
    }
    reverse_proxy 127.0.0.1:8080
  }
}

node.ipfs.honest.money {
  encode gzip
  @api path /api/v0/version /api/v0/id /api/v0/repo/stat /api/v0/pin/ls /api/v0/files/stat /api/v0/cat /api/v0/add /api/v0/pin/add
  handle @api {
    basic_auth {
      $HASH_LINE
    }
    request_body {
      max_size 100MB
    }
    reverse_proxy 127.0.0.1:5001 {
      header_up -Origin
      header_up Host 127.0.0.1:5001
    }
  }
  @otherapi path /api/*
  handle @otherapi {
    respond "Forbidden" 403
  }
  import gateway_locked
}

ipfs.honest.money {
  encode gzip
  import gateway_locked
}
EOF
if ! caddy validate --adapter caddyfile --config "$NEW"; then
  echo "New config failed the safety check - your old setup was left untouched."
  exit 1
fi
rollback() {
  cp "$BACKUP" "$CF"
  systemctl reload caddy || true
  echo "Safety check failed. Your previous setup was restored. Backup: $BACKUP"
  exit 1
}
cp "$NEW" "$CF"
systemctl reload caddy || rollback
for HOST in node.ipfs.honest.money ipfs.honest.money; do
  for SUFFIX in '' '?key=hme_ipfs_definitely_invalid'; do
    CODE=$(curl -sS --max-time 20 --resolve "$HOST:443:127.0.0.1" -o /dev/null -w '%{http_code}' "https://$HOST/ipfs/bafkqaaa$SUFFIX" || true)
    echo "$HOST: denied-download check returned $CODE (expected 401)"
    if [ "$CODE" != 401 ]; then rollback; fi
  done
done
echo "Gateway key lock installed: missing and wrong keys were rejected on both server hostnames."
echo "Next: verify a real streamTXC file using its app key."
echo "Download limits, read-only keys, own-file restrictions and remote-login hardening are separate steps."
