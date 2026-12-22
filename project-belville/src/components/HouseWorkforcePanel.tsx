const workers = [
  { id: 'observer', role: 'Observe supplied state', risk: 'READ-ONLY' },
  { id: 'researcher', role: 'Collect cited repository and document evidence', risk: 'READ-ONLY' },
  { id: 'planner', role: 'Produce bounded declarative plans', risk: 'READ-ONLY' },
  { id: 'tester', role: 'Run allowlisted repository tests', risk: 'HUMAN APPROVAL' },
  { id: 'security-reviewer', role: 'Review proposed commands and diffs', risk: 'READ-ONLY' },
  { id: 'governance-reviewer', role: 'Preserve dissent and policy concerns', risk: 'READ-ONLY' },
  { id: 'mirror', role: 'Reflect repository state into evidence', risk: 'READ-ONLY' },
  { id: 'repo-verified', role: 'Verify repository evidence and reconcile changes', risk: 'READ-ONLY' },
] as const;

export function HouseWorkforcePanel() {
  return (
    <section aria-labelledby="house-workforce-title" className="rounded-lg border border-[#C4A259]/40 bg-[#0b0e11] p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[10px] tracking-[0.22em] text-[#C4A259]">ÃVRØ HOUSE · WORKFORCE MIRROR</p>
          <h2 id="house-workforce-title" className="mt-1 text-sm font-bold tracking-wide text-[#C9CFD6]">BUILDER / OPERATOR / WORKERS</h2>
        </div>
        <span className="rounded border border-amber-500/40 bg-amber-950/30 px-2 py-1 text-[9px] tracking-wider text-amber-200">REGISTRY VIEW · LIVE LEASES UNKNOWN</span>
      </div>

      <div className="mt-3 grid gap-2">
        <article className="rounded border border-[#C4A259]/30 bg-[#111315] p-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-bold text-[#C4A259]">BUILDER · repo-builder</h3>
            <span className="text-[9px] text-amber-200">DEFINED</span>
          </div>
          <p className="mt-1 text-[11px] leading-relaxed text-slate-300">Prepares allowlisted repository changes for human-authorized execution.</p>
          <p className="mt-1 text-[10px] text-slate-500">Human approval required · no arbitrary shell, credentials, deployment or self-authorization.</p>
        </article>

        <article className="rounded border border-slate-700 bg-[#111315] p-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-bold text-[#38BDF8]">OPERATOR · orchestration</h3>
            <span className="text-[9px] text-amber-200">NOT REGISTERED</span>
          </div>
          <p className="mt-1 text-[11px] leading-relaxed text-slate-300">Coordinates task order, permissions, worker handoffs and evidence reconciliation.</p>
          <p className="mt-1 text-[10px] text-slate-500">No Operator worker identity or live execution lease is exposed by this app yet.</p>
        </article>

        <article className="rounded border border-[#38BDF8]/25 bg-[#111315] p-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-bold text-[#38BDF8]">WORKERS · registered definitions</h3>
            <span className="text-[9px] text-slate-400">{workers.length} DEFINED</span>
          </div>
          <div className="mt-2 grid gap-2">
            {workers.map((worker) => (
              <div key={worker.id} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-slate-800 pt-2">
                <div>
                  <p className="font-mono text-[10px] text-slate-200">{worker.id}</p>
                  <p className="text-[10px] text-slate-500">{worker.role}</p>
                </div>
                <span className="text-[9px] tracking-wide text-slate-400">{worker.risk}</span>
              </div>
            ))}
          </div>
        </article>
      </div>

      <p className="mt-3 border-t border-slate-800 pt-2 text-[10px] leading-relaxed text-slate-500">Registry definitions are not proof of active workers, leases, completed tasks or healthy runtime. Those states remain UNKNOWN until a validated observation is connected.</p>
    </section>
  );
}
