import { useState } from "react";
import {
  DEFAULT_BOX,
  MAX_CELLS,
  DEFAULT_GRID,
  gridDimensions,
  outerDimensions,
  type BoxParams,
  type GridParams,
  type LabelSlot,
} from "../geometry/boxGenerator";

export type Mode = "container" | "grid";

interface Props {
  mode: Mode;
  onModeChange: (m: Mode) => void;
  box: BoxParams;
  onBoxChange: (next: BoxParams) => void;
  grid: GridParams;
  onGridChange: (next: GridParams) => void;
  onExport: () => void;
  onLoadReference: (file: File | null) => void;
  hasReference: boolean;
}

type NumField<T> = { key: keyof T; label: string; min: number; max: number; step: number };

const boxFields = (b: BoxParams): NumField<BoxParams>[] => [
  { key: "cols", label: `Cells along X (${+b.cellX.toFixed(2)} mm)`, min: 1, max: MAX_CELLS, step: 1 },
  { key: "rows", label: `Cells along Y (${+b.cellY.toFixed(2)} mm)`, min: 1, max: MAX_CELLS, step: 1 },
  { key: "height", label: "Height (mm)", min: b.footHeight + 5.3, max: 300, step: 0.5 },
];

const boxAdvanced = (b: BoxParams): NumField<BoxParams>[] => [
  { key: "cellX", label: "Cell pitch X (mm)", min: 10, max: 500, step: 0.05 },
  { key: "cellY", label: "Cell pitch Y (mm)", min: 10, max: 500, step: 0.05 },
  { key: "footHeight", label: "Foot height (mm)", min: 0.4, max: Math.min(20, b.height - 5.3), step: 0.1 },
  { key: "footInset", label: "Foot inset (mm)", min: 0, max: Math.min(b.cellX, b.cellY) / 2 - 1, step: 0.05 },
];

const gridFields = (g: GridParams): NumField<GridParams>[] => [
  { key: "cols", label: "Cells along X", min: 1, max: MAX_CELLS, step: 1 },
  { key: "rows", label: "Cells along Y", min: 1, max: MAX_CELLS, step: 1 },
  { key: "cellX", label: "Cell pitch X (mm)", min: 10, max: 500, step: 0.05 },
  { key: "cellY", label: "Cell pitch Y (mm)", min: 10, max: 500, step: 0.05 },
  { key: "barWidth", label: "Bar width (mm)", min: 0.4, max: Math.min(g.cellX, g.cellY) - 1, step: 0.1 },
  { key: "height", label: "Height (mm)", min: 0.4, max: 50, step: 0.1 },
];

/**
 * A number input that keeps what is being typed as a draft and only commits
 * values inside [min, max]. On blur or Enter an out-of-range value is clamped,
 * so the model is never built from an invalid or huge value.
 */
function NumberInput({
  field,
  value,
  onCommit,
}: {
  field: { min: number; max: number; step: number };
  value: number;
  onCommit: (v: number) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const normalize = (v: number) => {
    const c = Math.min(Math.max(v, field.min), field.max);
    return field.step === 1 ? Math.round(c) : +c.toFixed(4);
  };
  const finish = () => {
    if (draft === null) return;
    const v = parseFloat(draft);
    if (Number.isFinite(v)) onCommit(normalize(v));
    setDraft(null);
  };
  return (
    <input
      type="number"
      min={field.min}
      max={field.max}
      step={field.step}
      value={draft ?? String(value)}
      onChange={(e) => {
        setDraft(e.target.value);
        const v = parseFloat(e.target.value);
        if (Number.isFinite(v) && v >= field.min && v <= field.max && (field.step !== 1 || Number.isInteger(v))) {
          onCommit(v);
        }
      }}
      onBlur={finish}
      onKeyDown={(e) => {
        if (e.key === "Enter") finish();
      }}
    />
  );
}

function NumberFields<T extends object>({
  fields,
  value,
  onChange,
}: {
  fields: NumField<T>[];
  value: T;
  onChange: (next: T) => void;
}) {
  return (
    <div className="field-grid">
      {fields.map((f) => (
        <label key={String(f.key)} className="field">
          <span>{f.label}</span>
          <NumberInput
            field={f}
            value={value[f.key] as number}
            onCommit={(v) => onChange({ ...value, [f.key]: v })}
          />
        </label>
      ))}
    </div>
  );
}

/** Top-down sketch of the footprint so the cell orientation is obvious. */
function Footprint({ cols, rows, cellX, cellY }: { cols: number; rows: number; cellX: number; cellY: number }) {
  const W = cols * cellX;
  const D = rows * cellY;
  const scale = Math.min(240 / W, 160 / D);
  const w = W * scale;
  const d = D * scale;
  const cells = [];
  for (let i = 0; i < cols; i++)
    for (let j = 0; j < rows; j++)
      cells.push(
        <rect
          key={`${i}-${j}`}
          x={i * cellX * scale + 1.5}
          y={d - (j + 1) * cellY * scale + 1.5}
          width={Math.max(0.5, cellX * scale - 3)}
          height={Math.max(0.5, cellY * scale - 3)}
          rx={1}
        />
      );
  return (
    <div className="footprint">
      <svg width={w + 2} height={d + 2} viewBox={`-1 -1 ${w + 2} ${d + 2}`}>
        <rect className="outline" x={0} y={0} width={w} height={d} />
        <g className="cells">{cells}</g>
      </svg>
      <div className="footprint-caption">Top view, X → right, Y ↑ (back)</div>
    </div>
  );
}

export function ControlsPanel(props: Props) {
  const { mode, box, grid } = props;
  // Changing this key remounts the file input, clearing the chosen file so
  // the same STL can be picked again after "Clear reference".
  const [fileInputKey, setFileInputKey] = useState(0);
  const dims = mode === "container" ? outerDimensions(box) : gridDimensions(grid);
  const fp = mode === "container" ? box : grid;

  return (
    <div className="panel">
      <h1>Box Builder</h1>
      <p className="subtitle">Kallax drawer organizer generator</p>

      <div className="tabs">
        <button className={mode === "container" ? "active" : ""} onClick={() => props.onModeChange("container")}>
          Container
        </button>
        <button className={mode === "grid" ? "active" : ""} onClick={() => props.onModeChange("grid")}>
          Grid
        </button>
      </div>

      {mode === "container" ? (
        <>
          <NumberFields fields={boxFields(box)} value={box} onChange={props.onBoxChange} />
          <label className="field">
            <span>Label slot</span>
            <select
              value={box.labelSlot}
              onChange={(e) => props.onBoxChange({ ...box, labelSlot: e.target.value as LabelSlot })}
            >
              <option value="back">Back edge (labels "N x Y")</option>
              <option value="side">Left edge (labels "X x N")</option>
              <option value="none">None</option>
            </select>
          </label>
          <label className="check">
            <input
              type="checkbox"
              checked={box.dividers}
              onChange={(e) => props.onBoxChange({ ...box, dividers: e.target.checked })}
            />
            <span>Dividers between cells</span>
          </label>
          <details className="advanced">
            <summary>Advanced (grid fit)</summary>
            <NumberFields fields={boxAdvanced(box)} value={box} onChange={props.onBoxChange} />
            <button className="clear-btn" onClick={() => props.onBoxChange({
                  ...box,
                  cellX: DEFAULT_BOX.cellX,
                  cellY: DEFAULT_BOX.cellY,
                  footHeight: DEFAULT_BOX.footHeight,
                  footInset: DEFAULT_BOX.footInset,
                  height: Math.max(box.height, DEFAULT_BOX.footHeight + 5.3),
                })}>
              Reset to Kallax defaults
            </button>
          </details>
        </>
      ) : (
        <>
          <NumberFields fields={gridFields(grid)} value={grid} onChange={props.onGridChange} />
          <button className="clear-btn" onClick={() => props.onGridChange({ ...DEFAULT_GRID, cols: grid.cols, rows: grid.rows })}>
            Reset to Kallax defaults
          </button>
        </>
      )}

      <Footprint cols={fp.cols} rows={fp.rows} cellX={fp.cellX} cellY={fp.cellY} />

      <div className="dims">
        {mode === "container" ? `Container ${box.cols}x${box.rows}` : `Grid ${grid.cols}x${grid.rows}`}:{" "}
        {dims.width.toFixed(2)} x {dims.depth.toFixed(2)} x {dims.height.toFixed(1)} mm
      </div>

      <button className="export-btn" onClick={props.onExport}>
        Export STL
      </button>

      <div className="reference">
        <label className="field">
          <span>Reference STL overlay (optional)</span>
          <input
            key={fileInputKey}
            type="file"
            accept=".stl"
            onChange={(e) => props.onLoadReference(e.target.files?.[0] ?? null)}
          />
        </label>
        {props.hasReference && (
          <button
            className="clear-btn"
            onClick={() => {
              props.onLoadReference(null);
              setFileInputKey((k) => k + 1);
            }}
          >
            Clear reference
          </button>
        )}
      </div>
    </div>
  );
}
