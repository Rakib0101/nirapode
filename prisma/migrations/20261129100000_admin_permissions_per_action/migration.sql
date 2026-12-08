-- Per-action admin permissions.
--
-- adminPermissions used to hold bare section keys ('deposits'), meaning
-- "everything in this section". They now hold 'section:action' pairs, so
-- viewing the deposit queue and releasing the money are separate grants.
--
-- Every existing grant expands to all the actions that section supports, so
-- no staff member gains or loses anything the moment this ships. Only rows
-- still holding the old bare-key format are touched, which makes this safe to
-- re-run.
--
-- Hand-written (see 20261115160000_web_push_subscriptions for why).
UPDATE "User"
SET "adminPermissions" = COALESCE((
  SELECT array_agg(DISTINCT expanded)
  FROM unnest("adminPermissions") AS s(section)
  CROSS JOIN LATERAL unnest(
    CASE s.section
      WHEN 'users'       THEN ARRAY['view','edit','delete']
      WHEN 'shares'      THEN ARRAY['view','create','edit','delete','approve']
      WHEN 'deposits'    THEN ARRAY['view','approve']
      WHEN 'withdrawals' THEN ARRAY['view','approve']
      WHEN 'checkouts'   THEN ARRAY['view','create','delete','approve']
      WHEN 'airTicket'   THEN ARRAY['view','edit']
      WHEN 'taxi'        THEN ARRAY['view','create','edit','delete']
      WHEN 'blog'        THEN ARRAY['view','create','edit','delete']
      WHEN 'islamic'     THEN ARRAY['view','create','edit','delete']
      WHEN 'pickPut'     THEN ARRAY['view','create','edit','delete','approve']
      WHEN 'apply'       THEN ARRAY['view','create','edit','delete']
      WHEN 'products'    THEN ARRAY['view','create','edit','delete']
      WHEN 'gcash'       THEN ARRAY['view','edit','approve']
      WHEN 'partners'    THEN ARRAY['view','create','edit','delete']
      WHEN 'settings'    THEN ARRAY['view','edit']
      ELSE ARRAY[]::TEXT[]
    END
  ) AS a(action)
  CROSS JOIN LATERAL (SELECT s.section || ':' || a.action AS expanded) e
), ARRAY[]::TEXT[])
WHERE cardinality("adminPermissions") > 0
  -- only the old format: a bare section key has no colon in it
  AND NOT EXISTS (
    SELECT 1 FROM unnest("adminPermissions") AS t(p) WHERE p LIKE '%:%'
  );
