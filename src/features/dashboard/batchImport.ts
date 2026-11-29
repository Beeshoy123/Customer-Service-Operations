// batchImport.ts — S1(d) of the `useDashboardData` split (old recommendations.md at commit d34eb57).
// Move-only extraction from hooks.ts: the batch row applier (applyBatchImport).
// The import-preview confirmer (confirmImportPreview) and the single-file
// preview router (processFile) were deleted 2026-11-15 with the old import
// wizard (code at commit bc9542e). Type-only `any` annotations match the
// S1(a)/S1(b)/S1(e)/S1(c) precedent (see ./state.ts).
// ⚠️ STANDING RULE — DO NOT FIX MAPPING BUGS IN THIS FILE. Row storage in
// applyBatchImport (below) is correct and generic; mapping/alias fixes belong
// in importPolicy.ts (FIELD_ALIASES), nowhere else.
//
// Placement note: the original plan said `import/batchImport.ts`, but a
// stateful React hook is not one of the pure layered functions trap 5 reserves
// that folder for, and sitting beside uploadFlow.ts keeps both halves of the
// split symmetric. It imports `./import/*` like hooks.ts did — never
// `./uploadFlow` and never `../hooks` (the (c) cycle break makes that
// unnecessary: uploadFlow receives these callbacks as injected parameters).

import { useCallback } from 'react';
import { DEFAULT_DATE } from './config';
import { normalizeDate } from './helpers';
import { collectFieldsWithData } from './emptyColumns';
import { mergeDayRecord, keepKnown } from './dayRecord';
import { createAgentIndex, findAgent, registerAgent } from './agentIndex';

// ─── Batch Import Hook ─────────────────────────────────────────────────────
// Everything applyBatchImport needs arrives as one object passed by
// useDashboardData (state from ./state).
// `any` on the values is deliberate and matches the S1(a) precedent: they
// originate in `@ts-nocheck` land. Give them real types as a follow-up, not as
// part of a move-only step.
export interface BatchImportDeps {
  agents: any;
  supervisors: any;
  historicalData: any;
  batchImportSummary: any;
  onImportColumnsScanRef: any;
  setAgents: (value: any) => void;
  setSupervisors: (value: any) => void;
  setHistoricalData: (value: any) => void;
  setHasUploadedData: (value: any) => void;
  setSelectedDate: (value: any) => void;
  setActiveTimeframe: (value: any) => void;
  setUploadStatus: (value: any) => void;
  scheduleStatusClear: (ms?: number) => void;
}

export const useBatchImport = (deps: BatchImportDeps) => {
  const {
    agents, supervisors, historicalData, batchImportSummary,
    onImportColumnsScanRef,
    setAgents, setSupervisors, setHistoricalData, setHasUploadedData,
    setSelectedDate, setActiveTimeframe, setUploadStatus, scheduleStatusClear,
  } = deps;

  const applyBatchImport = useCallback(async (sourceSelection: any = null, explicitSummary: any = null) => {
    const summary = explicitSummary || batchImportSummary;
    if (!summary || !summary.rows?.length) {
      setUploadStatus({ type: 'error', message: 'There is no valid batch import ready to apply.' });
      scheduleStatusClear(4000);
      return;
    }

    const selectedKeys = sourceSelection && typeof sourceSelection === 'object'
      ? Object.keys(sourceSelection).filter((key) => sourceSelection[key])
      : null;

    const rowsToApply = selectedKeys && selectedKeys.length
      ? summary.rows.filter((row: any) => {
          const sourceKey = `${row.sourceFile || 'unknown'}|${row.sourceSheet || 'CSV'}`;
          return selectedKeys.includes(sourceKey);
        })
      : summary.rows;

    if (!rowsToApply.length) {
      setUploadStatus({ type: 'error', message: 'No selected sheets have usable rows to apply.' });
      scheduleStatusClear(4000);
      return;
    }

    const newHistory = { ...historicalData };
    const updatedAgents = [...agents];
    const nextSupervisors = new Set(supervisors);

    const agentIndex = createAgentIndex(updatedAgents);
    // Agents whose day records were already copied in this import (copy once, not per row).
    const copiedHistory = new Set<string>();

    const chunkSize = 2500;
    console.log('[DEBUG 8 - applyBatchImport] Starting to apply rows to state. Total rows:', rowsToApply.length);
    for (let index = 0; index < rowsToApply.length; index += 1) {
      if (index > 0 && index % chunkSize === 0) {
        const applyPercent = Math.round((index / rowsToApply.length) * 100);
        setUploadStatus({
          type: 'info',
          message: `Applying rows… ${index.toLocaleString()} / ${rowsToApply.length.toLocaleString()}`,
          progress: applyPercent,
        });
        await new Promise((resolve) => setTimeout(resolve, 0));
      }

      const row = rowsToApply[index];
      const rawName = String(row.agentName ?? row.name ?? '').trim();
      const rawDate = normalizeDate(String(row.date ?? ''));
      if (!rawName || !rawDate) continue;

      const rawSupervisor = String(row.supervisor ?? '').trim() || 'Unknown';
      const rawOam = String(row.oam ?? '').trim() || 'Unknown';
      const rawId = String(row.employeeId ?? '').trim();
      const agentKey = rawId ? `ID_${rawId}` : `AUTO_${rawName.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`;

      let targetAgent = findAgent(agentIndex, { agentKey, rawName, rawId });
      if (!targetAgent) {
        targetAgent = {
          ccms: agentKey,
          sourceId: rawId || null,
          name: rawName,
          supervisor: rawSupervisor,
          oam: rawOam,
          coding: 'Unknown',
          phase: 'Unknown',
        };
        updatedAgents.push(targetAgent);
        registerAgent(agentIndex, targetAgent);
      } else {
        targetAgent.name = rawName;
        // A file without a Supervisor/OAM column must not wipe the stored one (Step 2).
        targetAgent.supervisor = keepKnown(targetAgent.supervisor, rawSupervisor);
        targetAgent.oam = keepKnown(targetAgent.oam, rawOam);
        if (!targetAgent.sourceId && rawId) targetAgent.sourceId = rawId;
        registerAgent(agentIndex, targetAgent);
      }

      if (rawSupervisor && rawSupervisor !== 'Unknown') nextSupervisors.add(rawSupervisor);
      // Copy this agent's stored days once (never edit state in place), then merge the row
      // into the day that is already there instead of replacing it (Step 2).
      if (!copiedHistory.has(targetAgent.ccms)) {
        newHistory[targetAgent.ccms] = { ...(newHistory[targetAgent.ccms] || {}) };
        copiedHistory.add(targetAgent.ccms);
      }
      newHistory[targetAgent.ccms][rawDate] = mergeDayRecord(newHistory[targetAgent.ccms][rawDate], row);
    }

    // Recommendation 3 — auto-hide empty metric columns: scan the applied rows
    // once and let the visible-columns owner (App.tsx) hide any metric column
    // that received zero real values. See docs/suggestions.md §"STANDING RULE".
    const fieldsWithData = collectFieldsWithData(rowsToApply);
    onImportColumnsScanRef.current?.(fieldsWithData);

    setUploadStatus({ type: 'info', message: 'Finalizing dashboard…', progress: 100 });
    await new Promise((resolve) => setTimeout(resolve, 0)); // let UI paint

    setHistoricalData(newHistory);
    setAgents(updatedAgents);
    setSupervisors(Array.from(nextSupervisors).sort());
    setHasUploadedData(true);
    const firstDate = rowsToApply.find((row: any) => row.date)?.date ? normalizeDate(String(rowsToApply.find((row: any) => row.date)?.date ?? '')) : DEFAULT_DATE;
    setSelectedDate(firstDate || DEFAULT_DATE);
    setActiveTimeframe('monthly');
    setUploadStatus({ type: 'success', message: `Applied ${rowsToApply.length} imported rows from the selected sheets.` });
    scheduleStatusClear(5000);
  }, [agents, batchImportSummary, historicalData, onImportColumnsScanRef, setActiveTimeframe, setAgents, setHasUploadedData, setHistoricalData, setSelectedDate, setSupervisors, setUploadStatus, scheduleStatusClear, supervisors]);

  return {
    applyBatchImport,
  };
};
