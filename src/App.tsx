import { useState } from "react";
import "./App.css";
import { Viewer } from "./components/Viewer";
import { ControlsPanel, type Mode } from "./components/ControlsPanel";
import {
  buildBoxGeometry,
  buildGridGeometry,
  DEFAULT_BOX,
  DEFAULT_GRID,
  type BoxParams,
  type GridParams,
} from "./geometry/boxGenerator";
import { exportGeometryAsStl } from "./stl/exportStl";

function App() {
  const [mode, setMode] = useState<Mode>("container");
  const [box, setBox] = useState<BoxParams>(DEFAULT_BOX);
  const [grid, setGrid] = useState<GridParams>(DEFAULT_GRID);
  const [referenceFile, setReferenceFile] = useState<File | null>(null);

  const handleExport = () => {
    if (mode === "container") {
      exportGeometryAsStl(buildBoxGeometry(box), `Custom Drawer organizer - Container ${box.cols}x${box.rows}.stl`);
    } else {
      exportGeometryAsStl(buildGridGeometry(grid), `Custom Drawer organizer - Grid ${grid.cols}x${grid.rows}.stl`);
    }
  };

  return (
    <div className="app">
      <ControlsPanel
        mode={mode}
        onModeChange={setMode}
        box={box}
        onBoxChange={setBox}
        grid={grid}
        onGridChange={setGrid}
        onExport={handleExport}
        onLoadReference={setReferenceFile}
        hasReference={referenceFile !== null}
      />
      <div className="viewer-container">
        <Viewer mode={mode} box={box} grid={grid} referenceFile={referenceFile} />
      </div>
    </div>
  );
}

export default App;
