import { PrismaClient } from '@prisma/client'
const prisma = new PrismaClient()

async function main() {
  const tutorials = await prisma.tutorial.findMany({
    include: {
      tags: true
    }
  })
  console.log('--- ALL TUTORIALS ---')
  console.dir(tutorials, { depth: null })
  console.log('---------------------')
}

main().finally(() => prisma.$disconnect())
