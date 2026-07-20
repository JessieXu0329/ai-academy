import { Request, Response } from 'express'
import prisma from '../services/prisma'

export const localTrackingLogs: any[] = []

export async function handleTrackEvent(req: Request, res: Response) {
  const { event_name, properties, user_id } = req.body

  if (!event_name) {
    return res.status(400).json({ error: '事件名称为必填项' })
  }

  try {
    await prisma.trackingEvent.create({
      data: {
        eventName: event_name,
        properties: properties || {},
        userId: user_id || null,
      },
    })
    return res.status(200).json({ success: true })
  } catch (err) {
    // Fallback to memory
    const logEntry = {
      event_name,
      properties: properties || {},
      user_id: user_id || null,
      created_at: new Date().toISOString(),
    }

    console.log(`[Tracking] ${event_name}:`, JSON.stringify(logEntry))
    localTrackingLogs.push(logEntry)
    if (localTrackingLogs.length > 500) localTrackingLogs.shift()

    return res.status(200).json({ success: true, fallback: true })
  }
}
