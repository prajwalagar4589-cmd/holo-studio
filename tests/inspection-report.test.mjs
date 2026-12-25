import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildInspectionReport, serializeInspectionReportCsv } from '../src/domain/manufacturing/inspectionReport.mjs';
import { applySceneCommand } from '../src/domain/scene/commands.mjs';

const fixture = JSON.parse(readFileSync(new URL('./fixtures/scene-pen.valid.json', import.meta.url), 'utf8'));

function withNote(text = 'Check shaft clearance', severity = 'warning') {
  return applySceneCommand(fixture, {
    type: 'annotation.create',
    annotationId: 'annotation-report',
    targetEntityId: 'pen-body',
    text,
    severity,
    createdAt: '2026-12-25T12:00:00.000Z'
  });
}

test('builds an inspection report with component and hierarchy context', () => {
  const report = buildInspectionReport(withNote());
  assert.equal(report.length, 1);
  assert.equal(report[0].component, 'Barrel');
  assert.equal(report[0].componentId, 'pen-body');
  assert.equal(report[0].hierarchyPath, 'Pen assembly / Barrel');
  assert.equal(report[0].severity, 'warning');
  assert.equal(report[0].status, 'open');
  assert.equal(report[0].note, 'Check shaft clearance');
});

test('inspection report sorts critical findings first and neutralizes CSV formulas', () => {
  let scene = withNote('Check shaft clearance', 'warning');
  scene = applySceneCommand(scene, {
    type: 'annotation.create', annotationId: 'annotation-critical',
    targetEntityId: 'pen-refill', text: '=HYPERLINK("bad")', severity: 'critical',
    createdAt: '2026-12-25T13:00:00.000Z'
  });
  const report = buildInspectionReport(scene);
  assert.equal(report[0].severity, 'critical');
  const csv = serializeInspectionReportCsv(report);
  assert.match(csv, /Severity/);
  assert.match(csv, /"'=HYPERLINK/);
  assert.match(csv, /Pen assembly \/ Barrel/);
});

test('empty scenes produce an empty inspection report with a stable CSV header', () => {
  const report = buildInspectionReport(fixture);
  assert.deepEqual(report, []);
  assert.match(serializeInspectionReportCsv(report), /^"Scene","Scene ID"/);
});


test('filters inspection notes by severity and status without changing source order or data', async () => {
  const { filterInspectionAnnotations } = await import('../src/domain/manufacturing/inspectionReport.mjs');
  let scene = withNote('Open warning', 'warning');
  scene = applySceneCommand(scene, {
    type: 'annotation.create', annotationId: 'annotation-resolved-critical',
    targetEntityId: 'pen-refill', text: 'Resolved critical finding', severity: 'critical',
    createdAt: '2026-12-25T13:00:00.000Z'
  });
  scene = applySceneCommand(scene, {
    type: 'annotation.update', annotationId: 'annotation-resolved-critical', status: 'resolved'
  });
  const annotations = scene.entities.filter(entity => entity.kind === 'annotation');
  const originalIds = annotations.map(entity => entity.id);
  assert.deepEqual(filterInspectionAnnotations(annotations, { severity: 'warning' }).map(entity => entity.id), ['annotation-report']);
  assert.deepEqual(filterInspectionAnnotations(annotations, { status: 'resolved' }).map(entity => entity.id), ['annotation-resolved-critical']);
  assert.deepEqual(filterInspectionAnnotations(annotations, { severity: 'critical', status: 'resolved' }).map(entity => entity.id), ['annotation-resolved-critical']);
  assert.deepEqual(filterInspectionAnnotations(annotations), annotations);
  assert.deepEqual(annotations.map(entity => entity.id), originalIds);
  assert.throws(() => filterInspectionAnnotations(annotations, { severity: 'urgent' }), /Unsupported inspection severity filter/);
  assert.throws(() => filterInspectionAnnotations(annotations, { status: 'closed' }), /Unsupported inspection status filter/);
  assert.throws(() => filterInspectionAnnotations(annotations, null), /filters must be an object/);
});
