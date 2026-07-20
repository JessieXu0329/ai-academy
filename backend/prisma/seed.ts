import { PrismaClient } from '@prisma/client'
import bcrypt from 'bcryptjs'

const prisma = new PrismaClient()

async function main() {
  // Clear old data
  await prisma.tutorialTag.deleteMany()
  await prisma.tutorialFeedback.deleteMany()
  await prisma.userProgress.deleteMany()
  await prisma.liveQuestion.deleteMany()
  await prisma.tutorial.deleteMany()
  await prisma.tag.deleteMany()

  // 1. Seed tags
  const sceneTags = [
    { name: '办公应用', type: 'scene', sortOrder: 1 },
    { name: '创意设计', type: 'scene', sortOrder: 2 },
    { name: '影音制作', type: 'scene', sortOrder: 3 },
    { name: '数据分析', type: 'scene', sortOrder: 4 },
    { name: '客服与支持', type: 'scene', sortOrder: 5 },
  ]

  const toolTags = [
    { name: 'ChatGPT', type: 'tool', sortOrder: 1, url: 'https://chatgpt.com/', category: '对话AI', description: '全能型对话与生成式AI模型' },
    { name: 'Kimi', type: 'tool', sortOrder: 2, url: 'https://kimi.moonshot.cn/', category: '对话AI', description: '适合长文档理解、资料整理和高效中文创作的 AI 助手。' },
    { name: 'DeepSeek', type: 'tool', sortOrder: 3, url: 'https://chat.deepseek.com/', category: '对话AI', description: '擅长逻辑推理、代码编写和复杂问题分析的开源明星大模型。' },
    { name: 'Claude', type: 'tool', sortOrder: 4, url: 'https://claude.ai/', category: '对话AI', description: '擅长高难度代码编写、长文本分析和高品质叙事写作。' },
    { name: 'Gemini', type: 'tool', sortOrder: 5, url: 'https://gemini.google.com/', category: '对话AI', description: 'Google 的前沿多模态 AI，深度集成谷歌搜索与生态办公应用。' },
    { name: 'Midjourney', type: 'tool', sortOrder: 6, url: 'https://www.midjourney.com/', category: '图像生成', description: '顶级的艺术图像生成工具' },
    { name: 'Stable Diffusion', type: 'tool', sortOrder: 7, url: 'https://stability.ai/', category: '图像生成', description: '强大的开源艺术制图与模型微调生态，支持高度定制化生图。' },
    { name: 'Runway Gen-3', type: 'tool', sortOrder: 8, url: 'https://runwayml.com/', category: '视频制作', description: '顶级的文本/图像生成视频工具，为电影及创意短视频制作提供强大生产力。' },
    { name: 'Copy.ai', type: 'tool', sortOrder: 9, url: 'https://www.copy.ai/', category: '写作助手', description: '高效率AI写作与营销文案生成工具' },
    { name: 'Notion AI', type: 'tool', sortOrder: 10, url: 'https://www.notion.so/', category: '写作助手', description: '嵌入笔记与知识库的智能办公与写作助手' },
    { name: 'Jasper', type: 'tool', sortOrder: 11, url: 'https://www.jasper.ai/', category: '写作助手', description: '覆盖多维度的文案写作与营销战略整理工具' },
    { name: 'Perplexity', type: 'tool', sortOrder: 12, url: 'https://www.perplexity.ai/', category: '数据分析', description: '基于实时联网、提供精准学术来源引用的对话式 AI 搜索引擎。' },
    { name: 'Cursor', type: 'tool', sortOrder: 13, url: 'https://www.cursor.com/', category: '其它', description: '基于 VS Code 深度定制的 AI 代码编辑器，彻底重塑日常编码体验。' },
  ]

  const roleTags = [
    { name: '市场营销', type: 'role', sortOrder: 1 },
    { name: '产品经理', type: 'role', sortOrder: 2 },
    { name: '程序员', type: 'role', sortOrder: 3 },
    { name: 'HR & 行政', type: 'role', sortOrder: 4 },
    { name: '内容运营', type: 'role', sortOrder: 5 },
  ]

  const createdTags: Record<string, string> = {}

  for (const tag of [...sceneTags, ...toolTags, ...roleTags]) {
    const created = await prisma.tag.create({ data: tag })
    createdTags[tag.name] = created.id
  }

  console.log(`Seeded tags successfully.`)

  // 2. Seed tutorials
  const tutorialsData = [
    {
      title: '数据报告图表智能生成 (高级版)',
      description: '数据报告图表智能生成，快速应对多维度财务、人力及销售报表整理与趋势预判。',
      duration: 15,
      difficulty: 'L3',
      status: 'published',
      sceneTagName: '数据分析',
      roleTagName: 'HR & 行政',
      content: `## 案例核心操作指南 (Markdown 格式)

### Step 1: 整理数据源
准备包含了**月度销售额**、**人力成本**与**财务净利润**的复合型 CSV 报表。

### Step 2: 编写高级提示词 (Prompt)
将报表上传至 AI 助手 (如 ChatGPT / Kimi)，并发送以下指令：
> “请对上述财务报表进行多维度交叉分析。提取关键增长点与高成本项，并以 markdown 表格形式输出环比数据；最后以可视化形式预判下个季度的利润趋势。”

### Step 3: 一键智能建表
AI 将会自动处理空值、合并项，并输出可以直接复制使用的图表和整理后的 Markdown 表格。
| 分析维度 | 数据范围 | 预判趋势 |
| :--- | :--- | :--- |
| 销售额 | 全年数据 | 上升 12.5% |
| 人力成本 | 研发/行政 | 保持平稳 |`
    },
    {
      title: '数据报告图表智能生成 (销售版)',
      description: '针对市场营销推广数据。进行漏斗分析与 ROI 预算，生成销售与对标数据。',
      duration: 12,
      difficulty: 'L2',
      status: 'published',
      sceneTagName: '数据分析',
      roleTagName: '市场营销',
      content: `## 销售分析实操指南 (Markdown 格式)

### 1. 漏斗模型构建
- **曝光量 (Impressions)**
- **点击量 (Clicks)**
- **留存转化 (Leads)**
- **最终支付 (Orders)**

### 2. AI 自动化 ROI 计算
在 AI 助手输入：
\`\`\`text
根据输入的多渠道广告曝光与转化数据，自动计算各渠道的 ROI 转化效率，并生成决策建议。
\`\`\`

### 3. 生成决策图表
根据数据一键智能排版，对比各获客渠道的表现。`
    },
    {
      title: '数据报告图表智能生成',
      description: '数据报告图表智能生成。数据报告图表智能生成，提高分析整理效率。',
      duration: 10,
      difficulty: 'L1',
      status: 'published',
      sceneTagName: '数据分析',
      roleTagName: 'HR & 行政',
      content: `## 入门级数据图表智能生成指引

- **工具选择**：推荐使用 **Kimi** 或 **豆包**
- **核心操作**：
  1. 上传 Excel 表格。
  2. 发送指令：“请帮我把这个表格做成折线图展示月度趋势。”
- **适用场景**：日常周报、月度汇报图表制作。`
    },
    {
      title: '视频自动脚本撰写 (垂直版)',
      description: '视频自动脚本撰写设计，视频自动根据并生成文本内容。',
      duration: 8,
      difficulty: 'L2',
      status: 'published',
      sceneTagName: '影音制作',
      roleTagName: '市场营销',
      content: `## 垂直短视频脚本 AI 创作指南

### Step 1: 确定核心人设与主题
如：*“AI 提效专家”*、*“30天办公习惯改变录”*。

### Step 2: 黄金 3 秒钩子 (Hook) 创作
使用 AI 批量生成爆款视频开场白。

### Step 3: 分镜脚本生成
AI 会自动生成包括 **画面视觉**、**旁白口播** 和 **音效提示** 的标准分镜脚本表格。`
    },
    {
      title: '视频自动剪辑脚本撰写',
      description: '视频自动剪辑脚本撰写，视频自动编辑并自动剪辑脚本撰写。',
      duration: 7,
      difficulty: 'L1',
      status: 'published',
      sceneTagName: '影音制作',
      roleTagName: '市场营销',
      content: `## 自动剪辑脚本基础教程

1. **导入视频文案**：输入分镜文本。
2. **AI 生成画面画面映射**：利用剪映 AI 或扣子生成对应画面的素材描述。
3. **导出自动对口型/智能踩点脚本**。`
    },
    {
      title: '智能客服话术设计 (行政版)',
      description: '结合内部协同工具，设计行政与 IT 答疑的自动化话术流，提效跨部门沟通。',
      duration: 9,
      difficulty: 'L2',
      status: 'published',
      sceneTagName: '办公应用',
      roleTagName: 'HR & 行政',
      content: `## 行政与 IT 智能答疑话术流设计

### 1. 常见问题 (FAQ) 知识库入库
整理包括 **“如何申请加班”**、**“IT网络报修流程”** 等常用行政规则。

### 2. 自动化话术路由设计
利用大模型梳理意图识别树，智能回复跨部门提出的日常琐碎咨询。`
    },
    {
      title: '智能客服话术设计',
      description: '智能客服话术设计。智能客服话术设计，成功，解答效率与客户体验提升。',
      duration: 6,
      difficulty: 'L1',
      status: 'published',
      sceneTagName: '客服与支持',
      roleTagName: '市场营销',
      content: `## 销售与客服话术生成

* **目的**：提升客户满意度，提高客单转化率。
* **步骤**：
  - 输入竞品与产品亮点。
  - AI 快速生成不同语气风格 (如专业、亲切、幽默) 的标准话术。`
    },
    {
      title: 'Midjourney 创意海报设计基础',
      description: '指南 Midjourney 创意海报设计基础，创作海报设计基础，快速生成精美插图。',
      duration: 10,
      difficulty: 'L1',
      status: 'published',
      sceneTagName: '创意设计',
      roleTagName: '市场营销',
      content: `## Midjourney 商业海报制图核心提示词

### 1. 海报构图与参数
- **风格参数**：\`--ar 9:16\` (竖屏海报), \`--v 6.0\`
- **提示词公式**：\`[主体] + [背景环境] + [光影材质] + [艺术风格参数]\`

### 2. 提示词示例：
> “A premium modern skincare bottle, surrounded by splash of clean water and transparent ice cube, studio lighting, hyper-realistic, 8k resolution --ar 9:16 --v 6.0”`
    },
    {
      title: '高效会议纪要生成教程',
      description: '高效会议纪要生成教程。使用即时 AI 高效会议纪要生成，基于大模型一键提取关键点。',
      duration: 5,
      difficulty: 'L1',
      status: 'published',
      sceneTagName: '办公应用',
      roleTagName: 'HR & 行政',
      content: `## AI 会议纪要生成实操

### 1. 录音转文字
上传会议录音，转换为标准文本。

### 2. AI 提炼要点 (Markdown 输出)
发送提示词至 AI：
> “请对以下会议转录文本进行摘要整理，输出包含了**会议主题**、**参会人员发言要点**、**决议事项**及**待办项(To-Do)** 的精简 Markdown 纪要。”`
    }
  ]

  for (const t of tutorialsData) {
    const tutorial = await prisma.tutorial.create({
      data: {
        title: t.title,
        description: t.description,
        duration: t.duration,
        difficulty: t.difficulty,
        status: t.status,
        content: t.content
      }
    })

    const tagIdsToLink = []
    if (createdTags[t.sceneTagName]) tagIdsToLink.push(createdTags[t.sceneTagName])
    if (createdTags[t.roleTagName]) tagIdsToLink.push(createdTags[t.roleTagName])

    for (const tagId of tagIdsToLink) {
      await prisma.tutorialTag.create({
        data: {
          tutorialId: tutorial.id,
          tagId
        }
      })
    }
  }

  // 3. Seed default Admin user
  const adminPasswordHash = await bcrypt.hash('admin123', 10)
  await prisma.user.upsert({
    where: { username: 'admin' },
    update: { passwordHash: adminPasswordHash, role: 'admin' },
    create: {
      username: 'admin',
      passwordHash: adminPasswordHash,
      nickname: '超级管理员',
      role: 'admin',
    },
  })
  console.log(`Seeded admin user (username: admin, password: admin123) successfully.`)

  console.log(`Seeded ${tutorialsData.length} tutorials with rich Markdown content successfully.`)
}

main()
  .catch(e => {
    console.error(e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
