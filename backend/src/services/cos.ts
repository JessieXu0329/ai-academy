import COS from 'cos-nodejs-sdk-v5'
import path from 'path'

const cos = new COS({
  SecretId: process.env.COS_SECRET_ID,
  SecretKey: process.env.COS_SECRET_KEY,
})

/**
 * Uploads a file buffer directly to Tencent Cloud COS.
 * Returns the public HTTPS URL of the uploaded object.
 */
export const uploadFileToCos = (
  fileBuffer: Buffer,
  originalName: string,
  mimeType: string
): Promise<string> => {
  return new Promise((resolve, reject) => {
    const ext = path.extname(originalName)
    const unique = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
    const uniqueFileName = `${unique}${ext}`

    const bucket = process.env.COS_BUCKET || ''
    const region = process.env.COS_REGION || ''

    if (!bucket || !region) {
      return reject(new Error('COS_BUCKET or COS_REGION is not configured.'))
    }

    cos.putObject(
      {
        Bucket: bucket,
        Region: region,
        Key: `uploads/${uniqueFileName}`,
        Body: fileBuffer,
        ContentType: mimeType,
      },
      (err: any, data: any) => {
        if (err) {
          reject(err)
        } else {
          // Normalize the location URL to always start with https://
          const location = data.Location || ''
          const url = location.startsWith('http') ? location : `https://${location}`
          resolve(url)
        }
      }
    )
  })
}
