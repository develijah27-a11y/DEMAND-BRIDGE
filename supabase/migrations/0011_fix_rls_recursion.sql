-- 0011_fix_rls_recursion.sql
-- Break circular RLS dependency between purchase_requests and leads/quotations
-- using SECURITY DEFINER helper functions.

CREATE OR REPLACE FUNCTION is_request_owner(target_request_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.purchase_requests
    WHERE id = target_request_id
      AND customer_id = auth.uid()
  );
$$;

CREATE OR REPLACE FUNCTION has_lead_for_request(target_request_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.leads l
    WHERE l.request_id = target_request_id
      AND public.is_business_member(l.business_id)
  );
$$;

-- Replace purchase_requests SELECT policy
DROP POLICY IF EXISTS requests_select ON purchase_requests;
CREATE POLICY requests_select ON purchase_requests FOR SELECT
  USING (
    customer_id = auth.uid()
    OR is_admin_or_owner()
    OR has_lead_for_request(id)
  );

-- Replace request_attributes policies
DROP POLICY IF EXISTS req_attrs_select ON request_attributes;
CREATE POLICY req_attrs_select ON request_attributes FOR SELECT
  USING (
    is_request_owner(request_id)
    OR is_admin_or_owner()
    OR has_lead_for_request(request_id)
  );

DROP POLICY IF EXISTS req_attrs_insert_own ON request_attributes;
CREATE POLICY req_attrs_insert_own ON request_attributes FOR INSERT
  WITH CHECK (is_request_owner(request_id));

-- Replace request_attachments policies
DROP POLICY IF EXISTS req_attach_select ON request_attachments;
CREATE POLICY req_attach_select ON request_attachments FOR SELECT
  USING (
    is_request_owner(request_id)
    OR is_admin_or_owner()
    OR has_lead_for_request(request_id)
  );

DROP POLICY IF EXISTS req_attach_insert_own ON request_attachments;
CREATE POLICY req_attach_insert_own ON request_attachments FOR INSERT
  WITH CHECK (is_request_owner(request_id));

-- Replace leads SELECT policy
DROP POLICY IF EXISTS leads_select ON leads;
CREATE POLICY leads_select ON leads FOR SELECT
  USING (
    is_business_member(business_id)
    OR is_admin_or_owner()
    OR is_request_owner(request_id)
  );

-- Replace quotations SELECT & UPDATE policies
DROP POLICY IF EXISTS quotations_select ON quotations;
CREATE POLICY quotations_select ON quotations FOR SELECT
  USING (
    is_business_member(business_id)
    OR is_admin_or_owner()
    OR is_request_owner(request_id)
  );

DROP POLICY IF EXISTS quotations_update ON quotations;
CREATE POLICY quotations_update ON quotations FOR UPDATE
  USING (
    is_business_member(business_id)
    OR is_admin_or_owner()
    OR is_request_owner(request_id)
  );

-- Replace quotation_items SELECT policy
DROP POLICY IF EXISTS quotation_items_select ON quotation_items;
CREATE POLICY quotation_items_select ON quotation_items FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM quotations q
      WHERE q.id = quotation_items.quotation_id
        AND (is_business_member(q.business_id) OR is_admin_or_owner() OR is_request_owner(q.request_id))
    )
  );
