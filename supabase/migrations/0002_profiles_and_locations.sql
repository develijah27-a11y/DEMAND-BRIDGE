-- 0002_profiles_and_locations.sql
-- User profiles linked to auth.users and Uganda geographic locations

CREATE TABLE profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  role user_role NOT NULL DEFAULT 'customer',
  full_name TEXT NOT NULL DEFAULT '',
  email TEXT,
  phone TEXT,
  phone_verified_at TIMESTAMPTZ,
  email_verified_at TIMESTAMPTZ,
  avatar_url TEXT,
  default_location_id UUID,
  privacy_settings JSONB NOT NULL DEFAULT '{"allow_contact_sharing": false, "marketing_opt_in": false}'::jsonb,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  deleted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_profiles_role ON profiles(role);
CREATE INDEX idx_profiles_phone ON profiles(phone) WHERE phone IS NOT NULL;
CREATE INDEX idx_profiles_email ON profiles(email) WHERE email IS NOT NULL;

CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON profiles
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Automatically create a profile when a new auth.users row is created
CREATE OR REPLACE FUNCTION handle_new_auth_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  assigned_role user_role := 'customer';
  meta_role TEXT;
BEGIN
  meta_role := NEW.raw_user_meta_data->>'intended_role';
  -- Only allow customer or merchant self-registration; admin/owner must be granted explicitly
  IF meta_role = 'merchant' THEN
    assigned_role := 'merchant';
  END IF;

  INSERT INTO public.profiles (id, role, full_name, email, phone, email_verified_at, phone_verified_at)
  VALUES (
    NEW.id,
    assigned_role,
    COALESCE(NEW.raw_user_meta_data->>'full_name', ''),
    NEW.email,
    NEW.phone,
    NEW.email_confirmed_at,
    NEW.phone_confirmed_at
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION handle_new_auth_user();

-- Uganda Locations (Regions, Districts, Sub-counties/Towns)
CREATE TABLE locations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  parent_id UUID REFERENCES locations(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  level TEXT NOT NULL CHECK (level IN ('country', 'region', 'district', 'city_area')),
  region_name TEXT,
  coverage_status coverage_status NOT NULL DEFAULT 'available_for_registration',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INTEGER NOT NULL DEFAULT 100,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_locations_parent ON locations(parent_id);
CREATE INDEX idx_locations_coverage ON locations(coverage_status, is_active);

ALTER TABLE profiles
  ADD CONSTRAINT fk_profiles_default_location
  FOREIGN KEY (default_location_id) REFERENCES locations(id) ON DELETE SET NULL;

CREATE TRIGGER trg_locations_updated_at
  BEFORE UPDATE ON locations
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();
