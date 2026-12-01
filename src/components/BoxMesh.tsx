import { useEffect, useMemo } from "react";
import {
  buildBoxGeometry,
  buildGridGeometry,
  type BoxParams,
  type GridParams,
} from "../geometry/boxGenerator";

export function BoxMesh({ box }: { box: BoxParams }) {
  const geometry = useMemo(() => buildBoxGeometry(box), [box]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <mesh geometry={geometry} castShadow receiveShadow>
      <meshStandardMaterial color="#d6a15c" roughness={0.6} flatShading />
    </mesh>
  );
}

export function GridMesh({ grid }: { grid: GridParams }) {
  const geometry = useMemo(() => buildGridGeometry(grid), [grid]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <mesh geometry={geometry} castShadow receiveShadow>
      <meshStandardMaterial color="#9aa4b5" roughness={0.6} flatShading />
    </mesh>
  );
}
