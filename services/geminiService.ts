import { GoogleGenAI, Modality } from "@google/genai";
import { VoiceName } from "../types";
import { base64ToUint8Array, createWavBlob } from "../utils/audioUtils";

const API_KEY = process.env.API_KEY || '';

if (!API_KEY) {
  console.warn("API Key is missing from process.env");
}

const ai = new GoogleGenAI({ apiKey: API_KEY });

export interface GeminiTTSResponse {
  wavBlob: Blob;
  pcmData: Uint8Array;
}

/**
 * Transforms standard text into Southern Vietnamese dialect using Gemini.
 * Now includes phonetic instructions to force better TTS accent.
 */
export const transformTextToSouthernStyle = async (text: string): Promise<string> => {
  if (!text || !text.trim()) return text;

  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash", // Use flash for speed
      contents: [{ 
        role: 'user', 
        parts: [{ 
          text: `Bạn là một biên tập viên chuyên chuyển soạn văn bản để đọc audio giọng Nam Bộ. Hãy viết lại đoạn văn sau theo văn phong và CÁCH PHÁT ÂM của người Miền Nam.
          
          Yêu cầu quan trọng:
          1. Dùng từ địa phương: bát -> chén, vào -> vô, bố/cha -> tía/ba, mẹ -> má, thế nào -> sao, đi đâu -> đi đâu...
          2. VIẾT MÔ PHỎNG PHÁT ÂM (Phonetic spelling) để khi máy đọc lên sẽ nghe ra chất Nam Bộ. Ví dụ:
             - "về" -> viết thành "dìa"
             - "vậy" -> viết thành "dậy"
             - "rồi" -> viết thành "gồi" hoặc "rùi"
             - "qua" -> viết thành "qua" (giữ nguyên nhưng trong ngữ cảnh như "bên qua" có thể dùng từ khác nếu hợp)
             - "không" -> viết thành "hông"
             - "đâu" -> "đâu"
          3. Giữ nguyên ý nghĩa cốt lõi, chỉ thay đổi từ ngữ và cách viết âm.
          4. KHÔNG thêm bất kỳ lời dẫn nào (như "Đây là đoạn văn..."), chỉ trả về nội dung đã chuyển đổi.

          Nội dung cần chuyển:
          "${text}"` 
        }] 
      }],
    });

    const transformedText = response.text;
    return transformedText || text;
  } catch (error) {
    console.error("Style transform error:", error);
    return text; // Fallback to original text on error
  }
};

export const generateSpeechFromText = async (
  text: string, 
  voice: VoiceName,
  isMultiSpeaker: boolean = false
): Promise<GeminiTTSResponse> => {
  if (!text || !text.trim()) {
    throw new Error("Vui lòng nhập văn bản để chuyển đổi.");
  }

  if (text.length > 5000) {
    console.warn("Text length exceeds typical safe limits for a single request. Consider splitting.");
  }

  try {
    let speechConfig: any = {
      voiceConfig: {
        prebuiltVoiceConfig: { voiceName: voice },
      },
    };

    // Feature 1: Multi-Speaker configuration
    if (isMultiSpeaker) {
      // We define 2 speakers: A narrator (the selected voice) and a secondary voice
      const secondaryVoice = voice === VoiceName.Kore ? VoiceName.Charon : VoiceName.Kore; // Alternate gender if possible
      
      speechConfig = {
        multiSpeakerVoiceConfig: {
          speakerVoiceConfigs: [
            {
              speaker: 'speaker_1', 
              voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } }
            },
            {
              speaker: 'speaker_2',
              voiceConfig: { prebuiltVoiceConfig: { voiceName: secondaryVoice } }
            }
          ]
        }
      };
    }

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash-preview-tts",
      contents: [{ parts: [{ text: text }] }],
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: speechConfig,
      },
    });

    const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    
    if (!base64Audio) {
      throw new Error("Không nhận được dữ liệu âm thanh từ Gemini.");
    }

    const rawPcm = base64ToUint8Array(base64Audio);
    const wavBlob = createWavBlob(rawPcm, 24000); 

    return { wavBlob, pcmData: rawPcm };

  } catch (error) {
    console.error("Gemini TTS Error:", error);
    throw error;
  }
};