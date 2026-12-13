"use client";

import Link from "next/link";
import { Search } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { api, errorMessage } from "@/lib/api";
import { useApp } from "@/context/AppContext";
import type { AdminUser } from "@/lib/types";
import { dateOnly } from "@/components/messages/time";
import { ConfirmButton, Empty, ErrorBox, Pill, RowSkeleton, useDebounced } from "./ui";

export default function UsersTab() {
  const { toast } = useApp();
  const [q, setQ] = useState("");
  const dq = useDebounced(q.trim());
  const [rows, setRows] = useState<AdminUser[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const seq = useRef(0);

  const load = useCallback(() => {
    const my = ++seq.current;
    setError(null);
    api.adminUsers(dq || undefined)
      .then((r) => { if (my === seq.current) setRows(r); })
      .catch((e) => { if (my === seq.current) setError(errorMessage(e)); });
  }, [dq]);
  useEffect(load, [load]);

  const toggle = async (u: AdminUser) => {
    try {
      const updated = await api.adminSuspendUser(u.id, !u.is_suspended);
      setRows((prev) => prev && prev.map((x) => (x.id === u.id ? updated : x)));
      toast(updated.is_suspended ? `${u.name} suspended` : `${u.name} reinstated`);
    } catch (e) {
      toast(errorMessage(e), "error");
    }
  };

  return (
    <div>
      <div className="relative max-w-md">
        <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-soft" />
        <input
          value={q} onChange={(e) => setQ(e.target.value)} type="search" maxLength={100}
          placeholder="Search by name or email" aria-label="Search users" className="input !pl-10"
        />
      </div>

      <div className="mt-5">
        {error ? <ErrorBox message={error} onRetry={load} />
          : !rows ? <RowSkeleton rows={5} className="h-14" />
          : rows.length === 0 ? <Empty>No users found.</Empty>
          : (
            <div className="overflow-x-auto rounded-2xl border border-line">
              <table className="w-full min-w-[720px] text-left text-sm">
                <thead className="border-b border-line bg-wash text-xs uppercase tracking-wide text-ink-soft">
                  <tr>
                    <th scope="col" className="px-4 py-3 font-semibold">Name</th>
                    <th scope="col" className="px-4 py-3 font-semibold">Email</th>
                    <th scope="col" className="px-4 py-3 font-semibold">Roles</th>
                    <th scope="col" className="px-4 py-3 font-semibold">Joined</th>
                    <th scope="col" className="px-4 py-3 text-right font-semibold">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((u) => (
                    <tr key={u.id} className="border-b border-line last:border-b-0">
                      <td className="px-4 py-3 font-semibold">
                        <Link href={`/users/${u.id}`} className="hover:underline">{u.name}</Link>
                      </td>
                      <td className="px-4 py-3 text-ink-soft">{u.email}</td>
                      <td className="px-4 py-3">
                        <span className="flex flex-wrap gap-1.5">
                          {u.is_admin && <Pill tone="strong">Admin</Pill>}
                          {u.is_host ? <Pill>Host</Pill> : <Pill tone="soft">Guest</Pill>}
                          {u.is_suspended && <Pill tone="strong">Suspended</Pill>}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-ink-soft">{dateOnly(u.joined_at)}</td>
                      <td className="px-4 py-3 text-right">
                        {u.is_admin ? (
                          <span className="text-xs text-ink-soft">Admin accounts can&apos;t be suspended</span>
                        ) : (
                          <ConfirmButton
                            key={String(u.is_suspended)}
                            label={u.is_suspended ? "Reinstate" : "Suspend"}
                            confirmLabel={u.is_suspended ? "Reinstate user" : "Suspend user"}
                            danger={!u.is_suspended}
                            onConfirm={() => toggle(u)}
                          />
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
      </div>
    </div>
  );
}
