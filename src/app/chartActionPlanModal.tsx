import { useDashboard } from '../features/dashboard/hooks';
import { METRIC_CONFIG } from '../features/dashboard/config';
import { AiLoader, FormattedText, CopyReportButton } from '../components/shared';
import { Icon } from '../features/dashboard/views/chrome/TabFrame';

// Extracted from App.tsx (Phase 1 move-only refactor) — behavior must stay identical.

// ─── AI Chart Action Modal ──────────────────────────────────────
export const ChartActionPlanModal = () => {
  const { aiTools, uiState, uiHandlers } = useDashboard();
  if (!aiTools.loadingChartActionPlan && !aiTools.chartActionPlan) return null;
  return (
    <>
      {aiTools.loadingChartActionPlan && (
        <div className="modal-backdrop open">
          <div className="main-modal bg-transparent shadow-none border-none flex justify-center items-center">
            <AiLoader message="Cooking up a targeted action plan..." color="#10B981" />
          </div>
        </div>
      )}
      
      {aiTools.chartActionPlan && (
        <div className="modal-backdrop open" onClick={() => aiTools.setChartActionPlan(null)}>
          <div className="main-modal" onClick={e => e.stopPropagation()}>
            <div className="main-modal-header">
              <h2 className="modal-title-row">
                <Icon name="match" size={20} /> Targeted Action Plan ({(METRIC_CONFIG as Record<string, { label: string }>)[uiState.runChartMetric as string].label})
              </h2>
              <button className="close-btn" onClick={() => aiTools.setChartActionPlan(null)}><Icon name="cross" size={14} /> Close</button>
            </div>
            <div className="p-8 whitespace-pre-wrap leading-relaxed text-slate-700 text-sm">
              <FormattedText text={aiTools.chartActionPlan} linkedEntities={uiState.linkedEntities} onEntityClick={uiHandlers.handleAiLinkClick} />
              <div className="mt-8 text-right">
                <CopyReportButton text={aiTools.chartActionPlan} label={<span className="copied-label"><Icon name="copy" size={14} /> Copy action plan</span>} className="ai-btn inline-block w-auto" />
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
