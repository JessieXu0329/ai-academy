export interface ToolItem {
  id: string
  name: string
  url: string
  category: string
  roleTag: string
  description: string
  icon?: string
}

const entries: Array<Omit<ToolItem, 'id'>> = [
  // Original 9 screenshot tools
  { name: 'ChatGPT', url: 'https://chatgpt.com/', category: '对话AI', roleTag: '市场营销', description: '全能型对话与生成式AI模型' },
  { name: 'Midjourney', url: 'https://www.midjourney.com/', category: '图像生成', roleTag: '影音制作', description: '顶级的艺术图像生成工具' },
  { name: 'ChatGPT 图像生成', url: 'https://chatgpt.com/', category: '图像生成', roleTag: '市场营销', description: '顶级的艺术图像生成工具' },
  { name: 'Copy.ai 物理生助手', url: 'https://www.copy.ai/', category: '写作助手', roleTag: '办公应用', description: '个处理步骤间画图的字成工具' },
  { name: 'Copy.ai 写作助手', url: 'https://www.copy.ai/', category: '写作助手', roleTag: '办公应用', description: '写作写的图像生成工具' },
  { name: 'Notion AI', url: 'https://www.notion.so/product/ai', category: '写作助手', roleTag: '办公应用', description: '办公商业性，数据的商成模型' },
  { name: 'Jasper 营销写作文', url: 'https://www.jasper.ai/', category: '写作助手', roleTag: '市场营销', description: '覆盖多维度的写作，优略整理' },
  { name: 'Jasper 营销写作', url: 'https://www.jasper.ai/', category: '写作助手', roleTag: '市场营销', description: '主要集成式的写作，视频物理' },
  { name: 'Motden AI', url: 'https://www.motden.ai/', category: '对话AI', roleTag: '市场营销', description: '全能型对话生成式AI工具' },
  
  // 14 New market-popular tools (no duplicates)
  { name: 'Kimi', url: 'https://kimi.moonshot.cn/', category: '对话AI', roleTag: '办公应用', description: '适合长文档理解、资料整理和高效中文创作的 AI 助手。' },
  { name: 'DeepSeek', url: 'https://chat.deepseek.com/', category: '对话AI', roleTag: '程序员', description: '擅长逻辑推理、代码编写和复杂问题分析的开源明星大模型。' },
  { name: 'Claude', url: 'https://claude.ai/', category: '对话AI', roleTag: '程序员', description: '擅长高难度代码编写、长文本分析和高品质叙事写作。' },
  { name: 'Gemini', url: 'https://gemini.google.com/', category: '对话AI', roleTag: '产品经理', description: 'Google 的前沿多模态 AI，深度集成谷歌搜索与生态办公应用。' },
  { name: 'Perplexity', url: 'https://www.perplexity.ai/', category: '数据分析', roleTag: '市场营销', description: '基于实时联网、提供精准学术来源引用的对话式 AI 搜索引擎。' },
  { name: 'Stable Diffusion', url: 'https://stability.ai/', category: '图像生成', roleTag: '影音制作', description: '强大的开源艺术制图与模型微调生态，支持高度定制化生图。' },
  { name: 'Runway Gen-3', url: 'https://runwayml.com/', category: '视频制作', roleTag: '影音制作', description: '顶级的文本/图像生成视频工具，为电影及创意短视频制作提供强大生产力。' },
  { name: 'Pika', url: 'https://pika.art/', category: '视频制作', roleTag: '影音制作', description: '让文字和静态图片动起来的智能视频与动画生成工具。' },
  { name: 'Gamma', url: 'https://gamma.app/', category: '写作助手', roleTag: '办公应用', description: '输入一句话即可一键生成结构完整、精美的 PPT、文档或网页。' },
  { name: 'Cursor', url: 'https://www.cursor.com/', category: '其它', roleTag: '程序员', description: '基于 VS Code 深度定制的 AI 代码编辑器，彻底重塑日常编码体验。' },
  { name: 'GitHub Copilot', url: 'https://github.com/features/copilot', category: '其它', roleTag: '程序员', description: '微软与 GitHub 联合出品的智能代码补全与 AI Chat 编程助手。' },
  { name: 'Suno', url: 'https://suno.com/', category: '其它', roleTag: '影音制作', description: '只需输入描述词，即可自动生成词曲唱一体的广播级原创歌曲。' },
  { name: 'ElevenLabs', url: 'https://elevenlabs.io/', category: '其它', roleTag: '影音制作', description: '业界领先的高拟真 AI 配音、多语种翻译与人声克隆平台。' },
  { name: 'v0 by Vercel', url: 'https://v0.dev/', category: '其它', roleTag: '程序员', description: '通过简单的文字描述，一键快速生成生产级的 UI 界面及前端代码。' },
]

export const toolCatalog: ToolItem[] = entries.map((tool, index) => ({
  ...tool,
  id: `tool-${index + 1}`,
}))
