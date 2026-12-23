import { Box3, Group, Mesh, MeshStandardMaterial, Vector3, type Object3D } from 'three';
import { collectMeshStats, collectTriangleBuffers } from './meshBuffers.mjs';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js';
import { STLLoader } from 'three/examples/jsm/loaders/STLLoader.js';
import { preflightAsset } from './assetImport.mjs';
import { analyzeTriangleMesh } from './meshAnalysis.mjs';

export type ImportedAsset = {
  name: string;
  format: string;
  root: Group;
  dimensions: [number, number, number];
  center: [number, number, number];
  meshCount: number;
  nodeCount: number;
  vertexCount: number;
  triangleCount: number;
  fileSize: number;
  sourceSha256?: string;
  sourceFile: File;
  sourceUnits: 'unspecified';
  fitScale: number;
  warnings: string[];
  projectDataUrl?: string;
  geometryAnalysis: ReturnType<typeof analyzeTriangleMesh>;
  meshBuffers: { positions: number[]; indices: number[] };
};

function parseGltf(data: ArrayBuffer): Promise<Object3D> {
  return new Promise((resolve, reject) => {
    new GLTFLoader().parse(data, '', result => resolve(result.scene), error => reject(error));
  });
}


/** Parse only a preflight-approved local file. No network loading is used. */
export async function loadLocalAsset(file: File): Promise<ImportedAsset> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  let sourceSha256: string | undefined;
  try {
    const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes);
    sourceSha256 = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
  } catch {
    // Keep importing usable in contexts without Web Crypto; the project will omit the optional provenance hash.
  }
  const format = file.name.toLowerCase().split('.').pop() ?? '';
  const text = format === 'gltf' || format === 'obj' ? new TextDecoder().decode(bytes) : undefined;
  const preflight = preflightAsset({
    name: file.name,
    size: file.size,
    mimeType: file.type,
    bytes,
    text
  } as any);

  let object: Object3D;
  if (format === 'glb' || format === 'gltf') {
    object = await parseGltf(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
  } else if (format === 'obj') {
    object = new OBJLoader().parse(text ?? '');
  } else {
    const geometry = new STLLoader().parse(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
    geometry.computeVertexNormals();
    object = new Mesh(geometry, new MeshStandardMaterial({ color: '#9bb8c9', metalness: .25, roughness: .55 }));
  }

  const root = new Group();
  root.name = file.name;
  root.add(object);
  root.updateMatrixWorld(true);
  const bounds = new Box3().setFromObject(root);
  if (bounds.isEmpty()) throw new Error('The file loaded but contains no renderable geometry');
  const size = bounds.getSize(new Vector3());
  if (![size.x, size.y, size.z].every(Number.isFinite) || Math.max(size.x, size.y, size.z) <= 0) {
    throw new Error('Imported geometry has invalid or zero-sized bounds');
  }
  const center = bounds.getCenter(new Vector3());
  const dimensions: [number, number, number] = [size.x, size.y, size.z];
  const stats = collectMeshStats(root);
  if (!stats.meshCount || !stats.triangleCount) throw new Error('No triangle mesh geometry was found');
  if (stats.nodeCount > 20000 || stats.vertexCount > 5000000 || stats.triangleCount > 2000000) throw new Error('Asset exceeds safe scene complexity limits (20,000 nodes, 5 million vertices, 2 million triangles)');

  const buffers = collectTriangleBuffers(root);
  const geometryAnalysis = analyzeTriangleMesh(buffers as any, { mmPerUnit: 1 } as any);

  // Fit to the viewport without pretending that source units are millimetres.
  const fitScale = 3.2 / Math.max(...dimensions);
  root.position.copy(center).multiplyScalar(-fitScale);
  root.scale.setScalar(fitScale);
  root.updateMatrixWorld(true);

  const projectDataUrl = file.size <= 6 * 1024 * 1024
    ? await new Promise<string>((resolve, reject) => { const reader = new FileReader(); reader.onload = () => typeof reader.result === 'string' ? resolve(reader.result) : reject(new Error('Could not prepare project asset data')); reader.onerror = () => reject(new Error('Could not read project asset data')); reader.readAsDataURL(file); })
    : undefined;

  const warnings = [
    'Source units are unknown. Dimensions are reported in source coordinates, not millimetres.',
    'Viewport fit scaling is visual only and does not alter reported source dimensions.',
    ...(format === 'obj' ? ['OBJ material libraries and referenced texture files are not imported.'] : []),
    ...(format === 'stl' ? ['STL has no component hierarchy or material metadata.'] : []),
    ...(preflight.externalResources === 'blocked' ? ['External file references are blocked; the asset must be self-contained.'] : []),
    ...(!sourceSha256 ? ['Web Crypto is unavailable; a source SHA-256 provenance hash was not recorded.'] : [])
  ];

  return {
    name: file.name,
    format: preflight.format,
    root,
    dimensions,
    center: [center.x, center.y, center.z],
    ...stats,
    fileSize: file.size,
    sourceSha256,
    sourceFile: file,
    sourceUnits: 'unspecified',
    fitScale,
    warnings,
    projectDataUrl,
    geometryAnalysis,
    meshBuffers: buffers
  };
}


/** Dispose loader-owned GPU resources once when an imported root is replaced or removed. */
export function disposeImportedAsset(root: Object3D | null | undefined): void {
  if (!root || root.userData?.__holoDisposed) return;
  root.userData.__holoDisposed = true;
  const geometries = new Set<any>();
  const materials = new Set<any>();
  const textures = new Set<any>();
  const skeletons = new Set<any>();

  root.traverse(object => {
    const resource = object as any;
    if (resource.geometry?.dispose) geometries.add(resource.geometry);
    if (resource.material) {
      const list = Array.isArray(resource.material) ? resource.material : [resource.material];
      for (const material of list) if (material?.dispose) materials.add(material);
    }
    if (resource.skeleton?.dispose) skeletons.add(resource.skeleton);
  });

  for (const material of materials) {
    for (const value of Object.values(material)) {
      if (value && (value as any).isTexture && typeof (value as any).dispose === 'function') textures.add(value);
    }
  }
  for (const texture of textures) texture.dispose();
  for (const material of materials) material.dispose();
  for (const geometry of geometries) geometry.dispose();
  for (const skeleton of skeletons) skeleton.dispose();
}
