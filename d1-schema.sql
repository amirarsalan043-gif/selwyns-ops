-- Selwyns Transport — Cloudflare D1 (SQLite) Free Database Schema
-- Run via: npx wrangler d1 execute selwyns-db --remote --file=./d1-schema.sql

CREATE TABLE IF NOT EXISTS workspace_state (
  id TEXT PRIMARY KEY,
  payload TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS eod_pdfs (
  id TEXT PRIMARY KEY,
  file_name TEXT NOT NULL,
  date_iso TEXT NOT NULL,
  date_label TEXT NOT NULL,
  saved_by TEXT NOT NULL,
  saved_at TEXT NOT NULL,
  run_count INTEGER NOT NULL DEFAULT 0,
  total_stops INTEGER NOT NULL DEFAULT 0,
  return_rows INTEGER NOT NULL DEFAULT 0,
  pdf_data_url TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_eod_pdfs_date ON eod_pdfs(date_iso DESC, saved_at DESC);
