import crypto from 'crypto'
import https from 'https'

export async function sendSmsCode(phone: string, code: string): Promise<boolean> {
  const secretId = process.env.TENCENT_SMS_SECRET_ID
  const secretKey = process.env.TENCENT_SMS_SECRET_KEY
  const sdkAppId = process.env.TENCENT_SMS_SDK_APP_ID
  const signName = process.env.TENCENT_SMS_SIGN_NAME
  const templateId = process.env.TENCENT_SMS_TEMPLATE_ID

  // If real Tencent Cloud SMS credentials are provided, send real SMS
  if (secretId && secretKey && sdkAppId && signName && templateId) {
    try {
      const formattedPhone = phone.startsWith('+86') ? phone : `+86${phone}`
      const payload = JSON.stringify({
        PhoneNumberSet: [formattedPhone],
        SmsSdkAppId: sdkAppId,
        SignName: signName,
        TemplateId: templateId,
        TemplateParamSet: [code],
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

      const options = {
        hostname: host,
        path: '/',
        method: 'POST',
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          Host: host,
          Authorization: authorization,
          'X-TC-Action': action,
          'X-TC-Timestamp': timestamp.toString(),
          'X-TC-Version': version,
        },
      }

      return new Promise((resolve) => {
        const req = https.request(options, (res) => {
          let data = ''
          res.on('data', (chunk) => (data += chunk))
          res.on('end', () => {
            try {
              const result = JSON.parse(data)
              const status = result.Response?.SendStatusSet?.[0]
              if (status?.Code === 'Ok') {
                console.log(`[Tencent Cloud SMS SUCCESS] Code ${code} sent to ${phone}`)
                resolve(true)
              } else {
                console.error('[Tencent Cloud SMS FAIL]', result)
                resolve(false)
              }
            } catch (e) {
              console.error('[Tencent Cloud SMS Parse Error]', e)
              resolve(false)
            }
          })
        })

        req.on('error', (e) => {
          console.error('[Tencent Cloud SMS Network Error]', e)
          resolve(false)
        })

        req.write(payload)
        req.end()
      })
    } catch (err) {
      console.error('[Tencent Cloud SMS Exception]', err)
      return false
    }
  }

  // Dev mode log
  console.log(`[DEV SMS] Code for ${phone}: ${code}`)
  return true
}
