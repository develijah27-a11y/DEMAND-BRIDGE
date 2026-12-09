-- 0009_rls_and_security_functions.sql
-- Row Level Security policies and SECURITY DEFINER helper functions

-- Helper functions (prevent recursive RLS lookups)
CREATE OR REPLACE FUNCTION current_user_role()
RETURNS user_role
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role FROM public.profiles WHERE id = auth.uid();
$$;

CREATE OR REPLACE FUNCTION is_admin_or_owner()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(current_user_role() IN ('admin', 'owner'), FALSE);
$$;

CREATE OR REPLACE FUNCTION is_owner()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(current_user_role() = 'owner', FALSE);
$$;

CREATE OR REPLACE FUNCTION is_business_member(target_business_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.business_members
    WHERE business_id = target_business_id
      AND profile_id = auth.uid()
      AND is_active = TRUE
  ) OR EXISTS (
    SELECT 1 FROM public.businesses
    WHERE id = target_business_id
      AND owner_profile_id = auth.uid()
  );
$$;

-- Enable RLS on ALL tables
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE locations ENABLE ROW LEVEL SECURITY;
ALTER TABLE categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE category_attributes ENABLE ROW LEVEL SECURITY;
ALTER TABLE businesses ENABLE ROW LEVEL SECURITY;
ALTER TABLE business_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE business_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE business_capabilities ENABLE ROW LEVEL SECURITY;
ALTER TABLE business_service_areas ENABLE ROW LEVEL SECURITY;
ALTER TABLE saved_businesses ENABLE ROW LEVEL SECURITY;
ALTER TABLE purchase_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE request_attributes ENABLE ROW LEVEL SECURITY;
ALTER TABLE request_attachments ENABLE ROW LEVEL SECURITY;
ALTER TABLE matches ENABLE ROW LEVEL SECURITY;
ALTER TABLE leads ENABLE ROW LEVEL SECURITY;
ALTER TABLE lead_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE quotations ENABLE ROW LEVEL SECURITY;
ALTER TABLE quotation_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE transaction_outcomes ENABLE ROW LEVEL SECURITY;
ALTER TABLE reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE complaints ENABLE ROW LEVEL SECURITY;
ALTER TABLE conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE conversation_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE notification_deliveries ENABLE ROW LEVEL SECURITY;
ALTER TABLE subscription_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE billing_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE payment_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE refunds ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE platform_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE platform_events ENABLE ROW LEVEL SECURITY;

-- PROFILES
CREATE POLICY profiles_select_own_or_admin ON profiles FOR SELECT
  USING (id = auth.uid() OR is_admin_or_owner());
CREATE POLICY profiles_update_own ON profiles FOR UPDATE
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid() AND role = (SELECT p.role FROM profiles p WHERE p.id = auth.uid()));
CREATE POLICY profiles_owner_manage ON profiles FOR ALL
  USING (is_owner()) WITH CHECK (is_owner());

-- LOCATIONS & CATEGORIES (Public read for active; admin/owner manage)
CREATE POLICY locations_public_read ON locations FOR SELECT
  USING (is_active = TRUE OR is_admin_or_owner());
CREATE POLICY locations_admin_write ON locations FOR ALL
  USING (is_admin_or_owner()) WITH CHECK (is_admin_or_owner());

CREATE POLICY categories_public_read ON categories FOR SELECT
  USING ((is_active = TRUE AND is_visible_publicly = TRUE) OR is_admin_or_owner());
CREATE POLICY categories_admin_write ON categories FOR ALL
  USING (is_admin_or_owner()) WITH CHECK (is_admin_or_owner());

CREATE POLICY cat_attrs_public_read ON category_attributes FOR SELECT
  USING (is_active = TRUE OR is_admin_or_owner());
CREATE POLICY cat_attrs_admin_write ON category_attributes FOR ALL
  USING (is_admin_or_owner()) WITH CHECK (is_admin_or_owner());

-- BUSINESSES & SUPPLY
CREATE POLICY businesses_read ON businesses FOR SELECT
  USING (
    (status = 'active' AND deleted_at IS NULL)
    OR is_business_member(id)
    OR is_admin_or_owner()
  );
CREATE POLICY businesses_insert_merchant ON businesses FOR INSERT
  WITH CHECK (owner_profile_id = auth.uid() AND current_user_role() IN ('merchant', 'admin', 'owner'));
CREATE POLICY businesses_update_member_or_admin ON businesses FOR UPDATE
  USING (is_business_member(id) OR is_admin_or_owner())
  WITH CHECK (is_business_member(id) OR is_admin_or_owner());

CREATE POLICY business_members_read ON business_members FOR SELECT
  USING (profile_id = auth.uid() OR is_business_member(business_id) OR is_admin_or_owner());
CREATE POLICY business_members_manage ON business_members FOR ALL
  USING (is_business_member(business_id) OR is_admin_or_owner())
  WITH CHECK (is_business_member(business_id) OR is_admin_or_owner());

CREATE POLICY business_cats_read ON business_categories FOR SELECT USING (TRUE);
CREATE POLICY business_cats_write ON business_categories FOR ALL
  USING (is_business_member(business_id) OR is_admin_or_owner())
  WITH CHECK (is_business_member(business_id) OR is_admin_or_owner());

CREATE POLICY business_caps_read ON business_capabilities FOR SELECT USING (TRUE);
CREATE POLICY business_caps_write ON business_capabilities FOR ALL
  USING (is_business_member(business_id) OR is_admin_or_owner())
  WITH CHECK (is_business_member(business_id) OR is_admin_or_owner());

CREATE POLICY business_areas_read ON business_service_areas FOR SELECT USING (TRUE);
CREATE POLICY business_areas_write ON business_service_areas FOR ALL
  USING (is_business_member(business_id) OR is_admin_or_owner())
  WITH CHECK (is_business_member(business_id) OR is_admin_or_owner());

CREATE POLICY saved_businesses_own ON saved_businesses FOR ALL
  USING (customer_id = auth.uid()) WITH CHECK (customer_id = auth.uid());

-- PURCHASE REQUESTS (Strict customer isolation; merchants only see via assigned leads)
CREATE POLICY requests_select ON purchase_requests FOR SELECT
  USING (
    customer_id = auth.uid()
    OR is_admin_or_owner()
    OR EXISTS (
      SELECT 1 FROM leads l
      WHERE l.request_id = purchase_requests.id
        AND is_business_member(l.business_id)
    )
  );
CREATE POLICY requests_insert_customer ON purchase_requests FOR INSERT
  WITH CHECK (customer_id = auth.uid());
CREATE POLICY requests_update_own_or_admin ON purchase_requests FOR UPDATE
  USING (customer_id = auth.uid() OR is_admin_or_owner())
  WITH CHECK (customer_id = auth.uid() OR is_admin_or_owner());

CREATE POLICY req_attrs_select ON request_attributes FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM purchase_requests pr
      WHERE pr.id = request_attributes.request_id
        AND (pr.customer_id = auth.uid() OR is_admin_or_owner() OR EXISTS (
          SELECT 1 FROM leads l WHERE l.request_id = pr.id AND is_business_member(l.business_id)
        ))
    )
  );
CREATE POLICY req_attrs_insert_own ON request_attributes FOR INSERT
  WITH CHECK (EXISTS (SELECT 1 FROM purchase_requests pr WHERE pr.id = request_attributes.request_id AND pr.customer_id = auth.uid()));

CREATE POLICY req_attach_select ON request_attachments FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM purchase_requests pr
      WHERE pr.id = request_attachments.request_id
        AND (pr.customer_id = auth.uid() OR is_admin_or_owner() OR EXISTS (
          SELECT 1 FROM leads l WHERE l.request_id = pr.id AND is_business_member(l.business_id)
        ))
    )
  );
CREATE POLICY req_attach_insert_own ON request_attachments FOR INSERT
  WITH CHECK (EXISTS (SELECT 1 FROM purchase_requests pr WHERE pr.id = request_attachments.request_id AND pr.customer_id = auth.uid()));

-- MATCHES & LEADS
CREATE POLICY matches_admin_or_merchant ON matches FOR SELECT
  USING (is_admin_or_owner() OR is_business_member(business_id));
CREATE POLICY matches_admin_write ON matches FOR ALL
  USING (is_admin_or_owner()) WITH CHECK (is_admin_or_owner());

CREATE POLICY leads_select ON leads FOR SELECT
  USING (
    is_business_member(business_id)
    OR is_admin_or_owner()
    OR EXISTS (SELECT 1 FROM purchase_requests pr WHERE pr.id = leads.request_id AND pr.customer_id = auth.uid())
  );
CREATE POLICY leads_update_merchant_or_admin ON leads FOR UPDATE
  USING (is_business_member(business_id) OR is_admin_or_owner())
  WITH CHECK (is_business_member(business_id) OR is_admin_or_owner());

CREATE POLICY lead_events_select ON lead_events FOR SELECT
  USING (
    is_admin_or_owner()
    OR EXISTS (SELECT 1 FROM leads l WHERE l.id = lead_events.lead_id AND is_business_member(l.business_id))
  );
CREATE POLICY lead_events_insert ON lead_events FOR INSERT
  WITH CHECK (
    is_admin_or_owner()
    OR EXISTS (SELECT 1 FROM leads l WHERE l.id = lead_events.lead_id AND is_business_member(l.business_id))
  );

-- QUOTATIONS & OUTCOMES
CREATE POLICY quotations_select ON quotations FOR SELECT
  USING (
    is_business_member(business_id)
    OR is_admin_or_owner()
    OR EXISTS (SELECT 1 FROM purchase_requests pr WHERE pr.id = quotations.request_id AND pr.customer_id = auth.uid())
  );
CREATE POLICY quotations_merchant_write ON quotations FOR INSERT
  WITH CHECK (is_business_member(business_id));
CREATE POLICY quotations_update ON quotations FOR UPDATE
  USING (
    is_business_member(business_id)
    OR is_admin_or_owner()
    OR EXISTS (SELECT 1 FROM purchase_requests pr WHERE pr.id = quotations.request_id AND pr.customer_id = auth.uid())
  );

CREATE POLICY quotation_items_select ON quotation_items FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM quotations q
      WHERE q.id = quotation_items.quotation_id
        AND (is_business_member(q.business_id) OR is_admin_or_owner() OR EXISTS (
          SELECT 1 FROM purchase_requests pr WHERE pr.id = q.request_id AND pr.customer_id = auth.uid()
        ))
    )
  );
CREATE POLICY quotation_items_merchant_write ON quotation_items FOR ALL
  USING (EXISTS (SELECT 1 FROM quotations q WHERE q.id = quotation_items.quotation_id AND is_business_member(q.business_id)))
  WITH CHECK (EXISTS (SELECT 1 FROM quotations q WHERE q.id = quotation_items.quotation_id AND is_business_member(q.business_id)));

CREATE POLICY outcomes_select ON transaction_outcomes FOR SELECT
  USING (customer_id = auth.uid() OR is_business_member(business_id) OR is_admin_or_owner());
CREATE POLICY outcomes_write ON transaction_outcomes FOR ALL
  USING (customer_id = auth.uid() OR is_business_member(business_id) OR is_admin_or_owner())
  WITH CHECK (customer_id = auth.uid() OR is_business_member(business_id) OR is_admin_or_owner());

CREATE POLICY reviews_public_read ON reviews FOR SELECT
  USING (is_published = TRUE OR customer_id = auth.uid() OR is_admin_or_owner());
CREATE POLICY reviews_customer_insert ON reviews FOR INSERT
  WITH CHECK (customer_id = auth.uid());

CREATE POLICY complaints_select ON complaints FOR SELECT
  USING (reporter_id = auth.uid() OR is_admin_or_owner());
CREATE POLICY complaints_insert ON complaints FOR INSERT
  WITH CHECK (reporter_id = auth.uid());
CREATE POLICY complaints_admin_update ON complaints FOR UPDATE
  USING (is_admin_or_owner()) WITH CHECK (is_admin_or_owner());

-- MESSAGING & NOTIFICATIONS
CREATE POLICY conversations_access ON conversations FOR SELECT
  USING (customer_id = auth.uid() OR is_business_member(business_id) OR is_admin_or_owner());
CREATE POLICY conversations_insert ON conversations FOR INSERT
  WITH CHECK (customer_id = auth.uid() OR is_business_member(business_id) OR is_admin_or_owner());

CREATE POLICY conv_members_access ON conversation_members FOR ALL
  USING (profile_id = auth.uid() OR is_admin_or_owner())
  WITH CHECK (profile_id = auth.uid() OR is_admin_or_owner());

CREATE POLICY messages_access ON messages FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM conversations c
      WHERE c.id = messages.conversation_id
        AND (c.customer_id = auth.uid() OR is_business_member(c.business_id) OR is_admin_or_owner())
    )
  );
CREATE POLICY messages_insert ON messages FOR INSERT
  WITH CHECK (
    sender_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM conversations c
      WHERE c.id = messages.conversation_id
        AND (c.customer_id = auth.uid() OR is_business_member(c.business_id))
    )
  );

CREATE POLICY notifications_own ON notifications FOR SELECT
  USING (user_id = auth.uid() OR is_admin_or_owner());
CREATE POLICY notifications_own_update ON notifications FOR UPDATE
  USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

CREATE POLICY notif_deliveries_admin ON notification_deliveries FOR SELECT
  USING (is_admin_or_owner());

-- BILLING & PLANS
CREATE POLICY plans_public_read ON subscription_plans FOR SELECT USING (is_active = TRUE OR is_admin_or_owner());
CREATE POLICY plans_owner_write ON subscription_plans FOR ALL
  USING (is_owner()) WITH CHECK (is_owner());

CREATE POLICY subscriptions_read ON subscriptions FOR SELECT
  USING (is_business_member(business_id) OR is_admin_or_owner());
CREATE POLICY subscriptions_write ON subscriptions FOR ALL
  USING (is_owner() OR is_admin_or_owner()) WITH CHECK (is_owner() OR is_admin_or_owner());

CREATE POLICY billing_records_read ON billing_records FOR SELECT
  USING (is_business_member(business_id) OR is_admin_or_owner());
CREATE POLICY billing_records_owner_admin ON billing_records FOR ALL
  USING (is_admin_or_owner()) WITH CHECK (is_admin_or_owner());

CREATE POLICY payment_records_read ON payment_records FOR SELECT
  USING (is_business_member(business_id) OR is_admin_or_owner());
CREATE POLICY payment_records_insert ON payment_records FOR INSERT
  WITH CHECK (is_business_member(business_id) OR is_admin_or_owner());
CREATE POLICY payment_records_verify ON payment_records FOR UPDATE
  USING (is_admin_or_owner()) WITH CHECK (is_admin_or_owner());

CREATE POLICY refunds_read ON refunds FOR SELECT
  USING (is_business_member(business_id) OR is_admin_or_owner());
CREATE POLICY refunds_write ON refunds FOR ALL
  USING (is_admin_or_owner()) WITH CHECK (is_admin_or_owner());

-- AUDIT, SETTINGS, EVENTS
CREATE POLICY audit_logs_read ON audit_logs FOR SELECT
  USING (is_owner() OR (is_admin_or_owner() AND is_sensitive = FALSE));

CREATE POLICY platform_settings_read ON platform_settings FOR SELECT
  USING (is_public = TRUE OR is_owner() OR (is_admin_or_owner() AND is_owner_only = FALSE));
CREATE POLICY platform_settings_owner_write ON platform_settings FOR ALL
  USING (is_owner()) WITH CHECK (is_owner());

CREATE POLICY platform_events_read ON platform_events FOR SELECT
  USING (is_admin_or_owner());
