#!/bin/sh
set -eu

PASSWD_FILE="/mosquitto/data/passwd"

if [ -z "${MQTT_USERNAME:-}" ] || [ -z "${MQTT_PASSWORD:-}" ]; then
  echo "[Mosquitto] ERROR: MQTT_USERNAME dan MQTT_PASSWORD wajib dikonfigurasi di Environment." >&2
  exit 1
fi

mkdir -p /mosquitto/data /mosquitto/log
touch "$PASSWD_FILE"
mosquitto_passwd -b "$PASSWD_FILE" "$MQTT_USERNAME" "$MQTT_PASSWORD"
chmod 0600 "$PASSWD_FILE"
chown -R mosquitto:mosquitto /mosquitto/data /mosquitto/log 2>/dev/null || true

exec /usr/sbin/mosquitto -c /mosquitto/config/mosquitto.conf
