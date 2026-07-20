// Use native fetch (Node.js 20+)


const MINIMAX_API_KEY = process.env.MINIMAX_API_KEY!
const IMAGE_GEN_URL = 'https://api.minimaxi.com/v1/image_generation'
const TTS_URL = 'https://api.minimaxi.com/v1/t2a_v2'

// ─── Image Generation ─────────────────────────────────────────────────────────

export interface ImageGenerationResult {
  imageUrls: string[]
  success: boolean
}

export async function generateImage(prompt: string, aspectRatio = '1:1'): Promise<ImageGenerationResult> {
  const response = await fetch(IMAGE_GEN_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${MINIMAX_API_KEY}`,
    },
    body: JSON.stringify({
      model: 'image-01',
      prompt,
      aspect_ratio: aspectRatio,
      response_format: 'url',
      n: 1,
    }),
  })

  const data = await response.json() as any
  if (data.base_resp?.status_code !== 0) {
    throw new Error(data.base_resp?.status_msg || 'Image generation failed')
  }

  return {
    imageUrls: data.data.image_urls || [],
    success: true,
  }
}

// ─── Text-to-Speech ───────────────────────────────────────────────────────────

export interface TTSResult {
  audioUrl: string
  durationMs: number
}

export async function textToSpeech(
  text: string,
  voiceId = 'male-qn-qingse',
  speed = 1.0,
): Promise<TTSResult> {
  const response = await fetch(TTS_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${MINIMAX_API_KEY}`,
    },
    body: JSON.stringify({
      model: 'speech-2.8-turbo',
      text,
      voice_setting: {
        voice_id: voiceId,
        speed,
      },
      output_format: 'url',
    }),
  })

  const data = await response.json() as any
  if (data.base_resp?.status_code !== 0) {
    throw new Error(data.base_resp?.status_msg || 'TTS generation failed')
  }

  return {
    audioUrl: data.data.audio,
    durationMs: data.extra_info?.audio_length || 0,
  }
}
