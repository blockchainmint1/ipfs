#!/usr/bin/env bash
# Retired: this server uses Caddy. Never install nginx or replace its login.
set -euo pipefail
echo "STOP: this old nginx installer is retired. Nothing was changed."
echo "Your server uses Caddy and already has a protected node login."
echo "Do not reinstall nginx or reset the password; request a Caddy-specific repair if needed."
exit 1
