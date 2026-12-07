"use client";
import { useActionState } from "react";
import { sendTestEmailAction, type ActionResult } from "@/app/admin/actions";

export function TestEmailButton() {
  const [state, action, pending] = useActionState(async (_: ActionResult) => sendTestEmailAction(), null);
  return (
    <form action={action} className="mt-4 flex flex-wrap items-center gap-3">
      <button className="btn-outline !py-2.5" disabled={pending}>{pending ? "Sending…" : "Send test email"}</button>
      {state && <span className={`text-sm ${state.ok ? "text-[#1d5a2b]" : "text-burgundy"}`}>{state.message}</span>}
    </form>
  );
}
