import { cache } from "react";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import {
  effectivePermissions,
  effectiveSections,
  hasPermission,
  permissionKey,
  type AdminAction,
  type AdminSection,
} from "@/lib/admin-sections";

type Session = NonNullable<Awaited<ReturnType<typeof getSession>>>;

export type AdminAccess = {
  session: Session;
  sections: AdminSection[];
  permissions: string[];
};

// The signed-in staff member, the sections they may open and the actions they
// may perform, read fresh from the database on every request (like
// getSession's role check), so a super admin's change applies on the staff
// member's next click. Null for anyone who isn't staff.
export const getAdminAccess = cache(async (): Promise<AdminAccess | null> => {
  const session = await getSession();
  if (!session) return null;
  if (!["SUPER_ADMIN", "ADMIN", "MODERATOR"].includes(session.role)) return null;
  const user = await prisma.user.findUnique({
    where: { id: session.userId },
    select: { adminPermissions: true },
  });
  const stored = user?.adminPermissions ?? [];
  return {
    session,
    sections: effectiveSections(session.role, stored),
    permissions: effectivePermissions(session.role, stored),
  };
});

// ── Section level: can this person open the page at all ──────────────────────
// Any single permission inside a section is enough to reach it. What they can
// actually do once there is decided per action, below.

export async function hasAdminSection(section: AdminSection): Promise<boolean> {
  const access = await getAdminAccess();
  return !!access?.sections.includes(section);
}

// For admin pages and redirecting server actions: sends anyone without the
// section away instead of rendering or running anything.
export async function requireAdminSection(
  section: AdminSection,
  options: { roles?: readonly string[] } = {},
): Promise<Session> {
  const access = await getAdminAccess();
  if (!access) {
    const session = await getSession();
    redirect(session ? "/dashboard" : "/admin-login");
  }
  if (options.roles && !options.roles.includes(access.session.role)) redirect("/admin");
  if (!access.sections.includes(section)) redirect("/admin?denied=" + section);
  return access.session;
}

// For server actions that report errors instead of redirecting.
export async function checkAdminSection(
  section: AdminSection,
  options: { roles?: readonly string[] } = {},
): Promise<Session | null> {
  const access = await getAdminAccess();
  if (!access) return null;
  if (options.roles && !options.roles.includes(access.session.role)) return null;
  if (!access.sections.includes(section)) return null;
  return access.session;
}

// ── Action level: can this person actually do the thing ──────────────────────
// This is what stops an account that can read the deposit queue from also
// releasing the money in it.

export async function hasAdminPermission(
  section: AdminSection,
  action: AdminAction,
): Promise<boolean> {
  const access = await getAdminAccess();
  if (!access) return false;
  return hasPermission(access.session.role, access.permissions, section, action);
}

export async function requireAdminPermission(
  section: AdminSection,
  action: AdminAction,
  options: { roles?: readonly string[] } = {},
): Promise<Session> {
  const access = await getAdminAccess();
  if (!access) {
    const session = await getSession();
    redirect(session ? "/dashboard" : "/admin-login");
  }
  if (options.roles && !options.roles.includes(access.session.role)) redirect("/admin");
  if (!access.permissions.includes(permissionKey(section, action))) {
    redirect(`/admin?denied=${section}&action=${action}`);
  }
  return access.session;
}

export async function checkAdminPermission(
  section: AdminSection,
  action: AdminAction,
  options: { roles?: readonly string[] } = {},
): Promise<Session | null> {
  const access = await getAdminAccess();
  if (!access) return null;
  if (options.roles && !options.roles.includes(access.session.role)) return null;
  if (!access.permissions.includes(permissionKey(section, action))) return null;
  return access.session;
}
