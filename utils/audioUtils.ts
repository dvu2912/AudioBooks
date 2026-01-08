/**
 * Decodes a base64 string into a Uint8Array.
 */
export const base64ToUint8Array = (base64: string): Uint8Array => {
  const binaryString = atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
};

/**
 * Creates a WAV file header and returns a Blob.
 */
export const createWavBlob = (pcmData: Uint8Array, sampleRate: number = 24000): Blob => {
  const header = createWavHeader(pcmData.length, sampleRate);
  const buffer = new Uint8Array(header.length + pcmData.length);
  buffer.set(header);
  buffer.set(pcmData, header.length);

  return new Blob([buffer], { type: 'audio/wav' });
};

/**
 * Generates the 44-byte WAV header
 */
const createWavHeader = (dataSize: number, sampleRate: number): Uint8Array => {
  const numChannels = 1;
  const bitsPerSample = 16;
  const byteRate = (sampleRate * numChannels * bitsPerSample) / 8;
  const blockAlign = (numChannels * bitsPerSample) / 8;
  const buffer = new ArrayBuffer(44);
  const view = new DataView(buffer);

  writeString(view, 0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeString(view, 8, 'WAVE');
  writeString(view, 12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitsPerSample, true);
  writeString(view, 36, 'data');
  view.setUint32(40, dataSize, true);

  return new Uint8Array(buffer);
};

const writeString = (view: DataView, offset: number, string: string) => {
  for (let i = 0; i < string.length; i++) {
    view.setUint8(offset + i, string.charCodeAt(i));
  }
};

/**
 * Merges multiple PCM Uint8Arrays into a single WAV Blob
 */
export const mergeAudioSegments = (segmentsPcm: Uint8Array[], sampleRate: number = 24000): Blob => {
  // Calculate total length
  const totalLength = segmentsPcm.reduce((acc, curr) => acc + curr.length, 0);
  
  // Create header
  const header = createWavHeader(totalLength, sampleRate);
  
  // Allocate full buffer
  const resultBuffer = new Uint8Array(header.length + totalLength);
  
  // Set header
  resultBuffer.set(header, 0);
  
  // Set data
  let offset = header.length;
  for (const pcm of segmentsPcm) {
    resultBuffer.set(pcm, offset);
    offset += pcm.length;
  }
  
  return new Blob([resultBuffer], { type: 'audio/wav' });
};
