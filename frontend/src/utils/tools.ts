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
  // 国内可访问
  { name: 'Kimi', url: 'https://kimi.moonshot.cn/', category: '对话AI', roleTag: '办公应用', description: '适合长文档理解、资料整理和高效中文创作的 AI 助手。' },
  { name: 'DeepSeek', url: 'https://chat.deepseek.com/', category: '对话AI', roleTag: '程序员', description: '擅长逻辑推理、代码编写和复杂问题分析的开源明星大模型。' },
  { name: '通义千问', url: 'https://tongyi.aliyun.com/', category: '对话AI', roleTag: '通用', description: '阿里云自研大模型，支持中文创作、数据分析、代码编写等多场景。' },
  { name: '豆包', url: 'https://www.doubao.com/', category: '对话AI', roleTag: '通用', description: '字节跳动出品的中文 AI 助手，擅长内容创作与社交媒体运营。' },
  { name: '文心一言', url: 'https://yiyan.baidu.com/', category: '对话AI', roleTag: '通用', description: '百度国产大模型，深度中文理解与创作，支持知识增强检索。' },
  { name: '智谱清言', url: 'https://www.zhipuai.cn/', category: '对话AI', roleTag: '通用', description: '清华 KEG 实验室出品，中英双语对话，擅长学术与专业领域。' },
  { name: '讯飞星火', url: 'https://xinghuo.xfyun.cn/', category: '对话AI', roleTag: '通用', description: '科大讯飞出品，语音交互强，支持PPT生成、简历优化等办公场景。' },
  { name: '可灵', url: 'https://klingai.com/', category: '视频生成', roleTag: '影音制作', description: '快手自研视频生成大模型，支持文生视频、图生视频，效果惊艳。' },

  // 海外（需要访问国际网络）
  { name: 'ChatGPT', url: 'https://chatgpt.com/', category: '海外', roleTag: '市场营销', description: '全能型对话与生成式AI模型' },
  { name: 'Midjourney', url: 'https://www.midjourney.com/', category: '海外', roleTag: '影音制作', description: '顶级的艺术图像生成工具' },
  { name: 'ChatGPT 图像生成', url: 'https://chatgpt.com/', category: '海外', roleTag: '市场营销', description: '顶级的艺术图像生成工具' },
  { name: 'Copy.ai', url: 'https://www.copy.ai/', category: '海外', roleTag: '办公应用', description: 'AI 写作工具，擅长营销文案、社交媒体和邮件撰写' },
  { name: 'Notion AI', url: 'https://www.notion.so/product/ai', category: '海外', roleTag: '办公应用', description: '集成在 Notion 中的 AI 助手，笔记整理和写作效率倍增' },
  { name: 'Jasper', url: 'https://www.jasper.ai/', category: '海外', roleTag: '市场营销', description: '企业级 AI 营销写作工具，覆盖多维度内容生产' },
  { name: 'Claude', url: 'https://claude.ai/', category: '海外', roleTag: '程序员', description: '擅长高难度代码编写，长文本分析和高品质叙事写作' },
  { name: 'Gemini', url: 'https://gemini.google.com/', category: '海外', roleTag: '产品经理', description: 'Google 的前沿多模态 AI，深度集成谷歌搜索与生态' },
  { name: 'Perplexity', url: 'https://www.perplexity.ai/', category: '海外', roleTag: '市场营销', description: '基于实时联网的 AI 搜索引擎，提供精准学术来源引用' },
  { name: 'Stable Diffusion', url: 'https://stability.ai/', category: '海外', roleTag: '影音制作', description: '强大的开源艺术制图与模型微调生态' },
  { name: 'Runway', url: 'https://runwayml.com/', category: '海外', roleTag: '影音制作', description: '顶级文本/图像生成视频工具，电影级生产力' },
  { name: 'Pika', url: 'https://pika.art/', category: '海外', roleTag: '影音制作', description: '让文字和静态图片动起来的智能视频生成工具' },
  { name: 'Cursor', url: 'https://www.cursor.com/', category: '海外', roleTag: '程序员', description: '基于 VS Code 深度定制的 AI 代码编辑器' },
  { name: 'GitHub Copilot', url: 'https://github.com/features/copilot', category: '海外', roleTag: '程序员', description: '微软与 GitHub 联合出品的智能代码补全与编程助手' },
  { name: 'Suno', url: 'https://suno.com/', category: '海外', roleTag: '影音制作', description: '输入描述词，自动生成词曲唱一体的广播级原创歌曲' },
  { name: 'ElevenLabs', url: 'https://elevenlabs.io/', category: '海外', roleTag: '影音制作', description: '业界领先的高拟真 AI 配音，多语种翻译与人声克隆' },
  { name: 'v0', url: 'https://v0.dev/', category: '海外', roleTag: '程序员', description: '通过文字描述，一键快速生成生产级 UI 界面及前端代码' },
  { name: 'Gamma', url: 'https://gamma.app/', category: '海外', roleTag: '办公应用', description: '输入一句话即可一键生成结构完整、精美的 PPT、文档或网页' },
]

export const toolCatalog: ToolItem[] = entries.map((tool, index) => ({
  ...tool,
  id: `tool-${index + 1}`,
}))
