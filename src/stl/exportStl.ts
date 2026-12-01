import * as THREE from "three";
import { STLExporter } from "three/examples/jsm/exporters/STLExporter.js";

export function exportGeometryAsStl(geometry: THREE.BufferGeometry, filename: string) {
  const mesh = new THREE.Mesh(geometry);
  const exporter = new STLExporter();
  const result = exporter.parse(mesh, { binary: true });

  const blob = new Blob([result], { type: "application/sla" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename.endsWith(".stl") ? filename : `${filename}.stl`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  // Some browsers start the download asynchronously; revoking right away
  // can abort it.
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
