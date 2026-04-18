import { GoogleGenAI, Modality } from "@google/genai";

const apiKey = process.env.GEMINI_API_KEY;

export const ai = apiKey ? new GoogleGenAI({ apiKey }) : null;

export type VoiceName = 'Puck' | 'Charon' | 'Kore' | 'Fenrir' | 'Zephyr';

export async function generateSpeech(text: string, voice: VoiceName) {
  if (!ai) {
    throw new Error("Gemini API key is not configured");
  }

  const response = await ai.models.generateContent({
    model: "gemini-3.1-flash-tts-preview",
    contents: [{ parts: [{ text }] }],
    config: {
      responseModalities: [Modality.AUDIO],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: { voiceName: voice },
        },
      },
    },
  });

  const candidate = response.candidates?.[0];
  if (!candidate) {
    throw new Error("No response candidates received from Gemini. This might be due to safety filters.");
  }

  const audioPart = candidate.content.parts.find(p => p.inlineData && p.inlineData.mimeType.startsWith('audio/'));
  const base64Audio = audioPart?.inlineData?.data;
  
  if (!base64Audio) {
    // Check if there was a text response instead (indicating a failure to generate audio)
    const textResponse = response.text;
    if (textResponse) {
      throw new Error(`Model returned text instead of audio: ${textResponse}`);
    }
    throw new Error("No audio data received from Gemini. Check text length or safety filters.");
  }

  return base64Audio;
}
