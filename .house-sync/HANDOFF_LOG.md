# HANDOFF LOG

Append only. A row is evidence of what this checkout observed, not a claim about production.

| at | agent | status | observed | next |
| --- | --- | --- | --- | --- |
| 2026-12-09T08:46:00Z | grok | UNKNOWN | Lock claimed. Boot not started. | Run `pnpm dev:house` and probe `:5000`, `:3000`, `:8088`. |
| 2026-12-09T08:52:00Z | grok | OBSERVED | `pnpm dev:house` on `0b0e47d`. `:5000/health` 200 ready. `:3000/` 200 Vite. `:8088/health` 200 and `/tensor/8` checksum 57344 VERIFIED. `POST /api/execute` status UNKNOWN, memory null, engine local-deterministic. `GET /v1/house/body` entityCount 1, ledgerMutation false. Unknown limbs: belville, ollama. `:3001` and `:11434` did not answer. Lock released. | Build Project Belville only if `:3001` is required. Do not mark a limb online that was not probed. |
| 2026-12-23T02:40:00Z | grok | OBSERVED | `pnpm build:belville` produced `BUILD_ID`. `pnpm dev:house` then answered `:3001/` 200 and `/api/board` `simulated: true`, 6 clues. House body limb `belville` is VERIFIED because the port answered. `:11434` still UNKNOWN. DAV N=8 checksum 57344. Lock released. | Leave Ollama UNKNOWN until `:11434` answers. Do not install a model in this slice. |
