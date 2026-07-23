export interface ToolItem {
  id: string
  name: string
  url: string
  category: string
  roleTag: string
  description: string
  icon?: string
}

export interface ToolCategoryItem {
  key: string
  label: string
  icon: string
}

export const TOOL_CATEGORIES: ToolCategoryItem[] = [
  { key: '全部', label: '全部', icon: '✨' },
  { key: '对话助手', label: '对话助手', icon: '💬' },
  { key: 'AI搜索', label: 'AI搜索', icon: '🔍' },
  { key: '智能体', label: '智能体', icon: '🤖' },
  { key: 'AI知识库', label: 'AI知识库', icon: '📄' },
  { key: 'AI视频', label: 'AI视频', icon: '📹' },
  { key: '视频剪辑', label: '视频剪辑', icon: '🎬' },
  { key: 'AI音乐', label: 'AI音乐', icon: '🎵' },
  { key: 'AI生图', label: 'AI生图', icon: '🖼️' },
  { key: 'AI设计', label: 'AI设计', icon: '⚡' },
  { key: 'AI编程', label: 'AI编程', icon: '💻' },
  { key: 'AI做PPT', label: 'AI做PPT', icon: '📺' },
  { key: 'AI数据分析', label: 'AI数据分析', icon: '📊' },
  { key: 'AI教辅', label: 'AI教辅', icon: '🎓' },
  { key: 'AI健康', label: 'AI健康', icon: '❤️' },
  { key: 'AI数字人', label: 'AI数字人', icon: '👤' },
  { key: '国产Claw', label: '国产Claw', icon: '🤖' },
  { key: '海外', label: '海外', icon: '🌐' },
]

const entries: Array<Omit<ToolItem, 'id'>> = [
  // 对话助手 & 大模型
  { name: 'Kimi', url: 'https://kimi.moonshot.cn/', category: '对话助手, AI知识库', roleTag: '办公应用', description: '适合长文档理解、资料整理和高效中文创作的 AI 助手。' },
  { name: 'DeepSeek', url: 'https://chat.deepseek.com/', category: '对话助手, AI编程', roleTag: '程序员', description: '擅长逻辑推理、代码编写和复杂问题分析的开源明星大模型。' },
  { name: '通义千问', url: 'https://tongyi.aliyun.com/', category: '对话助手', roleTag: '通用', description: '阿里云自研大模型，支持中文创作、数据分析、代码编写等多场景。' },
  { name: '豆包', url: 'https://www.doubao.com/', category: '对话助手', roleTag: '通用', description: '字节跳动出品的中文 AI 助手，擅长内容创作与社交媒体运营。' },
  { name: '文心一言', url: 'https://yiyan.baidu.com/', category: '对话助手', roleTag: '通用', description: '百度国产大模型，深度中文理解与创作，支持知识增强检索。' },
  { name: '智谱清言', url: 'https://www.zhipuai.cn/', category: '对话助手', roleTag: '通用', description: '清华 KEG 实验室出品，中英双语对话，擅长学术与专业领域。' },
  { name: '讯飞星火', url: 'https://xinghuo.xfyun.cn/', category: '对话助手, AI做PPT', roleTag: '通用', description: '科大讯飞出品，语音交互强，支持PPT生成、简历优化等办公场景。' },

  // AI搜索
  { name: '秘塔 AI 搜索', url: 'https://metaso.cn/', category: 'AI搜索', roleTag: '办公应用', description: '无广告、直达结果的结构化 AI 搜索引擎，支持学术与深度研报。' },
  { name: '天工 AI 搜索', url: 'https://www.tiangong.cn/', category: 'AI搜索', roleTag: '通用', description: '昆仑万维出品的增强版 AI 搜索引擎，快速提供权威追溯。' },

  // 智能体 & AI知识库
  { name: '扣子 (Coze)', url: 'https://www.coze.cn/', category: '智能体, AI知识库', roleTag: '产品经理', description: '新一代 AI 智能体开发平台，快速构建专属 AI Bot 并发布到各渠道。' },
  { name: 'Dify', url: 'https://dify.ai/', category: '智能体, AI知识库', roleTag: '程序员', description: '开源 LLM 应用开发平台，轻松构建大模型 RAG 知识库与工作流。' },

  // AI视频 & 视频剪辑
  { name: '可灵 AI', url: 'https://klingai.com/', category: 'AI视频, 视频剪辑', roleTag: '影音制作', description: '快手自研视频生成大模型，支持文生视频、图生视频，效果惊艳。' },
  { name: '即梦 AI (Dreamina)', url: 'https://jimeng.jianying.com/', category: 'AI视频, AI生图', roleTag: '影音制作', description: '剪映旗下的 AI 创作平台，支持高质量视频生成与图片创作。' },
  { name: '剪映 AI', url: 'https://www.jianying.com/', category: '视频剪辑', roleTag: '影音制作', description: '智能视频剪辑工具，支持 AI 脚本、自动踩点、智能字幕与数字人。' },

  // AI生图 & AI设计
  { name: '稿定 AI', url: 'https://www.gaoding.com/', category: 'AI设计, AI生图', roleTag: '创意设计', description: '一站式 AI 设计平台，支持海报生成、抠图、延展与营销设计。' },
  { name: '堆友 AI', url: 'https://dmy.com/', category: 'AI生图, AI设计', roleTag: '创意设计', description: '阿里巴巴旗下 AI 3D 与 2D 设计生成神器，丰富模型社区。' },

  // AI做PPT & AI数据分析
  { name: '闪击 PPT', url: 'https://www.shanjippt.com/', category: 'AI做PPT', roleTag: '办公应用', description: '输入文本大纲即可自动排版生成高颜值演示文稿。' },
  { name: 'Chat2DB', url: 'https://chat2db.ai/', category: 'AI数据分析, AI编程', roleTag: '数据分析', description: '智能数据库客户端，用自然语言快速生成 SQL、图表与分析报告。' },

  // AI教辅 & AI健康 & AI数字人 & 国产Claw
  { name: 'ChatPDF 教辅助手', url: 'https://www.chatpdf.com/', category: 'AI教辅, AI知识库', roleTag: 'HR & 行政', description: '快速阅读教材与论文，智能生成知识总结与考点答疑。' },
  { name: '智谱 AI 健康助手', url: 'https://www.zhipuai.cn/', category: 'AI健康', roleTag: '通用', description: '基于专业医学大模型的健康咨询、报告解读与养生指引。' },
  { name: '闪剪数字人', url: 'https://www.shanjian.tv/', category: 'AI数字人, 视频剪辑', roleTag: '影音制作', description: '高拟真 AI 数字人口播视频生成平台，快速打造播报短视频。' },
  { name: 'OpenClaw 国产引擎', url: 'https://github.com/', category: '国产Claw, 智能体', roleTag: '程序员', description: '国产开源智能自动化数据采集与网络爬虫 AI 引擎。' },

  // 海外（需要访问国际网络）
  { name: 'ChatGPT', url: 'https://chatgpt.com/', category: '海外, 对话助手', roleTag: '市场营销', description: '全能型对话与生成式 AI 模型，支持多模态输入与推理。' },
  { name: 'Midjourney', url: 'https://www.midjourney.com/', category: '海外, AI生图, AI设计', roleTag: '影音制作', description: '顶级的艺术图像生成工具，画面精致细腻。' },
  { name: 'Claude 3.5', url: 'https://claude.ai/', category: '海外, 对话助手, AI编程', roleTag: '程序员', description: '擅长高难度代码编写、长文本分析和高品质叙事写作。' },
  { name: 'Gemini 1.5 Pro', url: 'https://gemini.google.com/', category: '海外, 对话助手, AI搜索', roleTag: '产品经理', description: 'Google 的前沿多模态 AI，支持 200 万超大上下文。' },
  { name: 'Perplexity AI', url: 'https://www.perplexity.ai/', category: '海外, AI搜索', roleTag: '市场营销', description: '基于实时联网的 AI 搜索引擎，提供精准学术来源引用。' },
  { name: 'Stable Diffusion', url: 'https://stability.ai/', category: '海外, AI生图, AI设计', roleTag: '影音制作', description: '强大的开源艺术制图与模型微调生态。' },
  { name: 'Runway Gen-3', url: 'https://runwayml.com/', category: '海外, AI视频, 视频剪辑', roleTag: '影音制作', description: '顶级文本/图像生成视频工具，电影级生产力。' },
  { name: 'Pika 1.5', url: 'https://pika.art/', category: '海外, AI视频', roleTag: '影音制作', description: '让文字和静态图片动起来的智能视频生成工具。' },
  { name: 'Cursor', url: 'https://www.cursor.com/', category: '海外, AI编程', roleTag: '程序员', description: '基于 VS Code 深度定制的智能 AI 代码编辑器。' },
  { name: 'GitHub Copilot', url: 'https://github.com/features/copilot', category: '海外, AI编程', roleTag: '程序员', description: '微软与 GitHub 联合出品的智能代码补全与编程助手。' },
  { name: 'Suno V3', url: 'https://suno.com/', category: '海外, AI音乐', roleTag: '影音制作', description: '输入描述词，自动生成词曲唱一体的广播级原创歌曲。' },
  { name: 'ElevenLabs', url: 'https://elevenlabs.io/', category: '海外, 视频剪辑', roleTag: '影音制作', description: '业界领先的高拟真 AI 配音，多语种翻译与人声克隆。' },
  { name: 'v0 by Vercel', url: 'https://v0.dev/', category: '海外, AI编程, AI设计', roleTag: '程序员', description: '通过文字描述，一键快速生成生产级 UI 界面及前端代码。' },
  { name: 'Gamma App', url: 'https://gamma.app/', category: '海外, AI做PPT', roleTag: '办公应用', description: '输入一句话即可一键生成结构完整、精美的 PPT、文档或网页。' },
  { name: 'HeyGen', url: 'https://www.heygen.com/', category: '海外, AI数字人', roleTag: '影音制作', description: '全球顶尖的多语言 AI 数字人播报与口播视频翻译平台。' },
]

export const toolCatalog: ToolItem[] = entries.map((tool, index) => ({
  ...tool,
  id: `tool-${index + 1}`,
}))
