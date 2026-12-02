/**
 * Σ KAI SHIELD — re-export only.
 * The checksum law lives in ONE_FILE_OS.js. This module does not recompute it.
 * Law: checksum = 2·N⁴·(N-1). T[0,0,0,0] = 0, not 1.
 */
export {
  DAV_SIZES,
  buildTensor,
  expectedChecksum,
  projectTensor,
  verifyTensor,
} from "../../ONE_FILE_OS.js";

export const LAW = "checksum = 2·N⁴·(N-1)";
export const CELL_ORIGIN = 0;
