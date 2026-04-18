let activePcmContext: AudioContext | null = null;
let activeBlobAudio: HTMLAudioElement | null = null;

/**
 * Stop any active playback
 */
export function stopAllAudio() {
  if (activePcmContext) {
    activePcmContext.close();
    activePcmContext = null;
  }
  if (activeBlobAudio) {
    activeBlobAudio.pause();
    activeBlobAudio.currentTime = 0;
    activeBlobAudio = null;
  }
}

/**
 * Utility to play raw PCM audio data returned by Gemini TTS
 * Sample rate: 24000
 */
export async function playPcmAudio(base64Data: string) {
  stopAllAudio();
  
  const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)({
    sampleRate: 24000,
  });
  activePcmContext = audioContext;

  const binaryString = window.atob(base64Data);
  const bytes = new Uint8Array(binaryString.length);
  for (let i = 0; i < binaryString.length; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }

  const int16Data = new Int16Array(bytes.buffer);
  const float32Data = new Float32Array(int16Data.length);
  for (let i = 0; i < int16Data.length; i++) {
    float32Data[i] = int16Data[i] / 32768.0;
  }

  const audioBuffer = audioContext.createBuffer(1, float32Data.length, 24000);
  audioBuffer.getChannelData(0).set(float32Data);

  const source = audioContext.createBufferSource();
  source.buffer = audioBuffer;
  source.connect(audioContext.destination);
  source.start();

  return new Promise<void>((resolve) => {
    source.onended = () => {
      audioContext.close();
      if (activePcmContext === audioContext) activePcmContext = null;
      resolve();
    };
  });
}

/**
 * Utility to play a Blob (e.g. MP3 from ElevenLabs)
 */
export async function playBlobAudio(blob: Blob) {
  stopAllAudio();

  const url = URL.createObjectURL(blob);
  const audio = new Audio(url);
  activeBlobAudio = audio;
  
  return new Promise<void>((resolve, reject) => {
    audio.onended = () => {
      URL.revokeObjectURL(url);
      if (activeBlobAudio === audio) activeBlobAudio = null;
      resolve();
    };
    audio.onerror = (e) => {
      URL.revokeObjectURL(url);
      if (activeBlobAudio === audio) activeBlobAudio = null;
      reject(e);
    };
    audio.play().catch(reject);
  });
}

/**
 * Converts PCM base64 to a playable WAV Blob
 */
export function pcmToWav(base64Data: string): Blob {
  const binaryString = window.atob(base64Data);
  const length = binaryString.length;
  const buffer = new ArrayBuffer(44 + length);
  const view = new DataView(buffer);

  // RIFF identifier
  writeString(view, 0, 'RIFF');
  // RIFF chunk length
  view.setUint32(4, 36 + length, true);
  // RIFF type
  writeString(view, 8, 'WAVE');
  // format chunk identifier
  writeString(view, 12, 'fmt ');
  // format chunk length
  view.setUint32(16, 16, true);
  // sample format (1 is PCM)
  view.setUint16(20, 1, true);
  // channel count
  view.setUint16(22, 1, true);
  // sample rate
  view.setUint32(24, 24000, true);
  // byte rate (sample rate * block align)
  view.setUint32(28, 24000 * 2, true);
  // block align (channel count * bytes per sample)
  view.setUint16(32, 2, true);
  // bits per sample
  view.setUint16(34, 16, true);
  // data chunk identifier
  writeString(view, 36, 'data');
  // data chunk length
  view.setUint32(40, length, true);

  // Write the PCM data
  for (let i = 0; i < length; i++) {
    view.setUint8(44 + i, binaryString.charCodeAt(i));
  }

  return new Blob([buffer], { type: 'audio/wav' });
}

function writeString(view: DataView, offset: number, string: string) {
  for (let i = 0; i < string.length; i++) {
    view.setUint8(offset + i, string.charCodeAt(i));
  }
}
