"use client";

import { useMemo, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { History as HistoryIcon, Loader2, RotateCcw } from "lucide-react";
import { formatBDT } from "@/lib/chart-colors";
import { instrumentLabel } from "@/lib/finance-calc";
import { investedClean } from "@/lib/finance-analytics";
import InstitutionLogo from "../ui/InstitutionLogo";
import type { FinancialInstrument } from "@/lib/types";

const num = (v: unknown) => Number(v) || 0;

/** What an encashed holding returned compared with what went in. */
function realized(i: FinancialInstrument, today: string) {
  const received = num(i.encashed_amount);
  const invested = investedClean(i, today);
  return { received, invested, gain: received - invested };
}

const signed = (v: number) => `${v >= 0 ? "+" : "−"}${formatBDT(Math.abs(v))}`;

export default function HistoryPanel({
  active,
  history,
  today,
  supabase,
  onPatch,
}: {
  active: FinancialInstrument[];
  history: FinancialInstrument[];
  today: string;
  supabase: SupabaseClient;
  onPatch: (id: string, patch: Partial<FinancialInstrument>) => void;
}) {
  const [pickId, setPickId] = useState("");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(today);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const list = useMemo(
    () =>
      [...history].sort((a, b) =>
        String(b.encashed_at ?? "").localeCompare(String(a.encashed_at ?? ""))
      ),
    [history]
  );
  const totals = useMemo(() => {
    let received = 0;
    let gain = 0;
    for (const i of list) {
      const r = realized(i, today);
      received += r.received;
      gain += r.gain;
    }
    return { received, gain };
  }, [list, today]);

  const picked = active.find((i) => i.id === pickId) ?? null;

  function pick(id: string) {
    setPickId(id);
    const i = active.find((x) => x.id === id);
    setAmount(i ? String(num(i.current_value) || num(i.principal_amount) || "") : "");
  }

  async function encash() {
    if (!picked) return;
    const received = Number(amount);
    if (!Number.isFinite(received) || received <= 0) {
      setError("Enter the amount you received.");
      return;
    }
    setBusy("encash");
    setError(null);
    const patch: Partial<FinancialInstrument> = {
      status: "encashed",
      encashed_at: date,
      encashed_amount: received,
      encash_note: note.trim(),
    };
    const { error: err } = await supabase
      .from("financial_instruments")
      .update(patch)
      .eq("id", picked.id);
    setBusy(null);
    if (err) {
      setError(err.message);
      return;
    }
    onPatch(picked.id, patch);
    setPickId("");
    setAmount("");
    setNote("");
    setDate(today);
  }

  async function reopen(i: FinancialInstrument) {
    setBusy(i.id);
    setError(null);
    const patch: Partial<FinancialInstrument> = {
      status: "active",
      encashed_at: null,
      encashed_amount: null,
      encash_note: "",
    };
    const { error: err } = await supabase
      .from("financial_instruments")
      .update(patch)
      .eq("id", i.id);
    setBusy(null);
    if (err) {
      setError(err.message);
      return;
    }
    onPatch(i.id, patch);
  }

  const inputCls =
    "w-full rounded-lg border border-border bg-surface-2 px-3 py-2 text-sm outline-none focus:border-accent";

  return (
    <div className="space-y-5">
      {error && <p className="text-xs text-red-500">{error}</p>}

      <div className="card reveal p-5">
        <div className="mb-1 text-sm font-medium">Encash a holding</div>
        <p className="mb-3 text-xs text-muted">
          Record the money you received. The holding leaves your totals, interest
          projections and reminders, and is kept below with the result.
        </p>
        <div className="grid gap-3 md:grid-cols-[1.5fr_1fr_1fr]">
          <label className="text-xs text-muted">
            Holding
            <select
              value={pickId}
              onChange={(e) => pick(e.target.value)}
              className={`${inputCls} mt-1`}
            >
              <option value="">Choose a holding…</option>
              {active.map((i) => (
                <option key={i.id} value={i.id}>
                  {instrumentLabel(i)} — {i.type} · {formatBDT(num(i.current_value))}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs text-muted">
            Amount received (BDT)
            <input
              type="number"
              inputMode="decimal"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className={`${inputCls} mt-1`}
            />
          </label>
          <label className="text-xs text-muted">
            Date encashed
            <input
              type="date"
              value={date}
              max={today}
              onChange={(e) => e.target.value && setDate(e.target.value)}
              className={`${inputCls} mt-1`}
            />
          </label>
        </div>
        <label className="mt-3 block text-xs text-muted">
          Note (optional)
          <input
            value={note}
            maxLength={140}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Early-break penalty, where the money went…"
            className={`${inputCls} mt-1`}
          />
        </label>
        {picked && Number(amount) > 0 && (
          <p className="mt-3 text-xs text-muted">
            Compared with what you put in ({formatBDT(investedClean(picked, today))}):{" "}
            <span className="font-semibold">
              {signed(Number(amount) - investedClean(picked, today))}
            </span>
          </p>
        )}
        <button
          type="button"
          onClick={encash}
          disabled={!picked || busy === "encash"}
          className="mt-4 flex items-center gap-1.5 rounded-full bg-accent px-4 py-2 text-xs font-medium text-white disabled:opacity-50"
        >
          {busy === "encash" ? <Loader2 size={12} className="animate-spin" /> : null}
          Mark as encashed
        </button>
      </div>

      {list.length === 0 ? (
        <div className="card flex flex-col items-center gap-2 p-8 text-center text-sm text-muted">
          <HistoryIcon size={22} />
          Nothing encashed yet.
        </div>
      ) : (
        <div className="card reveal p-5">
          <div className="mb-1 text-sm font-medium">
            Encashed · {list.length}
          </div>
          <p className="mb-3 text-xs text-muted">
            Received {formatBDT(totals.received)} in total,{" "}
            <span className="font-semibold">{signed(totals.gain)}</span> against what you
            put in.
          </p>
          <div className="divide-y divide-border">
            {list.map((i) => {
              const r = realized(i, today);
              return (
                <div
                  key={i.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <InstitutionLogo name={i.institution} size={32} />
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium">
                        {instrumentLabel(i)}
                      </div>
                      <div className="text-xs text-muted">
                        {i.type} · encashed {i.encashed_at ?? "—"}
                        {i.encash_note ? ` · ${i.encash_note}` : ""}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-4">
                    <div className="text-right">
                      <div className="text-sm font-semibold">{formatBDT(r.received)}</div>
                      <div
                        className="text-xs font-medium"
                        style={{ color: r.gain >= 0 ? "var(--good)" : "var(--bad)" }}
                      >
                        {signed(r.gain)}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => reopen(i)}
                      disabled={busy === i.id}
                      className="chip flex items-center gap-1"
                      title="Move back to your holdings"
                    >
                      {busy === i.id ? (
                        <Loader2 size={12} className="animate-spin" />
                      ) : (
                        <RotateCcw size={12} />
                      )}
                      Reopen
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
