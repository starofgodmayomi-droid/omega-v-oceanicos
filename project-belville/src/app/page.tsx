"use client";

import { useEffect, useState } from "react";

type ClueSummary = {
  id: string;
  slug: string;
  quote: string;
  decrypted: boolean;
  decryptedNote: string;
  cipherText: string;
};

type BelvilleLiveState = {
  station: string;
  location: string;
  session: {
    stabilityScore: number;
    awakeningPct: number;
    frequency6Decoded: boolean;
    cloneCount: number;
  };
  clues: ClueSummary[];
  frequency6Transmission: {
    locked: boolean;
    decodedText: string | null;
  };
};

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:5000";
const WEB_URL = process.env.NEXT_PUBLIC_WEB_URL || "http://127.0.0.1:3000";

export default function Home() {
  const [state, setState] = useState<BelvilleLiveState | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch(`${API_URL}/v1/belville/state`)
      .then((res) => res.json())
      .then((data) => {
        if (active && data?.clues) setState(data);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : "Offline");
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="min-h-screen bg-[#040911] px-6 py-10 font-mono text-[#d7f5e8]">
      <main className="mx-auto flex max-w-5xl flex-col gap-6">
        <header className="rounded-lg border border-teal-500/40 bg-[#081116] p-6">
          <div className="text-xs tracking-widest text-rose-400">
            AVRO HOUSE × OCEANICOS × Ω∞v // BELVILLE GARAGE SIMULATION ROOM
          </div>
          <h1 className="mt-2 text-2xl font-bold text-teal-300">
            PROJECT BELVILLE: SIMULANT TERMINAL (NEXT.JS GATEWAY)
          </h1>
          <p className="mt-2 text-xs text-slate-400">
            South Leonard County, Leonida · Seed 6 · 2·N^4·(N−1) = 1536 VERIFIED · T[0,0,0,0] = 0
          </p>
          <div className="mt-4 flex flex-wrap gap-3 text-xs">
            <a
              href={`${WEB_URL}/?terminal=belville`}
              className="rounded border border-teal-400/60 bg-teal-950/60 px-3 py-1.5 text-teal-200 hover:bg-teal-900"
            >
              Launch Full Interactive Corkboard (:3000/?terminal=belville)
            </a>
            <a
              href={`${WEB_URL}/`}
              className="rounded border border-slate-600 bg-slate-900 px-3 py-1.5 text-slate-200 hover:bg-slate-800"
            >
              Open Vibe OS (:3000)
            </a>
            <a
              href={`${API_URL}/v1/continuum/audit`}
              className="rounded border border-slate-600 bg-slate-900 px-3 py-1.5 text-slate-200 hover:bg-slate-800"
            >
              Live Continuum Audit (:5000)
            </a>
          </div>
        </header>

        {error && (
          <div className="rounded border border-rose-500/50 bg-rose-950/40 p-4 text-xs text-rose-200">
            Fastify Spine unreachable at {API_URL}: {error}
          </div>
        )}

        {state && (
          <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {state.clues.map((clue) => (
              <article
                key={clue.id}
                className="rounded-lg border border-amber-500/40 bg-[#121920] p-4"
              >
                <div className="text-xs font-bold text-amber-200">&quot;{clue.quote}&quot;</div>
                <div className="mt-2 text-[11px] text-slate-300">
                  {clue.decrypted ? clue.decryptedNote : clue.cipherText}
                </div>
              </article>
            ))}
          </section>
        )}
      </main>
    </div>
  );
}
