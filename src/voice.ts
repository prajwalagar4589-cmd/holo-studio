export type MicrophoneMonitor = { stop(): void };

/** Enumerate audio inputs after browser permission has been granted. */
export async function listAudioInputs(): Promise<MediaDeviceInfo[]> {
  if (!navigator.mediaDevices?.enumerateDevices) return [];
  try {
    return (await navigator.mediaDevices.enumerateDevices()).filter(device => device.kind === 'audioinput');
  } catch {
    return [];
  }
}

/**
 * Open a microphone only after an explicit user action and report a local input
 * level. No audio is recorded, transcribed, stored or transmitted by this meter.
 */
export async function createMicrophoneMonitor(
  deviceId: string | undefined,
  onLevel: (level: number) => void
): Promise<MicrophoneMonitor> {
  if (!navigator.mediaDevices?.getUserMedia) throw new Error('Microphone access is unavailable in this browser or context');
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: deviceId ? { deviceId: { exact: deviceId } } : true,
    video: false
  });
  let context: AudioContext | null = null;
  let frame = 0;
  let lastPublish = 0;
  let stopped = false;
  try {
    const AudioContextConstructor = window.AudioContext;
    if (!AudioContextConstructor) throw new Error('Web Audio is unavailable in this browser');
    context = new AudioContextConstructor();
    const source = context.createMediaStreamSource(stream);
    const analyser = context.createAnalyser();
    analyser.fftSize = 256;
    source.connect(analyser);
    const samples = new Uint8Array(analyser.fftSize);
    const sample = () => {
      if (stopped || !context) return;
      analyser.getByteTimeDomainData(samples);
      let energy = 0;
      for (const value of samples) {
        const normalized = (value - 128) / 128;
        energy += normalized * normalized;
      }
      const now = performance.now();
      if (now - lastPublish >= 80) {
        onLevel(Math.min(1, Math.sqrt(energy / samples.length) * 3));
        lastPublish = now;
      }
      frame = requestAnimationFrame(sample);
    };
    await context.resume();
    sample();
    return {
      stop() {
        if (stopped) return;
        stopped = true;
        cancelAnimationFrame(frame);
        stream.getTracks().forEach(track => track.stop());
        source.disconnect();
        analyser.disconnect();
        void context?.close();
        context = null;
        onLevel(0);
      }
    };
  } catch (error) {
    stream.getTracks().forEach(track => track.stop());
    if (context) void context.close();
    throw error;
  }
}

/** Speak a short status response through the operating system's default output device. */
export function speakText(text: string): boolean {
  if (typeof window === 'undefined' || !('speechSynthesis' in window) || typeof SpeechSynthesisUtterance === 'undefined') return false;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text.slice(0, 240));
  utterance.lang = navigator.language || 'en-US';
  utterance.rate = 1;
  window.speechSynthesis.speak(utterance);
  return true;
}
