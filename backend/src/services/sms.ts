import crypto from 'crypto'
import https from 'https'

export function isTencentSmsConfigured(): boolean {
  return Boolean(
    process.env.TENCENT_SMS_SECRET_ID &&
      process.env.TENCENT_SMS_SECRET_KEY &&
      process.env.TENCENT_SMS_SDK_APP_ID &&
      process.env.TENCENT_SMS_SIGN_NAME &&
      process.env.TENCENT_SMS_TEMPLATE_ID,
  )
}

/**
 * Send a verification code through Tencent Cloud SMS.
 * The configured template has two parameters: code and expiry in minutes.
 * In local development, an unconfigured SMS service falls back to logging.
 */
export async function sendSmsCode(phone: string, code: string, expiresMinutes: number): Promise<boolean> {
  const secretId = process.env.TENCENT_SMS_SECRET_ID
  const secretKey = process.env.TENCENT_SMS_SECRET_KEY
  const sdkAppId = process.env.TENCENT_SMS_SDK_APP_ID
  const signName = process.env.TENCENT_SMS_SIGN_NAME
  const templateId = process.env.TENCENT_SMS_TEMPLATE_ID
  const region = process.env.TENCENT_SMS_REGION || 'ap-guangzhou'

  if (!isTencentSmsConfigured()) {
    if (process.env.NODE_ENV === 'production') {
      console.error('[Tencent Cloud SMS] Missing SMS configuration in production')
      return false
    }
    console.log(`[DEV SMS] Code for ${phone}: ${code}`)
    return true
  }

  try {
    const formattedPhone = phone.startsWith('+86') ? phone : `+86${phone}`
    const payload = JSON.stringify({
      PhoneNumberSet: [formattedPhone],
      SmsSdkAppId: sdkAppId,
      SignName: signName,
      TemplateId: templateId,
      TemplateParamSet: [code, String(expiresMinutes)],
    })

    const host = 'sms.tencentcloudapi.com'
    const service = 'sms'
    const action = 'SendSms'
    const version = '2021-01-11'
    const timestamp = Math.floor(Date.now() / 1000)
    const date = new Date(timestamp * 1000).toISOString().split('T')[0]

    const canonicalHeaders = `content-type:application/json; charset=utf-8\nhost:${host}\nx-tc-action:${action.toLowerCase()}\n`
    const signedHeaders = 'content-type;host;x-tc-action'
    const hashedRequestPayload = crypto.createHash('sha256').update(payload).digest('hex')
    const canonicalRequest = `POST\n/\n\n${canonicalHeaders}\n${signedHeaders}\n${hashedRequestPayload}`

    const credentialScope = `${date}/${service}/tc3_request`
    const hashedCanonicalRequest = crypto.createHash('sha256').update(canonicalRequest).digest('hex')
    const stringToSign = `TC3-HMAC-SHA256\n${timestamp}\n${credentialScope}\n${hashedCanonicalRequest}`

    const kDate = crypto.createHmac('sha256', `TC3${secretKey}`).update(date).digest()
    const kService = crypto.createHmac('sha256', kDate).update(service).digest()
    const kSigning = crypto.createHmac('sha256', kService).update('tc3_request').digest()
    const signature = crypto.createHmac('sha256', kSigning).update(stringToSign).digest('hex')
    const authorization = `TC3-HMAC-SHA256 Credential=${secretId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`

    return await new Promise((resolve) => {
      const req = https.request(
        {
          hostname: host,
          path: '/',
          method: 'POST',
          timeout: 10_000,
          headers: {
            'Content-Type': 'application/json; charset=utf-8',
            Host: host,
            Authorization: authorization,
            'X-TC-Action': action,
            'X-TC-Region': region,
            'X-TC-Timestamp': timestamp.toString(),
            'X-TC-Version': version,
          },
        },
        (res) => {
          let data = ''
          res.setEncoding('utf8')
          res.on('data', (chunk) => (data += chunk))
          res.on('end', () => {
            try {
              const result = JSON.parse(data)
              const status = result.Response?.SendStatusSet?.[0]
              if (status?.Code === 'Ok') {
                console.log(`[Tencent Cloud SMS SUCCESS] Sent to ${phone}`)
                resolve(true)
                return
              }
              console.error('[Tencent Cloud SMS FAIL]', result.Response?.Error || result)
              resolve(false)
            } catch (error) {
              console.error('[Tencent Cloud SMS Parse Error]', error)
              resolve(false)
            }
          })
        },
      )

      req.on('timeout', () => req.destroy(new Error('Tencent SMS request timed out')))
      req.on('error', (error) => {
        console.error('[Tencent Cloud SMS Network Error]', error)
        resolve(false)
      })
      req.write(payload)
      req.end()
    })
  } catch (error) {
    console.error('[Tencent Cloud SMS Exception]', error)
    return false
  }
}
