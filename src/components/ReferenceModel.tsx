import { useEffect, useState } from "react";
import * as THREE from "three";
import { STLLoader } from "three/examples/jsm/loaders/STLLoader.js";

type Loaded = { file: File; geometry: THREE.BufferGeometry };

export function ReferenceModel({ file }: { file: File | null }) {
  const [loaded, setLoaded] = useState<Loaded | null>(null);

  useEffect(() => {
    if (!file) return;
    // Ignore a read that finishes after the file was changed or cleared.
    let cancelled = false;
    const reader = new FileReader();
    reader.onload = (e) => {
      if (cancelled) return;
      try {
        const geo = new STLLoader().parse(e.target?.result as ArrayBuffer);
        geo.computeBoundingBox();
        const box = geo.boundingBox!;
        // Center X/Y but keep Z's minimum at 0 so it rests on the same
        // ground plane as the generated model (STL/CAD Z-up convention).
        geo.translate(-(box.min.x + box.max.x) / 2, -(box.min.y + box.max.y) / 2, -box.min.z);
        setLoaded({ file, geometry: geo });
      } catch (err) {
        console.error("Could not read reference STL:", err);
      }
    };
    reader.readAsArrayBuffer(file);
    return () => {
      cancelled = true;
      if (reader.readyState === FileReader.LOADING) reader.abort();
    };
  }, [file]);

  // Free the GPU buffers of a geometry once it is replaced or unmounted.
  useEffect(() => {
    const geometry = loaded?.geometry;
    return () => geometry?.dispose();
  }, [loaded]);

  // Only show the geometry that belongs to the current file.
  if (!file || loaded?.file !== file) return null;

  return (
    <mesh geometry={loaded.geometry}>
      <meshStandardMaterial color="#4fa8ff" transparent opacity={0.35} side={THREE.DoubleSide} />
    </mesh>
  );
}
