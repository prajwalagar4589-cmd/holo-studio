// Opt-in local MediaPipe tracking. Frames remain in the browser and are never uploaded.
import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision';
import { createAsyncSessionGate } from './asyncSession.mjs';

export type Landmark = { x: number; y: number; z: number };
export type GestureEventHandler = (landmarks: Landmark[] | null, secondaryLandmarks?: Landmark[] | null) => void;

const WASM_URL = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.18/wasm';
const MODEL_URL = 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';

export interface HandTracker {
  start(onLandmarks: GestureEventHandler, onStreamReady?: (stream: MediaStream) => void, onStreamEnded?: () => void): Promise<void>;
  stop(): void;
}

export async function listCameraInputs(): Promise<MediaDeviceInfo[]> {
  if (!navigator.mediaDevices?.enumerateDevices) return [];
  try {
    return (await navigator.mediaDevices.enumerateDevices()).filter(device => device.kind === 'videoinput');
  } catch {
    return [];
  }
}

/** Create a tracker bound to an optional user-selected camera, e.g. a shirt-mounted USB camera. */
export function createHandTracker(deviceId?: string, numHands: 1 | 2 = 1): HandTracker {
  let stream: MediaStream | null = null;
  let video: HTMLVideoElement | null = null;
  let landmarker: HandLandmarker | null = null;
  let raf = 0;
  let lastVideoTime = -1;
  let running = false;
  const sessions = createAsyncSessionGate();
  let onVisibilityChange: (() => void) | null = null;
  let onTrackEnded: (() => void) | null = null;

  function stop(): void {
    running = false;
    sessions.invalidate();
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    if (onVisibilityChange) document.removeEventListener('visibilitychange', onVisibilityChange);
    if (onTrackEnded && stream) stream.getVideoTracks().forEach(track => track.removeEventListener('ended', onTrackEnded!));
    onVisibilityChange = null;
    onTrackEnded = null;
    stream?.getTracks().forEach(track => track.stop());
    stream = null;
    video?.pause();
    if (video) video.srcObject = null;
    video = null;
    landmarker?.close();
    landmarker = null;
  }

  async function start(onLandmarks: GestureEventHandler, onStreamReady?: (stream: MediaStream) => void, onStreamEnded?: () => void): Promise<void> {
    if (running) return;
    if (!navigator.mediaDevices?.getUserMedia) throw new Error('Camera access is unavailable in this browser or context');
    running = true;
    const session = sessions.begin();
    const isCurrent = () => running && sessions.isCurrent(session);
    let pendingStream: MediaStream | null = null;
    let pendingVideo: HTMLVideoElement | null = null;
    let pendingLandmarker: HandLandmarker | null = null;

    const disposePending = () => {
      pendingStream?.getTracks().forEach(track => track.stop());
      pendingStream = null;
      pendingVideo?.pause();
      if (pendingVideo) pendingVideo.srcObject = null;
      pendingVideo = null;
      pendingLandmarker?.close();
      pendingLandmarker = null;
    };

    try {
      const vision = await FilesetResolver.forVisionTasks(WASM_URL);
      if (!isCurrent()) return;

      const options = {
        baseOptions: { modelAssetPath: MODEL_URL, delegate: 'GPU' as const },
        runningMode: 'VIDEO' as const,
        numHands
      };
      try {
        pendingLandmarker = await HandLandmarker.createFromOptions(vision, options);
      } catch {
        // CPU fallback keeps the feature usable on laptops without a compatible WebGL delegate.
        if (!isCurrent()) return;
        pendingLandmarker = await HandLandmarker.createFromOptions(vision, {
          ...options,
          baseOptions: { modelAssetPath: MODEL_URL, delegate: 'CPU' }
        });
      }
      if (!isCurrent()) return;

      const videoConstraints: MediaTrackConstraints = {
        width: { ideal: 640 },
        height: { ideal: 480 },
        frameRate: { ideal: 30, max: 30 },
        ...(deviceId ? { deviceId: { exact: deviceId } } : {})
      };
      pendingStream = await navigator.mediaDevices.getUserMedia({ video: videoConstraints, audio: false });
      if (!isCurrent()) return;

      pendingVideo = document.createElement('video');
      pendingVideo.playsInline = true;
      pendingVideo.muted = true;
      pendingVideo.autoplay = true;
      pendingVideo.srcObject = pendingStream;
      await pendingVideo.play();
      if (!isCurrent()) return;

      stream = pendingStream;
      video = pendingVideo;
      landmarker = pendingLandmarker;
      pendingStream = null;
      pendingVideo = null;
      pendingLandmarker = null;
      onStreamReady?.(stream);

      const loop = () => {
        if (!isCurrent() || !video || !landmarker) return;
        raf = requestAnimationFrame(loop);
        if (document.hidden || video.currentTime === lastVideoTime || video.readyState < 2) return;
        lastVideoTime = video.currentTime;
        try {
          const result = landmarker.detectForVideo(video, performance.now());
          const hands = (result.landmarks ?? []).slice(0, numHands).map(hand =>
            hand.map(point => ({ x: point.x, y: point.y, z: point.z ?? 0 }))
          );
          onLandmarks(hands[0] ?? null, hands[1] ?? null);
        } catch {
          onLandmarks(null, null);
        }
      };

      onVisibilityChange = () => {
        if (document.hidden) {
          if (raf) cancelAnimationFrame(raf);
          raf = 0;
          onLandmarks(null, null);
        } else if (isCurrent() && !raf) {
          raf = requestAnimationFrame(loop);
        }
      };
      onTrackEnded = () => {
        if (isCurrent()) {
          onLandmarks(null, null);
          stop();
          onStreamEnded?.();
        }
      };
      document.addEventListener('visibilitychange', onVisibilityChange);
      stream.getVideoTracks().forEach(track => track.addEventListener('ended', onTrackEnded!, { once: true }));
      raf = requestAnimationFrame(loop);
    } catch (error) {
      disposePending();
      if (!isCurrent()) return;
      stop();
      throw error;
    } finally {
      // If stop() was called while an awaited browser/model operation was pending,
      // release any resource that arrived after cancellation.
      if (!isCurrent()) disposePending();
    }
  }

  return { start, stop };
}
