import { Box3, Group, Mesh, MeshStandardMaterial, Vector3, type Object3D } from 'three';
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

function collectTriangleBuffers(root: Object3D) {
  const positions: number[] = [];
  const indices: number[] = [];
  root.updateMatrixWorld(true);
  root.traverse(object => {
    if (!(object instanceof Mesh)) return;
    const geometry = object.geometry;
    const attribute = geometry.getAttribute('position');
    if (!attribute) return;
    const offset = positions.length / 3;
    const point = new Vector3();
    for (let i = 0; i < attribute.count; i++) {
      point.fromBufferAttribute(attribute, i).applyMatrix4(object.matrixWorld);
      positions.push(point.x, point.y, point.z);
    }
    if (geometry.index) {
      for (let i = 0; i < geometry.index.count; i++) indices.push(offset + geometry.index.getX(i));
    } else {
      for (let i = 0; i < attribute.count; i++) indices.push(offset + i);
    }
  });
  return { positions, indices };
}

function collectStats(root: Object3D) {
  let meshCount = 0, nodeCount = 0, vertexCount = 0, triangleCount = 0;
  root.traverse(object => {
    nodeCount++;
    if (!(object instanceof Mesh)) return;
    meshCount++;
    const geometry = object.geometry;
    const position = geometry.getAttribute('position');
    if (position) {
      vertexCount += position.count;
      triangleCount += geometry.index ? geometry.index.count / 3 : position.count / 3;
    }
  });
  return { meshCount, nodeCount, vertexCount, triangleCount };
}

/** Parse only a preflight-approved local file. No network loading is used. */
export async function loadLocalAsset(file: File): Promise<ImportedAsset> {
  const bytes = new Uint8Array(await file.arrayBuffer());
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
  const stats = collectStats(root);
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
    ...(preflight.externalResources === 'blocked' ? ['External file references are blocked; the asset must be self-contained.'] : [])
  ];

  return {
    name: file.name,
    format: preflight.format,
    root,
    dimensions,
    center: [center.x, center.y, center.z],
    ...stats,
    fileSize: file.size,
    sourceUnits: 'unspecified',
    fitScale,
    warnings,
    projectDataUrl,
    geometryAnalysis,
    meshBuffers: buffers
  };
}
