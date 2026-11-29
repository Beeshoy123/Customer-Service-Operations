// ============================================================================
// FILE STRUCTURE:
// ├── Timeframe Selection Menu
// └── Column Visibility Settings Menu
// ============================================================================

import { COL_DEFINITIONS } from '../features/dashboard/config';
import { monthLabel } from '../features/dashboard/helpers';

// ─── Timeframe Selection Menu ──────────────────────────────────────
// Class strings for the four timeframe buttons (S18: named, not inlined 4 times).
const timeframeBtnClass = (isActive: boolean) => `menu-seg-btn${isActive ? ' is-on' : ''}`;

type TimeframeMenuProps = {
  activeTimeframe: string;
  setActiveTimeframe: (value: string) => void;
  selectedWeek: string;
  setSelectedWeek: (value: string) => void;
  selectedDate: string;
  setSelectedDate: (value: string) => void;
  selectedDow: string;
  setSelectedDow: (value: string) => void;
  selectedMonth: string;
  setSelectedMonth: (value: string) => void;
  loadedMonths?: string[];
  closeMenu: () => void;
};

export const TimeframeMenu = ({
  activeTimeframe,
  setActiveTimeframe,
  selectedWeek,
  setSelectedWeek,
  selectedDate,
  setSelectedDate,
  selectedDow,
  setSelectedDow,
  selectedMonth,
  setSelectedMonth,
  loadedMonths = [],
  closeMenu,
}: TimeframeMenuProps) => (
  <>
    <span className="menu-title">Timeframe Filter</span>
    <div className="menu-seg">
      <button
        className={timeframeBtnClass(activeTimeframe === 'monthly')}
        onClick={() => { setActiveTimeframe('monthly'); }}
      >Monthly</button>
      <button
        className={timeframeBtnClass(activeTimeframe === 'weekly')}
        onClick={() => { setActiveTimeframe('weekly'); }}
      >Weekly</button>
      <button
        className={timeframeBtnClass(activeTimeframe === 'daily')}
        onClick={() => { setActiveTimeframe('daily'); }}
      >Daily</button>
      <button
        className={timeframeBtnClass(activeTimeframe === 'dow')}
        onClick={() => { setActiveTimeframe('dow'); }}
      >Day of Week</button>
    </div>

    {activeTimeframe === 'monthly' && (
      <>
        <select
          value={selectedMonth || 'all'}
          onChange={(e) => { setSelectedMonth(e.target.value); closeMenu(); }}
          className="menu-select"
          aria-label="Select month"
        >
          {loadedMonths.map((monthKey) => (
            <option key={monthKey} value={monthKey}>{monthLabel(monthKey)}</option>
          ))}
          <option value="all">All months (loaded)</option>
        </select>
        {loadedMonths.length === 0 && (
          <p className="text-xs text-slate-400 mt-2 mb-2">Import data to see available months.</p>
        )}
      </>
    )}

    {activeTimeframe === 'weekly' && (
      <select
        value={selectedWeek}
        onChange={(e) => { setSelectedWeek(e.target.value); closeMenu(); }}
        className="menu-select"
      >
        <option value="Week 1">Week 1 (May 1 - May 7)</option>
        <option value="Week 2">Week 2 (May 8 - May 14)</option>
        <option value="Week 3">Week 3 (May 15 - May 21)</option>
        <option value="Week 4">Week 4 (May 22 - May 28)</option>
        <option value="Week 5">Week 5 (May 29 - May 31)</option>
      </select>
    )}

    {activeTimeframe === 'daily' && (
      <input
        type="date"
        value={selectedDate}
        onChange={(e) => { setSelectedDate(e.target.value); setActiveTimeframe('daily'); closeMenu(); }}
        className="menu-select"
      />
    )}

    {activeTimeframe === 'dow' && (
      <select
        value={selectedDow}
        onChange={(e) => { setSelectedDow(e.target.value); closeMenu(); }}
        className="menu-select"
      >
        <option value="Sunday">Sunday</option>
        <option value="Monday">Monday</option>
        <option value="Tuesday">Tuesday</option>
        <option value="Wednesday">Wednesday</option>
        <option value="Thursday">Thursday</option>
        <option value="Friday">Friday</option>
        <option value="Saturday">Saturday</option>
      </select>
    )}
  </>
);

// ─── Column Visibility Settings Menu ──────────────────────────────────────
type SettingsMenuProps = {
  visibleCols: Record<string, boolean>;
  toggleCol: (colKey: string) => void;
  closeMenu?: () => void; // passed by HeaderTools; this menu stays open, so it is not used here
};

export const SettingsMenu = ({ visibleCols, toggleCol }: SettingsMenuProps) => (
  <>
    <span className="menu-title">Toggle Metrics</span>
    <div className="menu-grid">
      {COL_DEFINITIONS.map((col) => (
        <label key={col.key} className="menu-check" onClick={(e) => e.stopPropagation()}>
          <input type="checkbox" checked={visibleCols[col.stateKey]} onChange={(e) => { e.stopPropagation(); toggleCol(col.stateKey); }} /> {col.label}
        </label>
      ))}
    </div>
    <label className="menu-check is-sep" onClick={(e) => e.stopPropagation()}>
      <input type="checkbox" checked={visibleCols.trajectory} onChange={(e) => { e.stopPropagation(); toggleCol('trajectory'); }} /> Show Trend Text
    </label>
  </>
);
