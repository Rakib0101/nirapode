"use client";

import { useActionState, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { setAdminPermissionsAction } from "@/app/actions/admin-users";
import {
  ADMIN_ACTIONS,
  ADMIN_ACTION_LABELS,
  ADMIN_SECTIONS,
  ALL_ADMIN_PERMISSIONS,
  normalisePermissions,
  permissionKey,
  type AdminAction,
  type AdminSection,
} from "@/lib/admin-sections";

// Super admin only: pick exactly what an Admin / Moderator can do, one action
// at a time. A row with only "View" ticked is a read-only account — which is
// the point for Deposits, Withdrawals and GCash, where "Approve" moves money.
export function AdminAccessDialog({
  user,
  onClose,
}: {
  user: { id: string; fullName: string; role: string; adminPermissions: string[] };
  onClose: () => void;
}) {
  const router = useRouter();
  // Grants saved before this screen existed are bare section keys; normalising
  // on open means an old account shows as fully ticked rather than empty.
  const [checked, setChecked] = useState<Set<string>>(
    () => new Set(normalisePermissions(user.adminPermissions))
  );
  const [state, action, pending] = useActionState(setAdminPermissionsAction, null);

  useEffect(() => {
    if (state?.success) {
      router.refresh();
      onClose();
    }
  }, [state, router, onClose]);

  function setMany(keys: string[], on: boolean) {
    setChecked((prev) => {
      const next = new Set(prev);
      for (const k of keys) {
        if (on) next.add(k);
        else next.delete(k);
      }
      return next;
    });
  }

  function toggle(key: string) {
    setChecked((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  const allOn = checked.size === ALL_ADMIN_PERMISSIONS.length;

  // Ticking any action implies the person can open the section, so "View" is
  // offered but a row is considered active if anything in it is ticked.
  function rowKeys(section: AdminSection, actions: readonly AdminAction[]) {
    return actions.map((a) => permissionKey(section, a));
  }

  return (
    <div className="fixed inset-0 z-60 flex items-center justify-center p-4 pb-20 lg:pb-4">
      <div className="absolute inset-0 bg-black/50" onClick={() => !pending && onClose()} />
      <div className="relative bg-white rounded-2xl border border-border shadow-xl w-full max-w-2xl max-h-[calc(100vh-6rem)] lg:max-h-[90vh] overflow-y-auto text-left">
        <div className="sticky top-0 bg-white px-6 py-4 border-b border-border z-10">
          <h2 className="font-bold text-foreground">Admin access</h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            {user.fullName} · {user.role.replace("_", " ")}. Tick exactly what they may do.
          </p>
        </div>

        <form action={action} className="p-5 space-y-3">
          <input type="hidden" name="userId" value={user.id} />
          {/* The matrix posts one hidden field per ticked permission, so the
              server receives the same shape it stores. */}
          {[...checked].map((k) => (
            <input key={k} type="hidden" name="permissions" value={k} />
          ))}

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => setChecked(allOn ? new Set() : new Set(ALL_ADMIN_PERMISSIONS))}
              className="text-xs font-semibold text-brand hover:underline cursor-pointer"
            >
              {allOn ? "Clear everything" : "Give full access"}
            </button>
            <button
              type="button"
              onClick={() =>
                setChecked(
                  new Set(ADMIN_SECTIONS.map((s) => permissionKey(s.key, "view")))
                )
              }
              className="text-xs font-semibold text-brand hover:underline cursor-pointer"
            >
              Read-only everywhere
            </button>
          </div>

          <div className="border border-border rounded-xl overflow-hidden">
            {/* Column headings */}
            <div className="hidden sm:grid grid-cols-[1fr_repeat(5,5.5rem)] gap-1 bg-muted px-3 py-2 text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
              <span>Section</span>
              {ADMIN_ACTIONS.map((a) => (
                <span key={a} className="text-center">
                  {ADMIN_ACTION_LABELS[a]}
                </span>
              ))}
            </div>

            {ADMIN_SECTIONS.map((s) => {
              const keys = rowKeys(s.key, s.actions);
              const rowAllOn = keys.every((k) => checked.has(k));
              return (
                <div
                  key={s.key}
                  className="grid grid-cols-1 sm:grid-cols-[1fr_repeat(5,5.5rem)] gap-1 items-center px-3 py-2 border-t border-border"
                >
                  <button
                    type="button"
                    onClick={() => setMany(keys, !rowAllOn)}
                    title={rowAllOn ? "Clear this row" : "Tick everything in this row"}
                    className="text-left text-xs font-medium text-foreground hover:text-brand cursor-pointer"
                  >
                    {s.label}
                  </button>

                  <div className="contents">
                    {ADMIN_ACTIONS.map((a) => {
                      const supported = (s.actions as readonly string[]).includes(a);
                      const key = permissionKey(s.key, a);
                      if (!supported) {
                        return (
                          <span key={a} className="hidden sm:block text-center text-muted-foreground/40 text-xs">
                            —
                          </span>
                        );
                      }
                      return (
                        <label
                          key={a}
                          className={`flex items-center justify-center gap-1.5 rounded-md py-1.5 text-[11px] cursor-pointer transition-colors ${
                            checked.has(key)
                              ? "bg-brand-50 text-brand font-semibold"
                              : "text-muted-foreground hover:bg-muted"
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked.has(key)}
                            onChange={() => toggle(key)}
                            className="accent-brand"
                          />
                          <span className="sm:hidden">{ADMIN_ACTION_LABELS[a]}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          <p className="text-xs text-muted-foreground">
            A section opens if anything in its row is ticked. The dashboard is always visible.
            Changes apply on their next click — no need to log out.
          </p>

          {state?.error && (
            <p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">{state.error}</p>
          )}

          <div className="flex gap-2 pt-1">
            <button
              type="submit"
              disabled={pending}
              className="flex-1 bg-brand text-white rounded-lg py-2 text-sm font-semibold hover:bg-brand-dark transition-colors disabled:opacity-60 cursor-pointer"
            >
              {pending ? "Saving…" : "Save access"}
            </button>
            <button
              type="button"
              onClick={onClose}
              disabled={pending}
              className="px-4 py-2 text-sm font-medium text-muted-foreground border border-border rounded-lg hover:bg-muted cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
