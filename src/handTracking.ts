// Opt-in MediaPipe hand tracking. The camera is only opened when start() is
// called from an explicit user action; frames are processed locally and never
// leave the device. Landmarks are passed to a callback as plain {x,y,z} arrays.
import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision';

export type Landmark = { x: number; y: number; z: number };
export type GestureEventHandler = (landmarks: Landmark[] | null) => void;

const WASM_URL = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.18/wasm';
const MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';

export interface HandTracker {
  start(onLandmarks: GestureEventHandler): Promise<void>;
  stop(): void;
}

export function createHandTracker(): HandTracker {
  let stream: MediaStream | null = null;
  let video: HTMLVideoElement | null = null;
  let landmarker: HandLandmarker | null = null;
  let raf = 0;
  let lastVideoTime = -1;
  let running = false;

  async function start(onLandmarks: GestureEventHandler): Promise<void> {
    if (running) return;
    running = true;

    const vision = await FilesetResolver.forVisionTasks(WASM_URL);
    landmarker = await HandLandmarker.createFromOptions(vision, {
      baseOptions: { modelAssetPath: MODEL_URL, delegate: 'GPU' },
      runningMode: 'VIDEO',
      numHands: 1,
    });

    stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
      audio: false,
    });
    video = document.createElement('video');
    video.playsInline = true;
    video.muted = true;
    video.srcObject = stream;
    await video.play();

    const loop = () => {
      if (!running || !video || !landmarker) return;
      raf = requestAnimationFrame(loop);
      if (video.currentTime !== lastVideoTime && video.readyState >= 2) {
        lastVideoTime = video.currentTime;
        try {
          const result = landmarker.detectForVideo(video, performance.now());
          const hand = result.landmarks?.[0];
          onLandmarks(hand ? hand.map((p) => ({ x: p.x, y: p.y, z: p.z ?? 0 })) : null);
        } catch {
          onLandmarks(null);
        }
      }
    };
    loop();
  }

  function stop(): void {
    running = false;
    cancelAnimationFrame(raf);
    stream?.getTracks().forEach((t) => t.stop());
    stream = null;
    if (video) { video.srcObject = null; video = null; }
    landmarker?.close();
    landmarker = null;
    lastVideoTime = -1;
  }

  return { start, stop };
}
