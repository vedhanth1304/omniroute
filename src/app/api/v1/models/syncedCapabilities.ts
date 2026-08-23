/**
 * Synced-model catalog `capabilities` builder (#7694).
 *
 * Extracted from catalog.ts (frozen file-size baseline — `config/quality/file-size-baseline.json`)
 * to keep the vision (#4264) and reasoning-effort-tier (#7694) flags merged into a SINGLE
 * `capabilities` object rather than two separate spreads that would silently overwrite one
 * another via object-spread order. A model can be both vision- and reasoning-capable.
 *
 * effort_tiers loop (2026-08-23): a runtime-learned accepted set (#11232,
 * learnedReasoningEffortCaps) REPLACES the synced `supportedThinkingEfforts`
 * when one exists — the proven contract beats the advertised one. Lookup is
 * model-scoped: executors record under connection ids while this module sees
 * provider ids, so an exact provider:model key would always miss.
 */
// Use the same canonical alias as catalogModelPolicy.ts (l.1) — a relative path from
// src/app/api/v1/models/ to open-sse/ would need 5 `../` and silently breaks under
// refactors. (Confirmed convention: grep "from \"@omniroute/open-sse" src/app/api/v1/models/)
import { getLearnedReasoningEffortForModel } from "@omniroute/open-sse/services/learnedReasoningEffortCaps.ts";

interface SyncedCapabilityFlags {
  id?: string;
  supportsVision?: boolean;
  supportedThinkingEfforts?: string[];
}

function effectiveEffortTiers(sm: SyncedCapabilityFlags): string[] | undefined {
  const learned = sm.id ? getLearnedReasoningEffortForModel(sm.id) : null;
  if (learned) return [...learned];
  return Array.isArray(sm.supportedThinkingEfforts) && sm.supportedThinkingEfforts.length > 0
    ? sm.supportedThinkingEfforts
    : undefined;
}

/** Build the `capabilities` object for a fresh synced-model catalog entry, or `undefined` when neither flag applies. */
export function buildSyncedCapabilities(
  sm: SyncedCapabilityFlags
): Record<string, boolean | string[]> | undefined {
  const tiers = effectiveEffortTiers(sm);
  if (!sm.supportsVision && !tiers) return undefined;
  return {
    ...(sm.supportsVision ? { vision: true } : {}),
    ...(tiers ? { effort_tiers: tiers } : {}),
  };
}

/**
 * Merge (not clobber) capabilities onto an already-catalogued entry so syncing a
 * vision/effort-tier flag onto a registry/combo model that already declares other
 * capabilities keeps both. Returns `undefined` when there is nothing to merge.
 */
export function mergeSyncedCapabilities(
  existing: Record<string, unknown> | undefined,
  sm: SyncedCapabilityFlags
): Record<string, unknown> | undefined {
  const tiers = effectiveEffortTiers(sm);
  if (!sm.supportsVision && !tiers && !existing) return undefined;
  return {
    ...(existing || {}),
    ...(sm.supportsVision ? { vision: true } : {}),
    ...(tiers ? { effort_tiers: tiers } : {}),
  };
}
