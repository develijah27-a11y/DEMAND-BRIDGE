-- 0003_categories_and_attributes.sql
-- Dynamic, admin-configurable category & attribute schema

CREATE TABLE categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  parent_id UUID REFERENCES categories(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  description TEXT,
  icon_name TEXT DEFAULT 'Layers',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  is_visible_publicly BOOLEAN NOT NULL DEFAULT TRUE,
  lead_price_ugx INTEGER NOT NULL DEFAULT 3000 CHECK (lead_price_ugx >= 0),
  max_matches_per_request INTEGER NOT NULL DEFAULT 5 CHECK (max_matches_per_request BETWEEN 1 AND 15),
  requires_merchant_verification BOOLEAN NOT NULL DEFAULT TRUE,
  matching_config JSONB NOT NULL DEFAULT '{"min_score": 25}'::jsonb,
  sort_order INTEGER NOT NULL DEFAULT 100,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_categories_parent ON categories(parent_id);
CREATE INDEX idx_categories_active_public ON categories(is_active, is_visible_publicly);

CREATE TRIGGER trg_categories_updated_at
  BEFORE UPDATE ON categories
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Dynamic request fields configurable per category
CREATE TABLE category_attributes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id UUID NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
  field_key TEXT NOT NULL,
  label TEXT NOT NULL,
  field_type TEXT NOT NULL CHECK (field_type IN ('text', 'number', 'select', 'multiselect', 'boolean', 'textarea')),
  applies_to_request_type request_type, -- NULL means applies to all request types
  options JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_required BOOLEAN NOT NULL DEFAULT FALSE,
  placeholder TEXT,
  sort_order INTEGER NOT NULL DEFAULT 100,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (category_id, field_key)
);

CREATE INDEX idx_category_attributes_category ON category_attributes(category_id, is_active);

CREATE TRIGGER trg_category_attributes_updated_at
  BEFORE UPDATE ON category_attributes
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();
