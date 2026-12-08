"use client";

import React, { useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, CheckCircle2, Lock, Plus, Trash2 } from "lucide-react";
import { formatGnotFromUgnot } from "@/lib/network";
import {
  isValidGnoAddress,
  MAX_DEADLINE_DAYS,
  MAX_DESC_LEN,
  MAX_MILESTONES,
  MAX_TITLE_LEN,
  parseGnotToUgnot,
} from "@/lib/validators";
import { shortAddr } from "@/lib/renderParser";

export interface EscrowDraftPayload {
  title: string;
  description: string;
  recipient: string;
  arbiter: string;
  deadlineDays: number;
  milestones: Array<{ label: string; amountUgnot: number }>;
}

export function CreateEscrowWizard({
  walletAddress,
  busy,
  onNotifyErr,
  onSubmitEscrow,
}: {
  walletAddress: string;
  busy: boolean;
  onNotifyErr: (msg: string) => void;
  onSubmitEscrow: (payload: EscrowDraftPayload) => Promise<boolean>;
}) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [recipient, setRecipient] = useState("");
  const [arbiter, setArbiter] = useState("");
  const [deadlineDays, setDeadlineDays] = useState("14");
  const [milestones, setMilestones] = useState([
    { label: "Milestone 1", amountGnot: "0.1" },
    { label: "Milestone 2", amountGnot: "0.1" },
  ]);

  const parsedMilestones = useMemo(
    () =>
      milestones.map((m) => ({
        label: m.label.trim(),
        amountUgnot: parseGnotToUgnot(m.amountGnot),
      })),
    [milestones]
  );
  const totalUgnot = useMemo(
    () => parsedMilestones.reduce((acc, m) => acc + m.amountUgnot, 0),
    [parsedMilestones]
  );

  const validateStep1 = (): boolean => {
    const cleanTitle = title.trim();
    const cleanRecipient = recipient.trim();
    const cleanArbiter = arbiter.trim();
    const days = Number(deadlineDays || "0");

    if (!cleanTitle || cleanTitle.length > MAX_TITLE_LEN) {
      onNotifyErr(`Project title is required (max ${MAX_TITLE_LEN} characters).`);
      return false;
    }
    if (description.trim().length > MAX_DESC_LEN) {
      onNotifyErr(`Project description cannot exceed ${MAX_DESC_LEN} characters.`);
      return false;
    }
    if (!isValidGnoAddress(cleanRecipient)) {
      onNotifyErr("Please enter a valid 40-character g1... freelancer address.");
      return false;
    }
    if (walletAddress && cleanRecipient === walletAddress) {
      onNotifyErr("Freelancer address cannot match your connected client wallet.");
      return false;
    }
    if (cleanArbiter) {
      if (!isValidGnoAddress(cleanArbiter)) {
        onNotifyErr("Arbiter address must be a valid g1... address.");
        return false;
      }
      if (cleanArbiter === cleanRecipient || (walletAddress && cleanArbiter === walletAddress)) {
        onNotifyErr("Arbiter must be an independent third party.");
        return false;
      }
    }
    if (!Number.isInteger(days) || days < 0 || days > MAX_DEADLINE_DAYS) {
      onNotifyErr(`Deadline must be an integer between 0 and ${MAX_DEADLINE_DAYS} days.`);
      return false;
    }
    return true;
  };

  const validateStep2 = (): boolean => {
    if (milestones.length === 0 || milestones.length > MAX_MILESTONES) {
      onNotifyErr(`Provide between 1 and ${MAX_MILESTONES} milestones.`);
      return false;
    }
    if (parsedMilestones.some((m) => !m.label || m.amountUgnot <= 0)) {
      onNotifyErr("Every milestone requires a label and a positive GNOT amount (up to 6 decimals).");
      return false;
    }
    return true;
  };

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateStep1()) {
      setStep(1);
      return;
    }
    if (!validateStep2()) {
      setStep(2);
      return;
    }
    const ok = await onSubmitEscrow({
      title: title.trim(),
      description: description.trim(),
      recipient: recipient.trim(),
      arbiter: arbiter.trim(),
      deadlineDays: Number(deadlineDays || "0"),
      milestones: parsedMilestones,
    });
    if (ok) {
      setTitle("");
      setDescription("");
      setStep(1);
    }
  };

  const steps = [
    { num: 1 as const, label: "Project Details" },
    { num: 2 as const, label: "Milestone Setup" },
    { num: 3 as const, label: "Review & Lock Funds" },
  ];

  return (
    <div className="grid lg:grid-cols-[1fr_340px] gap-6 items-start">
      <form onSubmit={handleConfirm} noValidate className="rounded-2xl bg-[#0b1022] border border-slate-800 p-6 space-y-6">
        <div className="space-y-3">
          <div>
            <h2 className="text-xl font-bold text-white">Create Real GNOT Milestone Escrow</h2>
            <p className="text-xs text-slate-400 mt-1">
              Only native GNOT (<code className="font-mono text-indigo-300">ugnot</code>) is locked on-chain. Requires Adena Wallet approval.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2">
            {steps.map((s) => {
              const active = step === s.num;
              const completed = step > s.num;
              return (
                <button
                  key={s.num}
                  type="button"
                  onClick={() => {
                    if (s.num === 1 || (s.num === 2 && validateStep1()) || (s.num === 3 && validateStep1() && validateStep2())) {
                      setStep(s.num);
                    }
                  }}
                  className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-left text-xs font-semibold transition ${
                    active
                      ? "bg-indigo-600/20 border-indigo-500/50 text-white"
                      : completed
                        ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
                        : "bg-slate-900/60 border-slate-800 text-slate-400"
                  }`}
                >
                  <span className="w-5 h-5 rounded-full bg-slate-950/70 flex items-center justify-center text-[11px] shrink-0">
                    {completed ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" /> : s.num}
                  </span>
                  <span className="truncate">{s.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {step === 1 && (
          <div className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs text-slate-400">Project Title *</label>
                <input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Gno Smart Contract Audit"
                  maxLength={MAX_TITLE_LEN}
                  className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3.5 py-2.5 text-sm text-white"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs text-slate-400">Deadline (Days, 0 = none)</label>
                <input
                  type="number"
                  min="0"
                  max={MAX_DEADLINE_DAYS}
                  step="1"
                  value={deadlineDays}
                  onChange={(e) => setDeadlineDays(e.target.value)}
                  className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3.5 py-2.5 text-sm text-white"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs text-slate-400">Project Description</label>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                maxLength={MAX_DESC_LEN}
                placeholder="Scope, deliverables, acceptance criteria"
                className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3.5 py-2.5 text-sm text-white"
              />
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs text-slate-400">Freelancer Address (g1...) *</label>
                <input
                  value={recipient}
                  onChange={(e) => setRecipient(e.target.value)}
                  placeholder="g1..."
                  className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3.5 py-2.5 text-sm font-mono text-white"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs text-slate-400">Optional Arbiter Address (g1...)</label>
                <input
                  value={arbiter}
                  onChange={(e) => setArbiter(e.target.value)}
                  placeholder="g1... (independent 3rd party)"
                  className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3.5 py-2.5 text-sm font-mono text-white"
                />
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => {
                  if (validateStep1()) setStep(2);
                }}
                className="btn-primary inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white"
              >
                Next: Milestones <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                Milestones (GNOT — commas allowed in labels)
              </span>
              {milestones.length < MAX_MILESTONES && (
                <button
                  type="button"
                  onClick={() =>
                    setMilestones((m) => [...m, { label: `Milestone ${m.length + 1}`, amountGnot: "0.1" }])
                  }
                  className="inline-flex items-center gap-1 text-xs text-indigo-400 hover:text-indigo-300"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Milestone
                </button>
              )}
            </div>

            <div className="space-y-2.5">
              {milestones.map((m, idx) => (
                <div key={idx} className="flex gap-3 items-center">
                  <span className="text-xs font-mono text-slate-500 w-6">#{idx + 1}</span>
                  <input
                    value={m.label}
                    onChange={(e) =>
                      setMilestones((prev) => prev.map((x, i) => (i === idx ? { ...x, label: e.target.value } : x)))
                    }
                    placeholder={`Milestone ${idx + 1}`}
                    className="flex-1 rounded-xl bg-slate-950 border border-slate-800 px-3.5 py-2 text-sm text-white"
                  />
                  <input
                    type="number"
                    step="any"
                    min="0.000001"
                    value={m.amountGnot}
                    onChange={(e) =>
                      setMilestones((prev) =>
                        prev.map((x, i) => (i === idx ? { ...x, amountGnot: e.target.value } : x))
                      )
                    }
                    className="w-28 rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-sm text-white font-mono"
                  />
                  {milestones.length > 1 && (
                    <button
                      type="button"
                      aria-label={`Remove milestone ${idx + 1}`}
                      onClick={() => setMilestones((prev) => prev.filter((_, i) => i !== idx))}
                      className="p-2 text-slate-500 hover:text-rose-400"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> Back
              </button>
              <button
                type="button"
                onClick={() => {
                  if (validateStep2()) setStep(3);
                }}
                className="btn-primary inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white"
              >
                Review & Lock <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <div className="rounded-xl bg-slate-950 border border-slate-800 p-4 space-y-2.5 text-xs">
              <div className="text-slate-400 font-semibold uppercase tracking-wider text-[11px]">
                Final On-Chain Parameters
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-400">Title</span>
                <span className="text-white font-semibold">{title}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-400">Freelancer</span>
                <span className="font-mono text-slate-200">{recipient}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-400">Arbiter</span>
                <span className="font-mono text-slate-200">{arbiter.trim() || "None"}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-400">Deadline</span>
                <span className="text-slate-200">{Number(deadlineDays) > 0 ? `${deadlineDays} days` : "No deadline"}</span>
              </div>
              <div className="flex justify-between gap-2 pt-2 border-t border-slate-800">
                <span className="text-slate-400">Total Escrow Lockup</span>
                <span className="font-mono font-bold text-indigo-300">{formatGnotFromUgnot(totalUgnot)} GNOT</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> Edit Milestones
              </button>
              <button
                type="submit"
                disabled={busy}
                className="btn-primary inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white disabled:opacity-50"
              >
                <Lock className="w-4 h-4" />
                {busy ? "Signing in Adena..." : "Lock GNOT & Create Escrow"}
              </button>
            </div>
          </div>
        )}
      </form>

      <aside className="rounded-2xl bg-[#0b1022] border border-slate-800 p-5 space-y-4 lg:sticky lg:top-24">
        <div className="text-xs font-semibold uppercase tracking-wider text-indigo-300">Live Payment Summary</div>
        <div className="rounded-xl bg-slate-950 border border-slate-800/80 p-4 space-y-1">
          <div className="text-xs text-slate-400">Total Lockup</div>
          <div className="text-2xl font-bold font-mono text-white">{formatGnotFromUgnot(totalUgnot)} GNOT</div>
          <div className="text-[11px] font-mono text-slate-500">{totalUgnot.toLocaleString()} ugnot</div>
        </div>

        <div className="space-y-2 text-xs">
          <div className="flex justify-between gap-2">
            <span className="text-slate-400">Freelancer</span>
            <span className="font-mono text-slate-200">{recipient.trim() ? shortAddr(recipient.trim()) : "Not set"}</span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-slate-400">Arbiter</span>
            <span className="font-mono text-slate-200">{arbiter.trim() ? shortAddr(arbiter.trim()) : "Optional"}</span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-slate-400">Deadline</span>
            <span className="text-slate-200">{Number(deadlineDays) > 0 ? `${deadlineDays} days` : "None"}</span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-slate-400">Network Fee</span>
            <span className="font-mono text-slate-300">1 GNOT (max gas)</span>
          </div>
        </div>

        <div className="pt-2 border-t border-slate-800 space-y-2">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Milestone Breakdown ({parsedMilestones.length})
          </div>
          {parsedMilestones.map((m, idx) => (
            <div key={idx} className="flex items-center justify-between gap-2 text-xs">
              <span className="text-slate-300 truncate">{m.label || `Milestone ${idx + 1}`}</span>
              <span className="font-mono text-indigo-300 shrink-0">{formatGnotFromUgnot(m.amountUgnot)} GNOT</span>
            </div>
          ))}
        </div>
      </aside>
    </div>
  );
}
