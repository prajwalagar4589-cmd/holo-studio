type RecognitionResultLike = { 0: { transcript: string }; isFinal?: boolean };
type RecognitionEventLike = { resultIndex: number; results: ArrayLike<RecognitionResultLike> };
type RecognitionLike = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onresult: ((event: RecognitionEventLike) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
};
type RecognitionConstructor = new () => RecognitionLike;
type VoiceWindow = Window & {
  SpeechRecognition?: RecognitionConstructor;
  webkitSpeechRecognition?: RecognitionConstructor;
};

export type DictationSession = { stop(): void; abort(): void };

/** Start one user-initiated dictation session. No always-on microphone or background recording. */
export function startSpeechDictation(
  onText: (text: string) => void,
  onState: (state: 'listening' | 'idle' | 'error', detail?: string) => void
): DictationSession {
  if (typeof window === 'undefined') throw new Error('Voice input requires a browser');
  const host = window as VoiceWindow;
  const Constructor = host.SpeechRecognition ?? host.webkitSpeechRecognition;
  if (!Constructor) throw new Error('This browser does not support speech recognition. Type the prompt instead.');
  const recognition = new Constructor();
  recognition.lang = navigator.language || 'en-US';
  recognition.interimResults = true;
  recognition.continuous = false;
  recognition.maxAlternatives = 1;
  recognition.onresult = (event) => {
    const transcript = Array.from({ length: event.results.length }, (_, index) => event.results[index]?.[0]?.transcript ?? '').join(' ').trim();
    if (transcript) onText(transcript.slice(0, 1000));
  };
  recognition.onerror = (event) => onState('error', event.error || 'Microphone recognition failed');
  recognition.onend = () => onState('idle');
  recognition.start();
  onState('listening');
  return {
    stop: () => recognition.stop(),
    abort: () => recognition.abort()
  };
}

/** Speak a short status response using the operating system's current default output device. */
export function speakText(text: string): boolean {
  if (typeof window === 'undefined' || !('speechSynthesis' in window) || typeof SpeechSynthesisUtterance === 'undefined') return false;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text.slice(0, 240));
  utterance.lang = navigator.language || 'en-US';
  utterance.rate = 1;
  window.speechSynthesis.speak(utterance);
  return true;
}
