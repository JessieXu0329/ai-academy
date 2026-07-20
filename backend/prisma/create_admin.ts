import { PrismaClient } from '@prisma/client'
import bcrypt from 'bcryptjs'

const prisma = new PrismaClient()

async function main() {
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
  console.log('Admin user (username: admin, password: admin123) created successfully!')
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect())
