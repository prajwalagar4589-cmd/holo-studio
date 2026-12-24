import React, { useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { applyPlanOpeningAnnotations } from '../domain/property/applyPlanOpeningAnnotations.mjs';
import { buildPropertyFromTracedPlan, createPlanMeasurement, validateRoomTrace } from '../domain/property/planTraceWorkflow.mjs';
import { mapWorldPointToPlan } from '../domain/property/planScaleCalibration.mjs';
import { createPropertyTraceSession } from '../domain/property/propertyTraceSession.mjs';
import { isPlanImagePointWithinBounds } from '../domain/property/planImageCoordinates.mjs';

type Point = [number, number];
type RoomTrace = { id: string; name: string; pixelBoundary: Point[] };
type Measurement = { pixelStart: Point; pixelEnd: Point; pixelDistance: number; knownLengthMeters: number };
type Props = { imageUrl: string; imageName: string; onPropertyChange: (property: any | null) => void; onSessionChange?: (session: any) => void; restoreSession?: any | null; restoredPropertyDraft?: any | null };
export type PropertyPlanTraceEditorHandle = { getSessionSnapshot: () => any | null };

function bytesToBase64(bytes: Uint8Array) {
  let binary = '';
  for (let offset = 0; offset < bytes.length; offset += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000));
  }
  return btoa(binary);
}

export const PropertyPlanTraceEditor = React.forwardRef<PropertyPlanTraceEditorHandle, Props>(function PropertyPlanTraceEditor(props, ref) {
  const { imageUrl, imageName, onPropertyChange, onSessionChange, restoreSession, restoredPropertyDraft } = props;
  const svgRef = useRef<SVGSVGElement | null>(null);
  const aiRequestRef = useRef<AbortController | null>(null);
  const appliedRestoreRef = useRef<any | null>(null);
  const [imageSize, setImageSize] = useState<{ width: number; height: number } | null>(null);
  const [mode, setMode] = useState<'calibrate' | 'rooms' | 'openings'>('calibrate');
  const [knownLength, setKnownLength] = useState('5');
  const [calibrationPoints, setCalibrationPoints] = useState<Point[]>([]);
  const [measurements, setMeasurements] = useState<Measurement[]>([]);
  const [roomName, setRoomName] = useState('Living room');
  const [rooms, setRooms] = useState<RoomTrace[]>([]);
  const [selectedRoomId, setSelectedRoomId] = useState('');
  const [draggingVertex, setDraggingVertex] = useState<{ roomId: string; index: number } | null>(null);
  const [aiRoomProposals, setAiRoomProposals] = useState<RoomTrace[]>([]);
  const [aiRoomWarnings, setAiRoomWarnings] = useState<string[]>([]);
  const [aiRoomBusy, setAiRoomBusy] = useState(false);
  const [roomPoints, setRoomPoints] = useState<Point[]>([]);
  const [entryRoomId, setEntryRoomId] = useState('');
  const [property, setProperty] = useState<any | null>(null);
  const [transform, setTransform] = useState<any | null>(null);
  const [selectedWallId, setSelectedWallId] = useState('');
  const [openingType, setOpeningType] = useState<'door' | 'window'>('door');
  const [openingPoints, setOpeningPoints] = useState<Point[]>([]);
  const [openingNumber, setOpeningNumber] = useState(1);
  const [status, setStatus] = useState('Calibrate the plan using a dimension you know from the property.');

  useImperativeHandle(ref, () => ({
    getSessionSnapshot: () => imageSize ? createPropertyTraceSession({
      schemaVersion: 1,
      imageName,
      imageSize,
      mode,
      knownLength,
      calibrationPoints,
      measurements,
      roomName,
      rooms,
      selectedRoomId,
      roomPoints,
      entryRoomId,
      transform,
      selectedWallId,
      openingType,
      openingPoints,
      openingNumber
    }) : null
  }), [imageName, imageSize, mode, knownLength, calibrationPoints, measurements, roomName, rooms, selectedRoomId, roomPoints, entryRoomId, transform, selectedWallId, openingType, openingPoints, openingNumber]);

  useEffect(() => {
    setImageSize(null);
    setMode('calibrate');
    setCalibrationPoints([]);
    setMeasurements([]);
    setRooms([]);
    setSelectedRoomId('');
    setDraggingVertex(null);
    setAiRoomProposals([]);
    setAiRoomWarnings([]);
    setAiRoomBusy(false);
    setRoomPoints([]);
    setProperty(null);
    setTransform(null);
    setSelectedWallId('');
    setOpeningPoints([]);
    onPropertyChange(null);
    setStatus('Floor plan loaded locally. Calibrate it using a known real-world dimension.');
    return () => { aiRequestRef.current?.abort(); aiRequestRef.current = null; };
  }, [imageUrl, onPropertyChange]);

  useEffect(() => {
    if (!imageSize || !restoreSession || appliedRestoreRef.current === restoreSession) return;
    appliedRestoreRef.current = restoreSession;
    try {
      const saved = createPropertyTraceSession(restoreSession);
      if (!saved) return;
      if (saved.imageSize && (saved.imageSize.width !== imageSize.width || saved.imageSize.height !== imageSize.height)) {
        throw new Error('Saved trace session image dimensions do not match the restored floor-plan file.');
      }
      setMode(saved.mode);
      setKnownLength(saved.knownLength);
      setCalibrationPoints(saved.calibrationPoints as Point[]);
      setMeasurements(saved.measurements as Measurement[]);
      setRoomName(saved.roomName);
      setRooms(saved.rooms as RoomTrace[]);
      setSelectedRoomId(saved.selectedRoomId);
      setRoomPoints(saved.roomPoints as Point[]);
      setEntryRoomId(saved.entryRoomId);
      setTransform(saved.transform);
      setProperty(restoredPropertyDraft ?? null);
      setSelectedWallId(saved.selectedWallId);
      setOpeningType(saved.openingType);
      setOpeningPoints(saved.openingPoints as Point[]);
      setOpeningNumber(saved.openingNumber);
      onPropertyChange(restoredPropertyDraft ?? null);
      setStatus('Saved floor-plan tracing session restored. Continue editing from the previous calibration and room annotations.');
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Could not restore floor-plan tracing session.');
    }
  }, [imageSize, restoreSession, restoredPropertyDraft, onPropertyChange]);

  useEffect(() => {
    if (!imageSize || !onSessionChange) return;
    if (restoreSession && appliedRestoreRef.current !== restoreSession) return;
    try {
      onSessionChange(createPropertyTraceSession({
        schemaVersion: 1,
        imageName,
        imageSize,
        mode,
        knownLength,
        calibrationPoints,
        measurements,
        roomName,
        rooms,
        selectedRoomId,
        roomPoints,
        entryRoomId,
        transform,
        selectedWallId,
        openingType,
        openingPoints,
        openingNumber
      }));
    } catch {
      // Invalid intermediate edits are not written into a portable project snapshot.
    }
  }, [imageName, imageSize, mode, knownLength, calibrationPoints, measurements, roomName, rooms, selectedRoomId, roomPoints, entryRoomId, transform, selectedWallId, openingType, openingPoints, openingNumber, onSessionChange, restoreSession]);

  async function suggestRoomsWithLocalAI() {
    if (!imageSize || aiRoomBusy) return;
    const controller = new AbortController();
    aiRequestRef.current?.abort();
    aiRequestRef.current = controller;
    setAiRoomBusy(true);
    setAiRoomWarnings([]);
    setStatus('Preparing the floor-plan image for local Gemma 3 analysis…');
    try {
      const imageResponse = await fetch(imageUrl, { signal: controller.signal });
      if (!imageResponse.ok) throw new Error('Could not read the selected floor-plan image locally.');
      const blob = await imageResponse.blob();
      if (!['image/png', 'image/jpeg', 'image/webp'].includes(blob.type)) throw new Error('Local AI analysis supports PNG, JPEG and WebP floor plans only.');
      if (blob.size > 6 * 1024 * 1024) throw new Error('Floor-plan image exceeds the 6 MB local vision limit.');
      const encoded = bytesToBase64(new Uint8Array(await blob.arrayBuffer()));
      const response = await fetch('/api/property/draft', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ image_base64: encoded, image_type: blob.type, image_name: imageName, model: 'gemma3:4b' }),
        signal: controller.signal
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Local vision analysis failed.');
      if (data.schemaVersion !== 1 || !Array.isArray(data.rooms) || !data.rooms.length) throw new Error('Local vision model returned no usable room proposals.');
      const proposals: RoomTrace[] = data.rooms.map((room: any, index: number) => ({
        id: `proposal-${index + 1}`,
        name: String(room.name || `Room ${index + 1}`).slice(0, 64),
        pixelBoundary: room.polygon.map((point: number[]) => [point[0] * imageSize.width, point[1] * imageSize.height] as Point)
      }));
      setAiRoomProposals(proposals);
      setAiRoomWarnings(Array.isArray(data.warnings) ? data.warnings.filter((warning: unknown): warning is string => typeof warning === 'string') : []);
      setMode('rooms');
      setStatus(`Local Gemma 3 suggested ${proposals.length} room outline(s). Review the amber overlays before accepting them.`);
    } catch (error) {
      if (!controller.signal.aborted) setStatus(error instanceof Error ? error.message : 'Could not analyse this floor plan with local AI.');
    } finally {
      if (aiRequestRef.current === controller) {
        aiRequestRef.current = null;
        setAiRoomBusy(false);
      }
    }
  }

  function acceptAIRoomProposals() {
    if (!aiRoomProposals.length) return;
    const acceptedRooms = aiRoomProposals.map((room, index) => ({ ...room, id: `room-${rooms.length + index + 1}` }));
    setRooms(current => [...current, ...acceptedRooms]);
    setEntryRoomId(current => current || acceptedRooms[0]?.id || rooms[0]?.id || '');
    setSelectedRoomId(acceptedRooms[0]?.id ?? '');
    setRoomPoints([]);
    setProperty(null);
    setTransform(null);
    onPropertyChange(null);
    setAiRoomProposals([]);
    setMode('rooms');
    setStatus('Added AI room outlines to the room list. Select a room and drag its amber vertex handles to correct boundaries, then calibrate and trace doors/windows manually.');
  }

  function discardAIRoomProposals() {
    setAiRoomProposals([]);
    setAiRoomWarnings([]);
    setStatus('AI room suggestions discarded. Existing manual room traces were not changed.');
  }

  function imagePoint(event: React.MouseEvent<SVGSVGElement> | React.PointerEvent<SVGSVGElement>): Point | null {
    const svg = svgRef.current;
    const matrix = svg?.getScreenCTM();
    if (!svg || !matrix) return null;
    const point = svg.createSVGPoint();
    point.x = event.clientX;
    point.y = event.clientY;
    const local = point.matrixTransform(matrix.inverse());
    // The SVG can letterbox the source image to preserve its aspect ratio.
    // Ignore clicks in the viewer margin instead of recording impossible plan coordinates.
    const imagePoint: Point = [local.x, local.y];
    if (!isPlanImagePointWithinBounds(imagePoint, imageSize)) return null;
    return imagePoint;
  }

  function handleImageClick(event: React.MouseEvent<SVGSVGElement>) {
    if (!imageSize) return;
    const point = imagePoint(event);
    if (!point) return;
    if (mode === 'calibrate') {
      setCalibrationPoints(current => current.length >= 2 ? [point] : [...current, point]);
      return;
    }
    if (mode === 'rooms') {
      if (property) { setProperty(null); setTransform(null); onPropertyChange(null); }
      setRoomPoints(current => [...current, point]);
      return;
    }
    if (!selectedWallId) {
      setStatus('Select a wall before tracing a door or window span.');
      return;
    }
    setOpeningPoints(current => current.length >= 2 ? [point] : [...current, point]);
  }

  function addMeasurement() {
    try {
      if (calibrationPoints.length !== 2) throw new Error('Click two endpoints on a known dimension first.');
      const measurement = createPlanMeasurement(calibrationPoints[0], calibrationPoints[1], Number(knownLength)) as Measurement;
      const next = [...measurements, measurement];
      setMeasurements(next);
      setProperty(null);
      setTransform(null);
      onPropertyChange(null);
      setCalibrationPoints([]);
      // Publish the measurement snapshot in the same interaction so an immediate project save
      // cannot race the passive React effect that normally mirrors editor state to the parent.
      onSessionChange?.(createPropertyTraceSession({
        schemaVersion: 1,
        imageName,
        imageSize,
        mode,
        knownLength,
        calibrationPoints: [],
        measurements: next,
        roomName,
        rooms,
        selectedRoomId,
        roomPoints,
        entryRoomId,
        transform,
        selectedWallId,
        openingType,
        openingPoints,
        openingNumber
      }));
      setStatus(`Added scale observation: ${measurement.pixelDistance.toFixed(1)} pixels = ${measurement.knownLengthMeters} metres.`);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Could not add the scale observation.');
    }
  }

  function closeRoom() {
    try {
      if (!imageSize) throw new Error('Wait for the floor-plan image to finish loading.');
      const boundary = validateRoomTrace(roomPoints, imageSize) as Point[];
      const id = `room-${rooms.length + 1}`;
      const room = { id, name: roomName.trim() || id, pixelBoundary: boundary };
      const next = [...rooms, room];
      setRooms(next);
      setSelectedRoomId(id);
      if (!entryRoomId) setEntryRoomId(id);
      setRoomPoints([]);
      setRoomName(`Room ${next.length + 1}`);
      setProperty(null);
      setTransform(null);
      onPropertyChange(null);
      setStatus(`Saved ${room.name}. Trace the next room or build the property draft.`);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Room outline is invalid.');
    }
  }

  function buildDraft() {
    try {
      const result = buildPropertyFromTracedPlan({
        imageSize,
        rooms,
        measurements,
        entryRoomId: entryRoomId || rooms[0]?.id,
        name: imageName.replace(/\.[^.]+$/, '') || 'Traced property'
      });
      setProperty(result.property);
      setTransform(result.transform);
      onPropertyChange(result.property);
      setMode('openings');
      const firstInterior = result.property.walls.find((wall: any) => wall.roomIds.length === 2);
      const nextSelectedWallId = firstInterior?.id ?? result.property.walls[0]?.id ?? '';
      setSelectedWallId(nextSelectedWallId);
      // Building the draft is a natural save boundary: publish the complete, validated
      // tracing snapshot here as well as from the individual measurement interaction.
      onSessionChange?.(createPropertyTraceSession({
        schemaVersion: 1,
        imageName,
        imageSize,
        mode: 'openings',
        knownLength,
        calibrationPoints,
        measurements,
        roomName,
        rooms,
        selectedRoomId,
        roomPoints,
        entryRoomId: entryRoomId || rooms[0]?.id || '',
        transform: result.transform,
        selectedWallId: nextSelectedWallId,
        openingType,
        openingPoints,
        openingNumber
      }));
      setStatus(`Built a ${result.property.rooms.length}-room draft at ${result.scale.pixelsPerMeter.toFixed(2)} px/m. Trace doors/windows on the wall overlay to make rooms traversable.`);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Could not build a property draft.');
    }
  }

  function addOpening() {
    try {
      if (!property || !transform || !selectedWallId || openingPoints.length !== 2) {
        throw new Error('Select a host wall and click two endpoints for the opening.');
      }
      const annotation = {
        id: `opening-${openingNumber}`,
        type: openingType,
        wallId: selectedWallId,
        pixelStart: openingPoints[0],
        pixelEnd: openingPoints[1],
        evidenceStatus: 'observed'
      };
      const result = applyPlanOpeningAnnotations(property, [annotation], transform);
      setProperty(result.property);
      onPropertyChange(result.property);
      setOpeningNumber(value => value + 1);
      setOpeningPoints([]);
      setStatus(`Added ${openingType} to ${selectedWallId}. The property preview has been updated.`);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Could not add the opening.');
    }
  }

  function resetTrace() {
    aiRequestRef.current?.abort();
    aiRequestRef.current = null;
    setAiRoomBusy(false);
    setMode('calibrate');
    setCalibrationPoints([]);
    setMeasurements([]);
    setRooms([]);
    setSelectedRoomId('');
    setDraggingVertex(null);
    setAiRoomProposals([]);
    setAiRoomWarnings([]);
    setRoomPoints([]);
    setEntryRoomId('');
    setProperty(null);
    setTransform(null);
    setSelectedWallId('');
    setOpeningPoints([]);
    setOpeningNumber(1);
    onPropertyChange(null);
    setStatus('Trace cleared. Start with a known-dimension calibration.');
  }

  const wallLines = useMemo(() => {
    if (!property || !transform) return [];
    return property.walls.map((wall: any) => ({
      id: wall.id,
      roomIds: wall.roomIds ?? [],
      start: mapWorldPointToPlan(wall.start, transform),
      end: mapWorldPointToPlan(wall.end, transform)
    }));
  }, [property, transform]);

  const openingLines = useMemo(() => {
    if (!property || !transform) return [];
    return property.walls.flatMap((wall: any) => {
      const dx = wall.end[0] - wall.start[0], dz = wall.end[1] - wall.start[1];
      const length = Math.hypot(dx, dz);
      return (wall.openings ?? []).map((opening: any) => {
        const a = opening.offset / length, b = (opening.offset + opening.width) / length;
        return {
          id: opening.id,
          type: opening.type,
          start: mapWorldPointToPlan([wall.start[0] + dx * a, wall.start[1] + dz * a], transform),
          end: mapWorldPointToPlan([wall.start[0] + dx * b, wall.start[1] + dz * b], transform)
        };
      });
    });
  }, [property, transform]);

  return (
    <section className="plan-trace-editor">
      <div className="plan-trace-heading">
        <div><h2>Floor-plan reconstruction workspace</h2><p>Trace room boundaries locally or request experimental room suggestions from Gemma 3 running on this computer. Scale must come from a dimension you know.</p></div>
        <button className="secondary small" onClick={resetTrace}>Reset trace</button>
      </div>
      <div className="plan-trace-modes">
        <button className={mode === 'calibrate' ? 'active' : ''} onClick={() => setMode('calibrate')}>1 · Calibrate</button>
        <button className={mode === 'rooms' ? 'active' : ''} onClick={() => setMode('rooms')}>2 · Trace rooms</button>
        <button className={mode === 'openings' ? 'active' : ''} disabled={!property} onClick={() => setMode('openings')}>3 · Doors / windows</button>
      </div>
      <div className="ai-plan-controls">
        <button className="secondary" onClick={suggestRoomsWithLocalAI} disabled={!imageSize || aiRoomBusy}>{aiRoomBusy ? 'Analysing locally…' : 'Suggest rooms with local AI · Gemma 3'}</button>
        {aiRoomProposals.length > 0 && <>
          <span>{aiRoomProposals.length} amber room suggestion(s) · review before use</span>
          <button onClick={acceptAIRoomProposals}>Add room suggestions</button>
          <button className="secondary" onClick={discardAIRoomProposals}>Discard suggestions</button>
        </>}
      </div>
      {aiRoomWarnings.length > 0 && <ul className="ai-plan-warnings">{aiRoomWarnings.map((warning, index) => <li key={index}>{warning}</li>)}</ul>}
      {!imageSize ? <div className="plan-trace-loading"><img src={imageUrl} alt={imageName} onLoad={event => setImageSize({ width: event.currentTarget.naturalWidth, height: event.currentTarget.naturalHeight })} />Loading floor-plan dimensions…</div> : (
        <svg
          ref={svgRef}
          className="plan-trace-stage"
          viewBox={`0 0 ${imageSize.width} ${imageSize.height}`}
          onClick={handleImageClick}
          onPointerMove={event => {
            if (!draggingVertex) return;
            const point = imagePoint(event);
            if (!point) return;
            const bounded: Point = [
              Math.max(0, Math.min(imageSize.width, point[0])),
              Math.max(0, Math.min(imageSize.height, point[1]))
            ];
            setRooms(current => current.map(room => room.id === draggingVertex.roomId
              ? { ...room, pixelBoundary: room.pixelBoundary.map((vertex, index) => index === draggingVertex.index ? bounded : vertex) }
              : room));
          }}
          onPointerUp={() => setDraggingVertex(null)}
          onPointerCancel={() => setDraggingVertex(null)}
          role="img"
          aria-label="Floor plan with room and opening tracing overlay"
        >
          <image href={imageUrl} x="0" y="0" width={imageSize.width} height={imageSize.height} />
          {aiRoomProposals.map((room) => <g key={room.id} pointerEvents="none">
            <polygon points={room.pixelBoundary.map(point => point.join(',')).join(' ')} fill="#ffce61" fillOpacity="0.12" stroke="#ffce61" strokeWidth={Math.max(2, imageSize.width / 420)} strokeDasharray="10 6" />
            <text x={room.pixelBoundary.reduce((sum, point) => sum + point[0], 0) / room.pixelBoundary.length} y={room.pixelBoundary.reduce((sum, point) => sum + point[1], 0) / room.pixelBoundary.length} fill="#6b4210" fontSize={Math.max(12, imageSize.width / 65)} textAnchor="middle">AI: {room.name}</text>
          </g>)}
          {rooms.map((room) => <g key={room.id}>
            <polygon
              points={room.pixelBoundary.map(point => point.join(',')).join(' ')}
              fill="#55c9d8"
              fillOpacity="0.16"
              stroke={selectedRoomId === room.id ? '#ffce61' : '#58d6e6'}
              strokeWidth={Math.max(2, imageSize.width / 500)}
              onClick={event => { event.stopPropagation(); setSelectedRoomId(room.id); }}
            />
            <text x={room.pixelBoundary.reduce((sum, point) => sum + point[0], 0) / room.pixelBoundary.length} y={room.pixelBoundary.reduce((sum, point) => sum + point[1], 0) / room.pixelBoundary.length} fill="#0a202b" fontSize={Math.max(12, imageSize.width / 65)} textAnchor="middle" pointerEvents="none">{room.name}</text>
            {selectedRoomId === room.id && room.pixelBoundary.map((point, index) => <circle
              key={index}
              className="room-vertex-handle"
              cx={point[0]}
              cy={point[1]}
              r={Math.max(4, imageSize.width / 100)}
              fill="#ffce61"
              stroke="#1b2630"
              strokeWidth={Math.max(1, imageSize.width / 600)}
              onPointerDown={event => {
                event.stopPropagation();
                setSelectedRoomId(room.id);
                setDraggingVertex({ roomId: room.id, index });
                setProperty(null);
                setTransform(null);
                onPropertyChange(null);
                event.currentTarget.setPointerCapture(event.pointerId);
              }}
              onClick={event => event.stopPropagation()}
            />)}
          </g>)}
          {roomPoints.length > 0 && <g pointerEvents="none"><polyline points={roomPoints.map(point => point.join(',')).join(' ')} fill="none" stroke="#ffce61" strokeWidth={Math.max(2, imageSize.width / 500)} />{roomPoints.map((point, index) => <circle key={index} cx={point[0]} cy={point[1]} r={Math.max(3, imageSize.width / 180)} fill="#ffce61" />)}</g>}
          {calibrationPoints.length > 0 && <g pointerEvents="none"><polyline points={calibrationPoints.map(point => point.join(',')).join(' ')} fill="none" stroke="#ffce61" strokeWidth={Math.max(2, imageSize.width / 500)} strokeDasharray="8 5" />{calibrationPoints.map((point, index) => <circle key={index} cx={point[0]} cy={point[1]} r={Math.max(4, imageSize.width / 150)} fill="#ffce61" />)}</g>}
          {wallLines.map((wall: any) => <g key={wall.id}>
            <line x1={wall.start[0]} y1={wall.start[1]} x2={wall.end[0]} y2={wall.end[1]} stroke={selectedWallId === wall.id ? '#ffce61' : '#2f9bba'} strokeWidth={selectedWallId === wall.id ? 5 : 2} onClick={event => { event.stopPropagation(); setSelectedWallId(wall.id); }} />
            <title>{wall.id} · {wall.roomIds.join(' / ') || 'exterior'}</title>
          </g>)}
          {openingLines.map((opening: any) => <line key={opening.id} x1={opening.start[0]} y1={opening.start[1]} x2={opening.end[0]} y2={opening.end[1]} stroke={opening.type === 'door' ? '#37c978' : '#73bde8'} strokeWidth={Math.max(4, imageSize.width / 130)} pointerEvents="none" />)}
          {openingPoints.length > 0 && <polyline points={openingPoints.map(point => point.join(',')).join(' ')} fill="none" stroke="#ff8b54" strokeWidth={Math.max(3, imageSize.width / 400)} strokeDasharray="6 4" pointerEvents="none" />}
        </svg>
      )}
      <div className="plan-trace-controls">
        {mode === 'calibrate' && <>
          <label>Known real length (metres)<input type="number" min="0.01" step="0.01" value={knownLength} onChange={event => setKnownLength(event.target.value)} /></label>
          <button onClick={addMeasurement} disabled={calibrationPoints.length !== 2}>Add scale measurement</button>
          <span>{measurements.length} scale observation(s) recorded</span>
        </>}
        {mode === 'rooms' && <>
          <label>Room name<input value={roomName} onChange={event => setRoomName(event.target.value)} /></label>
          {rooms.length > 0 && <label>Entry room<select value={entryRoomId} onChange={event => { setEntryRoomId(event.target.value); setProperty(null); setTransform(null); onPropertyChange(null); }}>{rooms.map(room => <option key={room.id} value={room.id}>{room.name}</option>)}</select></label>}
          <button onClick={() => setRoomPoints(points => points.slice(0, -1))} disabled={!roomPoints.length}>Undo point</button>
          <button onClick={closeRoom} disabled={roomPoints.length < 3}>Close room</button>
          <span>{rooms.length} room(s) traced</span>
        </>}
        {mode === 'openings' && <>
          <label>Host wall<select value={selectedWallId} onChange={event => setSelectedWallId(event.target.value)}>{wallLines.map((wall: any) => <option key={wall.id} value={wall.id}>{wall.id} · {wall.roomIds.join(' / ') || 'exterior'}</option>)}</select></label>
          <label>Opening type<select value={openingType} onChange={event => setOpeningType(event.target.value as 'door' | 'window')}><option value="door">Door</option><option value="window">Window</option></select></label>
          <button onClick={() => setOpeningPoints(points => points.slice(0, -1))} disabled={!openingPoints.length}>Undo point</button>
          <button onClick={addOpening} disabled={openingPoints.length !== 2}>Add opening</button>
          <span>{property?.walls.reduce((sum: number, wall: any) => sum + (wall.openings?.length ?? 0), 0) ?? 0} opening(s)</span>
        </>}
        {mode !== 'openings' && rooms.length > 0 && measurements.length > 0 && <button onClick={buildDraft}>Build 3D property draft</button>}
      </div>
      {rooms.length > 0 && <div className="plan-trace-room-list">
        <b>Rooms:</b>
        {rooms.map(room => <button key={room.id} className={selectedRoomId === room.id ? 'active' : ''} onClick={() => setSelectedRoomId(room.id)}>{room.name}</button>)}
        <span>Select a room; drag its amber vertices to refine the outline.</span>
      </div>}
      <p className="plan-trace-status" role="status">{status}</p>
      <p className="muted">Manual tracing stays in this browser session. If requested, the selected image is sent only to the local Ollama service on this computer for room-outline suggestions; no cloud model is called. AI outlines require review and acceptance. Wall height/thickness are defaults, door/window spans remain manual, and a floor plan does not reveal unseen surfaces or materials.</p>
    </section>
  );
});
