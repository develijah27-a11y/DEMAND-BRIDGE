-- 0013_phase1_pipeline_and_matching_statuses.sql
-- Add transparent matching statuses and 8-stage merchant opportunity pipeline statuses

ALTER TYPE request_status ADD VALUE IF NOT EXISTS 'no_available_suppliers';
ALTER TYPE request_status ADD VALUE IF NOT EXISTS 'partially_fulfilled';

ALTER TYPE lead_status ADD VALUE IF NOT EXISTS 'reviewing';
ALTER TYPE lead_status ADD VALUE IF NOT EXISTS 'preparing_quote';
ALTER TYPE lead_status ADD VALUE IF NOT EXISTS 'customer_reviewing';
ALTER TYPE lead_status ADD VALUE IF NOT EXISTS 'follow_up_required';
