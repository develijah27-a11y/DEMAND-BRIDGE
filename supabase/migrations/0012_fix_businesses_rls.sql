-- 0012_fix_businesses_rls.sql
-- Ensure business owners can always SELECT their newly inserted pending business row

DROP POLICY IF EXISTS businesses_read ON businesses;
CREATE POLICY businesses_read ON businesses FOR SELECT
  USING (
    (status = 'active' AND deleted_at IS NULL)
    OR owner_profile_id = auth.uid()
    OR is_business_member(id)
    OR is_admin_or_owner()
  );
