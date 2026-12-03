"use client";

import { useActionState } from "react";
import { saveCvFeeAction } from "@/app/actions/cv-builder";

// CV builder: what each download / print costs. Saving a CV is always free.
export function CvFeeForm({ fee }: { fee: number }) {
  const [state, action, pending] = useActionState(saveCvFeeAction, null);

  return (
    <form action={action} className="space-y-4">
      <div className="relative max-w-40">
        <input
          name="fee"
          type="number"
          step="0.01"
          min={0}
          required
          defaultValue={fee}
          className="w-full pl-3.5 pr-9 py-2 rounded-lg border border-border focus:outline-none focus:ring-2 focus:ring-brand/30 focus:border-brand text-foreground font-semibold text-sm"
        />
        <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-muted-foreground text-xs font-medium">৳</span>
      </div>
      <p className="text-xs text-muted-foreground">
        Taken from the user&apos;s wallet every time they download or print their CV. Saving and editing the CV are free. Set 0 to make downloads free.
      </p>

      {state?.error && (
        <p className="text-sm text-red-600 bg-red-50 border border-red-200 px-4 py-2.5 rounded-lg">{state.error}</p>
      )}
      {state?.success && (
        <p className="text-sm text-green-700 bg-green-50 border border-green-200 px-4 py-2.5 rounded-lg">CV download fee saved.</p>
      )}

      <button
        type="submit"
        disabled={pending}
        className="bg-brand text-white px-5 py-2.5 rounded-xl text-sm font-semibold hover:bg-brand/90 transition-colors disabled:opacity-60"
      >
        {pending ? "Saving…" : "Save CV Fee"}
      </button>
    </form>
  );
}
