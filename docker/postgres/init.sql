-- FireGuard Smart Fire Safety Asset Management
-- PostgreSQL 16 + TimescaleDB Initial Schema (Auto-loaded by docker-compose)

CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "timescaledb";

CREATE TABLE IF NOT EXISTS buildings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code VARCHAR(32) UNIQUE NOT NULL,
  name VARCHAR(160) NOT NULL,
  address TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS floors (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  building_id UUID NOT NULL REFERENCES buildings(id) ON DELETE CASCADE,
  level INTEGER NOT NULL,
  name VARCHAR(120) NOT NULL,
  elevation_y DOUBLE PRECISION NOT NULL DEFAULT 0,
  width DOUBLE PRECISION NOT NULL DEFAULT 26,
  depth DOUBLE PRECISION NOT NULL DEFAULT 18,
  floor_color VARCHAR(16) NOT NULL DEFAULT '#e2e8f0',
  scale_meters_per_unit DOUBLE PRECISION NOT NULL DEFAULT 1.0,
  glb_object_key TEXT,
  walls_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  zones_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  published_version INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS assets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code VARCHAR(64) UNIQUE NOT NULL,
  name VARCHAR(160) NOT NULL,
  asset_type VARCHAR(48) NOT NULL,
  brand VARCHAR(80),
  capacity VARCHAR(40),
  media_type VARCHAR(80),
  purchase_date DATE,
  expiry_date DATE,
  last_inspection_date DATE,
  next_inspection_date DATE,
  building_id UUID NOT NULL REFERENCES buildings(id) ON DELETE CASCADE,
  floor_id UUID NOT NULL REFERENCES floors(id) ON DELETE CASCADE,
  zone_name VARCHAR(100) NOT NULL,
  pos_x DOUBLE PRECISION NOT NULL DEFAULT 0,
  pos_y DOUBLE PRECISION NOT NULL DEFAULT 0,
  pos_z DOUBLE PRECISION NOT NULL DEFAULT 0,
  status VARCHAR(24) NOT NULL DEFAULT 'normal'
    CHECK (status IN ('normal', 'warning', 'critical', 'offline', 'maintenance')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS iot_devices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  device_uid VARCHAR(64) UNIQUE NOT NULL,
  name VARCHAR(140) NOT NULL,
  sensor_type VARCHAR(32) NOT NULL,
  protocol VARCHAR(24) NOT NULL DEFAULT 'mqtt',
  mqtt_topic VARCHAR(255) NOT NULL,
  asset_id UUID REFERENCES assets(id) ON DELETE SET NULL,
  status VARCHAR(24) NOT NULL DEFAULT 'online'
    CHECK (status IN ('online', 'offline', 'revoked')),
  battery_pct SMALLINT NOT NULL DEFAULT 100 CHECK (battery_pct BETWEEN 0 AND 100),
  rssi SMALLINT NOT NULL DEFAULT -65,
  unit VARCHAR(16) NOT NULL DEFAULT 'bar',
  baseline_value DOUBLE PRECISION NOT NULL DEFAULT 15,
  calibration_offset DOUBLE PRECISION NOT NULL DEFAULT 0,
  calibration_scale DOUBLE PRECISION NOT NULL DEFAULT 1,
  last_value DOUBLE PRECISION,
  last_seen_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS telemetry_readings (
  recorded_at TIMESTAMPTZ NOT NULL,
  device_id UUID NOT NULL REFERENCES iot_devices(id) ON DELETE CASCADE,
  value DOUBLE PRECISION NOT NULL,
  battery_pct SMALLINT,
  rssi SMALLINT,
  raw_payload JSONB
);

SELECT create_hypertable('telemetry_readings', 'recorded_at', if_not_exists => TRUE);

CREATE INDEX IF NOT EXISTS idx_telemetry_device_time
  ON telemetry_readings (device_id, recorded_at DESC);

CREATE TABLE IF NOT EXISTS alert_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(140) NOT NULL,
  metric VARCHAR(32) NOT NULL,
  operator VARCHAR(16) NOT NULL,
  threshold DOUBLE PRECISION NOT NULL,
  hysteresis DOUBLE PRECISION NOT NULL DEFAULT 0,
  cooldown_minutes INTEGER NOT NULL DEFAULT 15,
  severity VARCHAR(16) NOT NULL CHECK (severity IN ('warning', 'critical')),
  enabled BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS alerts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  rule_id UUID REFERENCES alert_rules(id) ON DELETE SET NULL,
  asset_id UUID NOT NULL REFERENCES assets(id) ON DELETE CASCADE,
  device_id UUID REFERENCES iot_devices(id) ON DELETE SET NULL,
  severity VARCHAR(16) NOT NULL CHECK (severity IN ('warning', 'critical')),
  state VARCHAR(24) NOT NULL DEFAULT 'open'
    CHECK (state IN ('open', 'acknowledged', 'escalated', 'resolved')),
  reading_value VARCHAR(64),
  message TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  acknowledged_at TIMESTAMPTZ,
  resolved_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_alerts_state_created
  ON alerts (state, created_at DESC);

CREATE TABLE IF NOT EXISTS inspections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  asset_id UUID NOT NULL REFERENCES assets(id) ON DELETE CASCADE,
  inspector_name VARCHAR(120) NOT NULL,
  inspected_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  result VARCHAR(24) NOT NULL CHECK (result IN ('pass', 'needs_attention', 'fail')),
  checklist_answers JSONB NOT NULL DEFAULT '[]'::jsonb,
  notes TEXT,
  photo_object_key TEXT,
  signature_object_key TEXT,
  approval_status VARCHAR(24) NOT NULL DEFAULT 'pending'
    CHECK (approval_status IN ('pending', 'approved', 'rejected')),
  synced_from_offline BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE IF NOT EXISTS maintenance_tickets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code VARCHAR(32) UNIQUE NOT NULL,
  asset_id UUID NOT NULL REFERENCES assets(id) ON DELETE CASCADE,
  title VARCHAR(180) NOT NULL,
  description TEXT,
  priority VARCHAR(16) NOT NULL CHECK (priority IN ('low', 'medium', 'high', 'critical')),
  status VARCHAR(24) NOT NULL DEFAULT 'open'
    CHECK (status IN ('open', 'assigned', 'in_progress', 'done', 'verified')),
  assignee_name VARCHAR(120),
  sla_due_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_name VARCHAR(120) NOT NULL,
  actor_role VARCHAR(48) NOT NULL,
  action VARCHAR(80) NOT NULL,
  target VARCHAR(160) NOT NULL,
  detail TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
