// @ts-nocheck
import type { ReactNode } from 'react';
// ============================================================================
// FILE STRUCTURE:
// ├── Loading Spinner Component
// ├── Copy Report Button (S12)
// ├── Formatted Text Renderer
// ├── Sub-Metric Card Component
// ├── Donut Gauge Chart
// ├── Table Metric Cell
// ├── Pareto Ranking Column
// └── Performance Heatmap Grid
// ============================================================================

import { EmptyState, Icon } from '../features/dashboard/views/chrome/TabFrame';
import type { IconName } from '../features/dashboard/views/chrome/TabFrame';
import React, { useState, useEffect, useRef } from 'react';
import { getDynamicTarget, METRIC_CONFIG } from '../features/dashboard/config';

// ─── Copy Report Button (S12) ─────────────────────────────────────
// Replaces the 4 duplicated inline `navigator.clipboard.writeText(...)` copy
// buttons (Analysis / Apprentice / Correlation / DOW tabs) plus the Action
// Plan modal's copy button. None of the originals handled clipboard failure,
// so a denied permission was silent — this version surfaces an error state.
export const CopyReportButton = ({ text, label = 'Copy', className = 'cso-btn cso-btn-line' }: { text: unknown; label?: ReactNode; className?: string }) => {
  // 'idle' | 'copied' | 'error'
  const [copyState, setCopyState] = useState('idle');
  const resetTimerRef = useRef(null);

  useEffect(() => () => {
    if (resetTimerRef.current) clearTimeout(resetTimerRef.current);
  }, []);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(String(text ?? ''));
      setCopyState('copied');
    } catch {
      setCopyState('error');
    }
    if (resetTimerRef.current) clearTimeout(resetTimerRef.current);
    resetTimerRef.current = setTimeout(() => setCopyState('idle'), 1500);
  };

  return (
    <button
      type="button"
      className={className}
      onClick={handleCopy}
      title={copyState === 'error' ? 'Clipboard unavailable — select the text manually' : label}
    >
      {copyState === 'copied' ? <span className="copied-label"><Icon name="check" size={14} /> Copied</span> : copyState === 'error' ? 'Copy failed — select the text manually' : label}
    </button>
  );
};

export const TrendChipText = ({ trend }: { trend: { direction: string; label: string; diffStr: string } }) => (
  <>
    {trend.label !== 'OFF' && <Icon name={trend.direction === 'up' ? 'arrowUp' : trend.direction === 'down' ? 'arrowDown' : 'minus'} size={12} />}
    {trend.label} ({trend.diffStr})
  </>
);

// ─── Loading Spinner Component ──────────────────────────────────────
export const AiLoader = ({ message = 'Cooking it up...', color = '#3b82f6', icon = 'sparkle' }: { message?: string; color?: string; icon?: IconName }) => (
  <div className="flex flex-col items-center justify-center p-8 gap-4">
    <div className="ai-loader-ring">
      <div className="loader-spin ai-loader-spinner" style={{ border: `4px solid ${color}33`, borderTop: `4px solid ${color}` }} />
      <span className="ai-loader-icon" style={{ color }}><Icon name={icon} size={18} /></span>
    </div>
    <span className="font-bold text-lg tracking-wide" style={{ color }}>{message}</span>
  </div>
);

// ─── Formatted Text Renderer ──────────────────────────────────────
export const FormattedText = ({ text, linkedEntities, onEntityClick }) => {
  if (!text || typeof text !== 'string') return null;

  const parseForEntities = (textStr) => {
    if (!linkedEntities || linkedEntities.length === 0 || !onEntityClick) return textStr;

    let segments = [{ text: textStr, isLink: false }];

    linkedEntities.forEach((entity) => {
      if (!entity.name || entity.name.length < 4) return;
      const escapedName = entity.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(`\\b(${escapedName})\\b`, 'gi');

      const newSegments = [];
      segments.forEach((seg) => {
        if (!seg.isLink && typeof seg.text === 'string') {
          const chunks = seg.text.split(regex);
          chunks.forEach((chunk) => {
            if (chunk.toLowerCase() === entity.name.toLowerCase()) {
              newSegments.push({ text: chunk, isLink: true, type: entity.type });
            } else if (chunk) {
              newSegments.push({ text: chunk, isLink: false });
            }
          });
        } else {
          newSegments.push(seg);
        }
      });
      segments = newSegments;
    });

    return segments.map((seg, i) => {
      if (seg.isLink) {
        return (
          <span
            key={i}
            className="text-blue-600 font-bold cursor-pointer hover:underline border-b border-dashed border-blue-400 mx-0.5 px-1 bg-blue-50 rounded transition-colors inline-block leading-none"
            onClick={(e) => { e.preventDefault(); e.stopPropagation(); onEntityClick(seg.text, seg.type); }}
            title={`Click to view ${seg.type} details`}
          >
            {seg.text}
          </span>
        );
      }
      return seg.text;
    });
  };

  return (
    <>
      {text.split('\n').map((line, lineIdx) => {
        if (line.trim() === '') return <div key={lineIdx} className="h-4" />;
        let isChecklist = false; let isBullet = false; let cleanLine = line;

        if (/^\s*---\s*$/.test(line)) {
          return <hr key={lineIdx} className="my-8 border-t-2 border-slate-100" />;
        }
        if (/^\s*###\s+/.test(line)) {
          cleanLine = line.replace(/^\s*###\s+/, '');
          return <h3 key={lineIdx} className="text-xl font-black text-slate-800 mt-6 mb-3">{parseForEntities(cleanLine)}</h3>;
        }
        if (/^\s*[-*]\s*\[\s*\]\s*/.test(line)) { isChecklist = true; cleanLine = line.replace(/^\s*[-*]\s*\[\s*\]\s*/, ''); }
        else if (/^\s*\[\s*\]\s*/.test(line)) { isChecklist = true; cleanLine = line.replace(/^\s*\[\s*\]\s*/, ''); }
        else if (/^\s*[-*]\s+/.test(line)) { isBullet = true; cleanLine = line.replace(/^\s*[-*]\s+/, ''); }

        const formattedLine = cleanLine.split(/(\*\*.*?\*\*)/g).map((part, index) => {
          if (part.startsWith('**') && part.endsWith('**')) {
            return <strong key={index} className="font-extrabold text-slate-900">{parseForEntities(part.slice(2, -2))}</strong>;
          }
          return <React.Fragment key={index}>{parseForEntities(part)}</React.Fragment>;
        });

        if (isChecklist) {
          return (
            <label key={lineIdx} className="flex items-start gap-3 my-2 ml-2 cursor-pointer group">
              <input type="checkbox" className="mt-1 w-4 h-4 accent-blue-600 cursor-pointer shadow-sm" />
              <span className="flex-1 group-hover:text-slate-900 transition-colors leading-relaxed text-[0.95rem]">{formattedLine}</span>
            </label>
          );
        }
        if (isBullet) {
          return (
            <div key={lineIdx} className="flex items-start gap-3 my-1.5 ml-2">
              <span className="text-blue-500 font-bold mt-0.5">•</span>
              <span className="flex-1 leading-relaxed">{formattedLine}</span>
            </div>
          );
        }
        return <div key={lineIdx} className="my-1 leading-relaxed">{formattedLine}</div>;
      })}
    </>
  );
};

// ─── Sub-Metric Card Component ──────────────────────────────────────
export const SubMetricCard = ({ label, val, metricKey, agentCount, decimals = 2, prefix = '', suffix = '' }) => {
  const isMissing = val === null || val === undefined || isNaN(val) || val === '';
  const tgt = getDynamicTarget(metricKey, agentCount);
  const isReverse = METRIC_CONFIG[metricKey]?.reverse;
  let color = '#0b0f19';
  if (!isMissing && tgt !== undefined && tgt !== null) {
    color = isReverse ? (val <= tgt ? '#10B981' : '#dc2626') : (val >= tgt ? '#10B981' : '#dc2626');
  }

  let displayVal = '-';
  if (!isMissing) {
    if (['phoneAdds', 'vhi', 'aht', 'hold'].includes(metricKey)) displayVal = Math.round(val);
    else displayVal = Number(val).toFixed(decimals);
  }

  return (
    <div className={`sub-metric-card${isMissing ? '' : color === '#10B981' ? ' is-good' : color === '#dc2626' ? ' is-bad' : ''}`}>
      <small>{label}</small>
      <b style={{ color }}>{displayVal === '-' ? '-' : `${prefix}${displayVal}${suffix}`}</b>
    </div>
  );
};

// ─── Donut Gauge Chart ──────────────────────────────────────
export const DonutChart = ({ value, target, label, format = '', reverse = false, max = 100, isInteger = false }) => {
  const isMissing = value === null || value === undefined || value === '' || isNaN(value);
  const isGood = reverse ? value <= target : value >= target;
  const displayValue = isMissing ? '-' : (isInteger ? Math.round(Number(value)) : Number(value).toFixed(2));
  // Ring colors are hex copies of --cso-ring-good / --cso-ring-bad / --cso-ring-track
  // (index.css): an SVG attribute cannot read a CSS variable. A missing value draws a
  // zero-length round dot, so it gets the track color and disappears into the track.
  const color = isMissing ? '#cfe3d9' : (isGood ? '#2f9d77' : '#d9622f');
  const pct = isMissing ? 0 : Math.min(100, Math.max(0, (value / max) * 100));
  // Show the tag only when there is a value and a real number to compare it with.
  const showTag = !isMissing && typeof target === 'number' && Number.isFinite(target);

  return (
    <div className="flex flex-col items-center gap-2 transition-transform duration-300 hover:scale-105 cursor-default">
      <div className="relative donut-ring">
        <svg viewBox="0 0 36 36" className="w-full h-full -rotate-90">
          <path d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" className="fill-none donut-track stroke-3" />
          <path d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" className="fill-none stroke-3 rounded-stroke transition-stroke" stroke={color} strokeDasharray={`${pct}, 100`} />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className={`font-extrabold leading-none text-base donut-value${isMissing ? ' is-missing' : ''}`}>{displayValue}</span>
          {!isMissing && <span className="text-xs text-slate-400">{format}</span>}
        </div>
      </div>
      <div className="text-center">
        <span className="text-xs donut-label uppercase font-bold tracking-wide block max-w-80 whitespace-nowrap overflow-hidden text-ellipsis">{label}</span>
        <span className="text-xs text-slate-500 font-semibold">TGT: {target}{format}</span>
        {showTag && <span className={`donut-tag ${isGood ? 'is-good' : 'is-bad'}`}>{isGood ? 'On target' : 'Off target'}</span>}
      </div>
    </div>
  );
};

// ─── Table Metric Cell ──────────────────────────────────────
export const MetricCell = ({ value, target, format = '', reverse = false, isOff = false, isInteger = false }) => {
  const isMissing = value === null || value === undefined || value === '' || isNaN(value);
  if (isOff || isMissing) return <div className="text-center w-full"><span className="font-medium italic text-slate-500">-</span></div>;
  const isGood = reverse ? value <= target : value >= target;
  return (
    <div className="text-center w-full">
      <span className="font-semibold" style={{ color: isGood ? '#10B981' : '#ef4444' }}>
        {isInteger ? Math.round(Number(value)) : Number(value).toFixed(2)}{format}
      </span>
    </div>
  );
};

// ─── Pareto Ranking Column ──────────────────────────────────────
// S18: long class strings named once instead of inlined in the JSX.
const LIST_ITEM_BASE = 'flex justify-between items-center text-sm border-b border-slate-100 pb-2 last:border-0 last:pb-0';
const LIST_ITEM_CLICKABLE = 'cursor-pointer hover:bg-slate-50 transition-colors rounded p-1 -mx-1 px-2';
const TABLE_CELL_BASE = 'p-3 border-b border-slate-200 text-center font-bold';
const TABLE_CELL_CLICKABLE = 'cursor-pointer hover:bg-slate-100 transition-colors';

export const ParetoColumn = ({ title, data, colorObj, valKey, labelFn, onItemClick, showSup = true }: { title: string; data: any[]; colorObj: { light: string; dark: string }; valKey: string; labelFn: (item: any) => any; onItemClick?: (item: any) => void; showSup?: boolean }) => {
  // Bars show the value the column is ranked by (valKey, found in item.data), scaled to the
  // biggest one in this column, so the longest bar is always full. The number printed next
  // to the bar is labelFn's text, which is not always the ranking value (e.g. a rate).
  const rankValue = (item) => Number(item.data?.[valKey] ?? item[valKey]) || 0;
  const max = Math.max(0, ...(data || []).map(rankValue));
  return (
    <div className="pareto-tile" style={{ '--pareto-color': colorObj.dark, '--pareto-light': colorObj.light }}>
      <h3 className="pareto-title"><i className="pareto-dot" aria-hidden="true" />{title}</h3>
      {data && data.length > 0 ? (
        <div className="pareto-rows">
          {data.map((item, idx) => {
            const width = max > 0 ? Math.max(4, Math.round((rankValue(item) / max) * 100)) : 0;
            return (
              <div
                key={item.agent.ccms || idx}
                className={`pareto-row${onItemClick ? ' is-clickable' : ''}`}
                onClick={() => onItemClick && onItemClick(item)}
                title={onItemClick ? 'Click to drill down into Supervisor overview' : ''}
              >
                <div className="pareto-name">
                  <strong>{item.agent.name}</strong>
                  {showSup && <small>Sup: {item.agent.supervisor}</small>}
                </div>
                <span className="pareto-bar" aria-hidden="true"><i style={{ width: `${width}%` }} /></span>
                <span className="pareto-value">{labelFn(item)}</span>
              </div>
            );
          })}
        </div>
      ) : (
        <EmptyState icon="outliers" title="No outliers found" hint="Nothing to flag for this view." />
      )}
    </div>
  );
};

// ─── Performance Heatmap Grid ──────────────────────────────────────
export const PerformanceHeatmap = ({ activeDates, chartData, metricConfig, baseTarget, onCellClick }) => {
  if (!chartData || chartData.length === 0) return <EmptyState icon="trends" title="No trend to show yet" hint="Load more days of data, or pick another metric, to see the heatmap." />;

  return (
    <div className="mt-4 overflow-x-auto border border-slate-200 rounded-lg shadow-sm">
      <table className="heatmap-table w-full text-left bg-white">
        <thead>
          <tr>
            <th className="bg-slate-50 p-3 border-b border-r border-slate-200 font-bold text-slate-700 w-1/4">Entity Name</th>
            {activeDates.map((d) => (
              <th key={d} className="bg-slate-50 p-3 border-b border-slate-200 font-bold text-slate-700 text-center whitespace-nowrap">{d}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {chartData.map((row, idx) => (
            <tr key={idx} className="hover:bg-slate-50 transition-colors">
              <td className="p-3 border-b border-r border-slate-200 font-semibold text-slate-800 flex items-center gap-2">
                <span className="w-3 h-3 rounded-full" style={{ backgroundColor: row.color }}></span>
                {row.name}
              </td>
              {activeDates.map((d) => {
                const val = row.series[d];
                const isMissing = val === undefined || val === null || isNaN(val);
                let color = '#64748b';

                if (!isMissing && baseTarget !== undefined && baseTarget !== null && metricConfig) {
                  const isGood = metricConfig.reverse ? val <= baseTarget : val >= baseTarget;
                  color = isGood ? '#10B981' : '#ef4444';
                }

                return (
                  <td
                    key={d}
                    className={`${TABLE_CELL_BASE} ${!isMissing && onCellClick ? TABLE_CELL_CLICKABLE : ''}`}
                    style={{ color }}
                    onClick={() => onCellClick && !isMissing && onCellClick(d)}
                    title={!isMissing && onCellClick ? `Click to view Floor Roster for ${d}` : ''}
                  >
                    {isMissing ? '-' : `${Number(val).toFixed(2)}${metricConfig?.format || ''}`}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};
