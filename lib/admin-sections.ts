// The admin panel's sections, and what can be done inside each one.
//
// Permissions are stored per action, not per section: "deposits:view" lets you
// read the deposit queue, "deposits:approve" lets you release the money. That
// separation is the whole point — approving a deposit or a withdrawal moves
// real funds, and before this anyone who could see the queue could also clear
// it. A SUPER_ADMIN always has everything; ADMIN and MODERATOR accounts get
// exactly what a super admin ticks (User.adminPermissions).
//
// Client-safe: no server imports here, so the admin navs and the permissions
// editor can use it too. Server-side checks live in lib/admin-permissions.ts.

export const ADMIN_ACTIONS = ["view", "create", "edit", "delete", "approve"] as const;

export type AdminAction = (typeof ADMIN_ACTIONS)[number];

export const ADMIN_ACTION_LABELS: Record<AdminAction, string> = {
  view: "View",
  create: "Create",
  edit: "Edit",
  delete: "Delete",
  approve: "Approve / decide",
};

// Only the verbs a section actually supports. An admin can't "create" a
// deposit, so offering that tick box would be a lie about what it does.
export const ADMIN_SECTIONS = [
  { key: "users", label: "Users", hrefs: ["/admin/users"], actions: ["view", "create", "edit", "delete"] },
  { key: "shares", label: "Shares & purchase requests", hrefs: ["/admin/shares", "/admin/share4-chart", "/admin/purchases"], actions: ["view", "create", "edit", "delete", "approve"] },
  { key: "deposits", label: "Deposits", hrefs: ["/admin/deposits"], actions: ["view", "approve"] },
  { key: "withdrawals", label: "Withdrawals", hrefs: ["/admin/withdrawals"], actions: ["view", "approve"] },
  { key: "checkouts", label: "Checkouts", hrefs: ["/admin/checkouts"], actions: ["view", "create", "delete", "approve"] },
  { key: "airTicket", label: "Air tickets", hrefs: ["/admin/air-ticket"], actions: ["view", "edit"] },
  { key: "taxi", label: "Taxi requests & vendors", hrefs: ["/admin/taxi"], actions: ["view", "create", "edit", "delete"] },
  { key: "blog", label: "Blog", hrefs: ["/admin/blog"], actions: ["view", "create", "edit", "delete"] },
  { key: "islamic", label: "Islamic Center", hrefs: ["/admin/islamic"], actions: ["view", "create", "edit", "delete"] },
  { key: "pickPut", label: "Community moderation (Forum, Pick & Put, Lost & Found)", hrefs: ["/admin/pick-put", "/admin/lost-found"], actions: ["view", "create", "edit", "delete", "approve"] },
  { key: "apply", label: "Visa Apply", hrefs: ["/admin/apply"], actions: ["view", "create", "edit", "delete"] },
  { key: "products", label: "Products", hrefs: ["/admin/products"], actions: ["view", "create", "edit", "delete"] },
  { key: "gcash", label: "SGD → GCash transfers", hrefs: ["/admin/gcash"], actions: ["view", "edit", "approve"] },
  { key: "partners", label: "Partner companies", hrefs: ["/admin/partner-companies"], actions: ["view", "create", "edit", "delete"] },
  { key: "settings", label: "Settings (rates, accounts, site)", hrefs: ["/admin/settings"], actions: ["view", "edit", "delete"] },
] as const;

export type AdminSection = (typeof ADMIN_SECTIONS)[number]["key"];

export const ALL_ADMIN_SECTIONS: AdminSection[] = ADMIN_SECTIONS.map((s) => s.key);

export const STAFF_ROLES = ["SUPER_ADMIN", "ADMIN", "MODERATOR"] as const;

export function isAdminSection(value: string): value is AdminSection {
  return (ALL_ADMIN_SECTIONS as string[]).includes(value);
}

export function actionsForSection(section: AdminSection): readonly AdminAction[] {
  return ADMIN_SECTIONS.find((s) => s.key === section)?.actions ?? [];
}

// How a permission is written down: "deposits:approve".
export function permissionKey(section: AdminSection, action: AdminAction): string {
  return `${section}:${action}`;
}

export const ALL_ADMIN_PERMISSIONS: string[] = ADMIN_SECTIONS.flatMap((s) =>
  s.actions.map((a) => permissionKey(s.key, a))
);

export function isAdminPermission(value: string): boolean {
  return ALL_ADMIN_PERMISSIONS.includes(value);
}

// The section an /admin/... path belongs to, or null for the dashboard and
// anything not tied to a section.
export function sectionForPath(pathname: string): AdminSection | null {
  for (const s of ADMIN_SECTIONS) {
    if (s.hrefs.some((h) => pathname === h || pathname.startsWith(h + "/"))) return s.key;
  }
  return null;
}

// Grants stored before actions existed are bare section keys ("deposits").
// Those meant "everything in this section", so that is what they expand to —
// the database migration rewrites them, and this keeps a stale row or an old
// session honest in the meantime.
export function normalisePermissions(stored: readonly string[]): string[] {
  const out = new Set<string>();
  for (const entry of stored) {
    if (entry.includes(":")) {
      if (isAdminPermission(entry)) out.add(entry);
      continue;
    }
    if (isAdminSection(entry)) {
      for (const a of actionsForSection(entry)) out.add(permissionKey(entry, a));
    }
  }
  return [...out];
}

export function effectivePermissions(role: string, stored: readonly string[]): string[] {
  if (role === "SUPER_ADMIN") return [...ALL_ADMIN_PERMISSIONS];
  if (role !== "ADMIN" && role !== "MODERATOR") return [];
  return normalisePermissions(stored);
}

export function hasPermission(
  role: string,
  stored: readonly string[],
  section: AdminSection,
  action: AdminAction
): boolean {
  if (role === "SUPER_ADMIN") return true;
  return effectivePermissions(role, stored).includes(permissionKey(section, action));
}

// Which sections an account can open at all — any single permission inside a
// section is enough to reach its pages. What they can *do* there is a
// separate check per action.
export function effectiveSections(role: string, stored: readonly string[]): AdminSection[] {
  if (role === "SUPER_ADMIN") return [...ALL_ADMIN_SECTIONS];
  if (role !== "ADMIN" && role !== "MODERATOR") return [];
  const perms = normalisePermissions(stored);
  return ALL_ADMIN_SECTIONS.filter((s) => perms.some((p) => p.startsWith(`${s}:`)));
}
