export enum VoiceName {
  Kore = 'Kore',
  Puck = 'Puck',
  Charon = 'Charon',
  Fenrir = 'Fenrir',
  Aoede = 'Aoede'
}

export const VoiceDetails: Record<VoiceName, { label: string, gender: 'Nữ' | 'Nam', region: string, description: string }> = {
  [VoiceName.Kore]: { label: 'Út Mai', gender: 'Nữ', region: 'Nam Bộ', description: 'Giọng nữ miền Tây ngọt ngào, nhẹ nhàng, phù hợp kể chuyện tình cảm.' },
  [VoiceName.Aoede]: { label: 'Cô Ba', gender: 'Nữ', region: 'Nam Bộ', description: 'Giọng nữ Sài Gòn sang trọng, rõ ràng, phù hợp đọc tản văn, tin tức.' },
  [VoiceName.Puck]: { label: 'Anh Hai', gender: 'Nam', region: 'Nam Bộ', description: 'Giọng nam trẻ trung, nhanh nhẹn, đậm chất thanh niên Nam Bộ.' },
  [VoiceName.Charon]: { label: 'Chú Bảy', gender: 'Nam', region: 'Nam Bộ', description: 'Giọng nam trầm ấm, dày, trải đời, phù hợp truyện đường rừng, kiếm hiệp.' },
  [VoiceName.Fenrir]: { label: 'Cậu Tư', gender: 'Nam', region: 'Nam Bộ', description: 'Giọng nam khỏe khoắn, dứt khoát, hào sảng, phù hợp truyện hành động.' },
};

export interface AudioGenerationResult {
  audioBlob: Blob;
  audioUrl: string;
}

export interface Segment {
  id: string;
  index: number;
  text: string;
  status: 'idle' | 'transforming' | 'loading' | 'success' | 'error';
  audioUrl?: string;
  pcmData?: Uint8Array;
  error?: string;
}

export interface Project {
  id: string;
  title: string;
  text: string;
  segments: Segment[]; // Note: In indexedDB we might need to be careful with Blobs/URLs, we store text/status mainly
  lastModified: number;
  voice: VoiceName;
  useSouthernStyle: boolean;
  isMultiSpeaker: boolean;
}

export type AmbienceType = 'none' | 'rain' | 'cafe' | 'night' | 'custom';

export interface AmbienceConfig {
  type: AmbienceType;
  volume: number; // 0.0 to 1.0
  customUrl?: string;
}