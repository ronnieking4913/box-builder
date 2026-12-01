import { Canvas } from "@react-three/fiber";
import { OrbitControls, Grid } from "@react-three/drei";
import type { BoxParams, GridParams } from "../geometry/boxGenerator";
import type { Mode } from "./ControlsPanel";
import { BoxMesh, GridMesh } from "./BoxMesh";
import { ReferenceModel } from "./ReferenceModel";

export function Viewer({
  mode,
  box,
  grid,
  referenceFile,
}: {
  mode: Mode;
  box: BoxParams;
  grid: GridParams;
  referenceFile: File | null;
}) {
  return (
    <Canvas camera={{ position: [120, 120, 160], fov: 45 }} shadows>
      <color attach="background" args={["#1b1d22"]} />
      <ambientLight intensity={0.6} />
      <directionalLight position={[150, 200, 150]} intensity={1.2} castShadow />
      <directionalLight position={[-100, 80, -100]} intensity={0.4} />

      {/* STL/CAD convention is Z-up; rotate -90° about X so the model's
          Z axis (height) maps onto the scene's Y axis (up). */}
      <group rotation={[-Math.PI / 2, 0, 0]}>
        {mode === "container" ? <BoxMesh box={box} /> : <GridMesh grid={grid} />}
        <ReferenceModel file={referenceFile} />
      </group>

      <Grid
        args={[500, 500]}
        cellSize={10}
        cellColor="#3a3d46"
        sectionSize={50}
        sectionColor="#565a66"
        infiniteGrid
      />

      <OrbitControls makeDefault />
    </Canvas>
  );
}
