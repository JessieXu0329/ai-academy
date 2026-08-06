import { PrismaClient } from '@prisma/client'
import bcrypt from 'bcryptjs'

const prisma = new PrismaClient()

async function main() {
  const username = process.env.ADMIN_USERNAME?.trim() || 'admin'
  const password = process.env.ADMIN_PASSWORD

  if (!password || password.length < 12) {
    throw new Error('ADMIN_PASSWORD must be set and contain at least 12 characters')
  }

  const adminPasswordHash = await bcrypt.hash(password, 10)
  await prisma.user.upsert({
    where: { username },
    update: { passwordHash: adminPasswordHash, role: 'admin' },
    create: {
      username,
      passwordHash: adminPasswordHash,
      nickname: '超级管理员',
      role: 'admin',
    },
  })
  console.log(`Admin user "${username}" created or updated successfully`)
}

main()
  .catch((error) => {
    console.error(error)
    process.exitCode = 1
  })
  .finally(() => prisma.$disconnect())
