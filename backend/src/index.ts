import path from 'path'
import express, { Request, Response } from 'express';
import cors from 'cors';
import dotenv from 'dotenv';

// Load environment variables
dotenv.config();

// Import routes
import authRoutes from './routes/auth';
import tutorialRoutes from './routes/tutorials';
import coachRoutes from './routes/coach';
import progressRoutes from './routes/progress';
import demandRoutes from './routes/demand';
import paymentRoutes from './routes/payment';
import adminRoutes from './routes/admin';
import uploadRoutes from './routes/upload';
import knowledgeRoutes from './routes/knowledge';
import prisma from './services/prisma';
import { handleTrackEvent } from './middleware/tracking';
import { closeExpiredOrders, paymentConfigIsReady, reconcilePendingOrders, repairActiveVipRoles } from './services/payment';

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use('/api', (_req, res, next) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  next();
});

app.use(cors({
  origin: '*', // For development, allow all origins
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));
app.set('trust proxy', 1);
app.use(express.json({
  verify: (req: Request & { rawBody?: string }, _res, buffer) => {
    if (req.originalUrl.startsWith('/api/payment/wechat/')) {
      req.rawBody = buffer.toString('utf8')
    }
  },
}));

// Static file serving for uploaded files
app.use('/uploads', express.static(path.join(__dirname, '../uploads'), {
  maxAge: '1d',
  setHeaders: (res) => {
    res.setHeader('Access-Control-Allow-Origin', '*')
    res.setHeader('Access-Control-Allow-Methods', 'GET, HEAD, OPTIONS')
    res.setHeader('Accept-Ranges', 'bytes')
  }
}));


// Public routes (no auth required, for browsing)
app.get('/api/tags', async (req, res) => {
  try {
    const { type } = req.query
    const where: any = {}
    if (type && typeof type === 'string') {
      where.type = type
    }
    const tags = await prisma.tag.findMany({ where, orderBy: { sortOrder: 'asc' } })
    return res.status(200).json(tags)
  } catch (err) {
    return res.status(500).json({ error: '服务器内部错误' })
  }
})

app.get('/api/live-settings', (_req, res) => {
  const fs = require('fs')
  const liveSettingsFilePath = path.resolve(__dirname, '../uploads/live_settings.json')
  const defaultLiveSettings = {
    title: '',
    speaker: '',
    status: 'upcoming',
    startTime: '',
    joinUrl: '',
    description: '',
    liveImages: [],
    workshopTitle: '',
    workshopTime: '',
    workshopLocation: '',
    workshopDescription: '',
    workshopImages: [],
    heroVideoUrl: '',
    communityQrCode: '',
  }



  try {
    if (fs.existsSync(liveSettingsFilePath)) {
      const data = fs.readFileSync(liveSettingsFilePath, 'utf-8')
      return res.status(200).json(JSON.parse(data))
    }
    return res.status(200).json(defaultLiveSettings)
  } catch (err) {
    return res.status(200).json(defaultLiveSettings)
  }
})

app.get('/api/scene-gallery', (_req, res) => {
  const fs = require('fs')
  const galleryFilePath = path.resolve(__dirname, '../uploads/scene_gallery.json')
  try {
    if (!fs.existsSync(galleryFilePath)) return res.status(200).json([])
    const data = JSON.parse(fs.readFileSync(galleryFilePath, 'utf-8'))
    return res.status(200).json(Array.isArray(data) ? data : [])
  } catch {
    return res.status(200).json([])
  }
})

app.get('/api/podcasts', (_req, res) => {
  const fs = require('fs')
  const podcastsFilePath = path.resolve(__dirname, '../uploads/podcasts.json')
  try {
    if (!fs.existsSync(podcastsFilePath)) return res.status(200).json([])
    const data = JSON.parse(fs.readFileSync(podcastsFilePath, 'utf-8'))
    return res.status(200).json(Array.isArray(data) ? data : [])
  } catch {
    return res.status(200).json([])
  }
})


// Routes registry
app.use('/api/auth', authRoutes);
app.use('/api/tutorials', tutorialRoutes);
app.use('/api/coach', coachRoutes);
app.use('/api/progress', progressRoutes);
app.use('/api/demand', demandRoutes);
app.use('/api/payment', paymentRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/upload', uploadRoutes);
app.use('/api/knowledge', knowledgeRoutes);

// Telemetry/Tracking endpoint
app.post('/api/tracking', handleTrackEvent);

// Simple health check endpoint
app.get('/health', (req: Request, res: Response) => {
  res.status(200).json({ status: 'UP', timestamp: new Date().toISOString() });
});

// Default route
app.get('/', (req: Request, res: Response) => {
  res.status(200).send('<h1>AI Academy Backend Server is running.</h1>');
});

// Start listening
app.listen(PORT, () => {
  console.log(`========================================`);
  console.log(`  AI Academy backend running on port ${PORT}`);
  console.log(`  Health check: http://localhost:${PORT}/health`);
  console.log(`  WeChat Pay: ${paymentConfigIsReady() ? 'configured' : 'not configured'}`);
  console.log(`========================================`);

  let paymentMaintenanceRunning = false
  const runPaymentMaintenance = async () => {
    if (paymentMaintenanceRunning) return
    paymentMaintenanceRunning = true
    try {
      await reconcilePendingOrders()
      await closeExpiredOrders()
    } catch (error) {
      console.error('Payment order maintenance failed:', error)
    } finally {
      paymentMaintenanceRunning = false
    }
  }

  void repairActiveVipRoles()
    .then((count) => {
      if (count > 0) console.log(`Repaired ${count} active VIP role(s)`)
    })
    .catch((error) => console.error('VIP role repair failed:', error))

  if (paymentConfigIsReady()) {
    void runPaymentMaintenance()
    const paymentMaintenanceTimer = setInterval(() => void runPaymentMaintenance(), 15_000)
    paymentMaintenanceTimer.unref()
  }
});
