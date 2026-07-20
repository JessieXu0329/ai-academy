import mammoth from 'mammoth'

// ─── Document Parsing ─────────────────────────────────────────────────────────

export interface ParsedFile {
  text: string
  mimeType: string
  filename: string
}

export async function parseFile(buffer: Buffer, mimeType: string, filename: string): Promise<ParsedFile> {
  let text = ''

  if (mimeType === 'application/pdf') {
    // PDF parsing requires canvas API not available in Node.js
    // Return placeholder - document content can't be extracted server-side
    text = `[PDF 文件: ${filename}] （服务器暂不支持 PDF 内容解析，建议截图或复制文字发送）`
  } else if (mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') {
    text = await parseDocx(buffer)
  } else if (mimeType === 'text/markdown' || filename.endsWith('.md')) {
    text = buffer.toString('utf-8')
  } else if (mimeType === 'text/plain') {
    text = buffer.toString('utf-8')
  } else if (mimeType.startsWith('image/')) {
    text = `[图片: ${filename}]`
  } else {
    text = buffer.toString('utf-8').slice(0, 2000)
  }

  return { text, mimeType, filename }
}

async function parseDocx(buffer: Buffer): Promise<string> {
  try {
    const result = await mammoth.extractRawText({ buffer })
    return result.value || '[Word 文档内容为空]'
  } catch {
    return '[Word 文档解析失败]'
  }
}

// ─── Image to base64 for Vision API ──────────────────────────────────────────

export function imageToDataUrl(buffer: Buffer, mimeType: string): string {
  return `data:${mimeType};base64,${buffer.toString('base64')}`
}
