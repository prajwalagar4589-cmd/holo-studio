// Opt-in local MediaPipe tracking. Frames remain in the browser and are never uploaded.
import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision';

export type Landmark = { x: number; y: number; z: number };
export type GestureEventHandler = (landmarks: Landmark[] | null, secondaryLandmarks?: Landmark[] | null) => void;

const WASM_URL = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.18/wasm';
const MODEL_URL = 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';

export interface HandTracker {
  start(onLandmarks: GestureEventHandler, onStreamReady?: (stream: MediaStream) => void): Promise<void>;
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

  async function start(onLandmarks: GestureEventHandler, onStreamReady?: (stream: MediaStream) => void): Promise<void> {
    if (running) return;
    if (!navigator.mediaDevices?.getUserMedia) throw new Error('Camera access is unavailable in this browser or context');
    running = true;
    try {
      const vision = await FilesetResolver.forVisionTasks(WASM_URL);
      const options = {
        baseOptions: { modelAssetPath: MODEL_URL, delegate: 'GPU' as const },
        runningMode: 'VIDEO' as const,
        numHands
      };
      try {
        landmarker = await HandLandmarker.createFromOptions(vision, options);
      } catch {
        // CPU fallback keeps the feature usable on laptops without a compatible WebGL delegate.
        landmarker = await HandLandmarker.createFromOptions(vision, {
          ...options,
          baseOptions: { modelAssetPath: MODEL_URL, delegate: 'CPU' }
        });
      }

      const videoConstraints: MediaTrackConstraints = {
        width: { ideal: 640 },
        height: { ideal: 480 },
        ...(deviceId ? { deviceId: { exact: deviceId } } : {})
      };
      stream = await navigator.mediaDevices.getUserMedia({ video: videoConstraints, audio: false });
      video = document.createElement('video');
      video.playsInline = true;
      video.muted = true;
      video.autoplay = true;
      video.srcObject = stream;
      await video.play();
      onStreamReady?.(stream);

      const loop = () => {
        if (!running || !video || !landmarker) return;
        raf = requestAnimationFrame(loop);
        if (video.currentTime !== lastVideoTime && video.readyState >= 2) {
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
        }
      };
      loop();
    } catch (error) {
      running = false;
      cancelAnimationFrame(raf);
      stream?.getTracks().forEach(track => track.stop());
      stream = null;
      video?.pause();
      if (video) video.srcObject = null;
      video = null;
      landmarker?.close();
      landmarker = null;
      throw error;
    }
  }

  function stop(): void {
    running = false;
    cancelAnimationFrame(raf);
    stream?.getTracks().forEach(track => track.stop());
    stream = null;
    video?.pause();
    if (video) video.srcObject = null;
    video = null;
    landmarker?.close();
    landmarker = null;
  }

  return { start, stop };
}
