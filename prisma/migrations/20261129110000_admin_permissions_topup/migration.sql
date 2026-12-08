-- Two actions were added after the first expansion ran: creating a user, and
-- deleting a bank rate / payment account. Anyone who already had the whole of
-- "users" or "settings" should have them, otherwise the expansion would have
-- quietly taken an ability away.
--
-- Only tops up accounts that already hold every other action in that section,
-- so a deliberately narrow grant stays narrow.
UPDATE "User"
SET "adminPermissions" = array_append("adminPermissions", 'users:create')
WHERE "adminPermissions" @> ARRAY['users:view','users:edit','users:delete']::TEXT[]
  AND NOT ("adminPermissions" @> ARRAY['users:create']::TEXT[]);

UPDATE "User"
SET "adminPermissions" = array_append("adminPermissions", 'settings:delete')
WHERE "adminPermissions" @> ARRAY['settings:view','settings:edit']::TEXT[]
  AND NOT ("adminPermissions" @> ARRAY['settings:delete']::TEXT[]);
