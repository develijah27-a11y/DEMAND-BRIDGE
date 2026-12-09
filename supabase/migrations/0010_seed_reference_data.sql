-- 0010_seed_reference_data.sql
-- Non-fake baseline reference data: Uganda locations, configurable categories, and subscription plans

-- 1. Subscription Plans
INSERT INTO subscription_plans (code, name, description, monthly_price_ugx, monthly_lead_allowance, features, sort_order)
VALUES
  (
    'free',
    'Starter (Free)',
    'Pay-per-qualified-lead access for businesses testing DemandBridge.',
    0,
    5,
    '["Up to 5 qualified leads/month", "Standard business profile", "Basic quotation builder", "In-app notifications"]'::jsonb,
    1
  ),
  (
    'growth',
    'Growth Plan',
    'Built for active Ugandan businesses scaling customer acquisition.',
    30000,
    25,
    '["Up to 25 qualified leads/month", "Enhanced verified profile", "Conversion & response analytics", "Priority verification & support", "Advanced lead pipeline"]'::jsonb,
    2
  )
ON CONFLICT (code) DO NOTHING;

-- 2. Initial Configurable Categories (Admin can edit, add, or deactivate any)
INSERT INTO categories (name, slug, description, icon_name, lead_price_ugx, is_active, is_visible_publicly, sort_order)
VALUES
  ('Electronics & Appliances', 'electronics-appliances', 'Laptops, solar inverters, TVs, kitchen appliances, and genuine accessories.', 'Laptop', 3500, TRUE, TRUE, 1),
  ('Construction Materials & Services', 'construction-materials', 'Cement, steel, roofing, plumbing, electrical works, and contracting.', 'HardHat', 5000, TRUE, TRUE, 2),
  ('Agriculture & Agribusiness Supplies', 'agriculture-supplies', 'Seeds, fertilizers, irrigation systems, feeds, and farm equipment.', 'Sprout', 3000, TRUE, TRUE, 3),
  ('Home & Professional Services', 'home-professional-services', 'Repairs, installations, cleaning, security, and maintenance.', 'Wrench', 2500, TRUE, TRUE, 4),
  ('Wholesale & Retail Supply', 'wholesale-retail', 'Bulk consumer goods, packaging, and commercial restocking.', 'Package', 3000, TRUE, TRUE, 5),
  ('Business & Professional Services', 'business-services', 'Accounting, legal, printing, branding, IT support, and consulting.', 'Briefcase', 4000, TRUE, TRUE, 6),
  ('Events & Hospitality', 'events-hospitality', 'Catering, tents, sound systems, venues, and event management.', 'Calendar', 3000, TRUE, TRUE, 7),
  ('Transport & Logistics', 'transport-logistics', 'Cargo delivery, moving services, fleet hire, and clearing.', 'Truck', 3500, TRUE, TRUE, 8),
  ('Office & Industrial Supplies', 'office-industrial', 'Furniture, stationery, safety gear, and industrial consumables.', 'Building2', 3500, TRUE, TRUE, 9)
ON CONFLICT (slug) DO NOTHING;

-- 3. Uganda Reference Locations (Honest initial coverage: available_for_registration)
INSERT INTO locations (name, slug, level, region_name, coverage_status, sort_order)
VALUES
  ('Kampala', 'kampala', 'district', 'Central', 'available_for_registration', 1),
  ('Wakiso', 'wakiso', 'district', 'Central', 'available_for_registration', 2),
  ('Mukono', 'mukono', 'district', 'Central', 'available_for_registration', 3),
  ('Entebbe', 'entebbe', 'city_area', 'Central', 'available_for_registration', 4),
  ('Jinja', 'jinja', 'district', 'Eastern', 'available_for_registration', 5),
  ('Mbale', 'mbale', 'district', 'Eastern', 'available_for_registration', 6),
  ('Mbarara', 'mbarara', 'district', 'Western', 'available_for_registration', 7),
  ('Fort Portal', 'fort-portal', 'district', 'Western', 'available_for_registration', 8),
  ('Gulu', 'gulu', 'district', 'Northern', 'available_for_registration', 9),
  ('Lira', 'lira', 'district', 'Northern', 'available_for_registration', 10),
  ('Arua', 'arua', 'district', 'Northern', 'available_for_registration', 11),
  ('Masaka', 'masaka', 'district', 'Central', 'available_for_registration', 12),
  ('Hoima', 'hoima', 'district', 'Western', 'available_for_registration', 13),
  ('Soroti', 'soroti', 'district', 'Eastern', 'available_for_registration', 14),
  ('Kabale', 'kabale', 'district', 'Western', 'available_for_registration', 15)
ON CONFLICT (slug) DO NOTHING;

-- 4. Default Platform Settings
INSERT INTO platform_settings (key, value, is_public, is_owner_only, description)
VALUES
  ('default_max_matches', '5'::jsonb, FALSE, FALSE, 'Default maximum number of merchants matched per request'),
  ('default_lead_price_ugx', '3000'::jsonb, FALSE, TRUE, 'Fallback pay-per-qualified-lead price in UGX'),
  ('payment_instructions', '{"mtn_momo": "Merchant Code: Pending Setup", "airtel_money": "Merchant Code: Pending Setup", "note": "Include your invoice reference when paying."}'::jsonb, TRUE, TRUE, 'Public payment reconciliation instructions')
ON CONFLICT (key) DO NOTHING;
