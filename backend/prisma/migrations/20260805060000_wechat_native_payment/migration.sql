-- AlterTable
ALTER TABLE "users" ADD COLUMN     "subscription_expires_at" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "payment_orders" (
    "id" TEXT NOT NULL,
    "out_trade_no" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "plan_type" TEXT NOT NULL DEFAULT 'yearly',
    "amount" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'CREATING',
    "code_url" TEXT,
    "transaction_id" TEXT,
    "notification_id" TEXT,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "paid_at" TIMESTAMP(3),
    "vip_start_at" TIMESTAMP(3),
    "vip_end_at" TIMESTAMP(3),
    "refund_no" TEXT,
    "refund_id" TEXT,
    "refund_status" TEXT,
    "refunded_at" TIMESTAMP(3),
    "last_checked_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "payment_orders_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "free_tutorial_accesses" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "tutorial_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "free_tutorial_accesses_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "payment_orders_out_trade_no_key" ON "payment_orders"("out_trade_no");

-- CreateIndex
CREATE UNIQUE INDEX "payment_orders_transaction_id_key" ON "payment_orders"("transaction_id");

-- CreateIndex
CREATE UNIQUE INDEX "payment_orders_notification_id_key" ON "payment_orders"("notification_id");

-- CreateIndex
CREATE UNIQUE INDEX "payment_orders_refund_no_key" ON "payment_orders"("refund_no");

-- CreateIndex
CREATE UNIQUE INDEX "payment_orders_refund_id_key" ON "payment_orders"("refund_id");

-- CreateIndex
CREATE INDEX "payment_orders_user_id_status_idx" ON "payment_orders"("user_id", "status");

-- CreateIndex
CREATE INDEX "payment_orders_status_expires_at_idx" ON "payment_orders"("status", "expires_at");

-- CreateIndex
CREATE INDEX "free_tutorial_accesses_user_id_created_at_idx" ON "free_tutorial_accesses"("user_id", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "free_tutorial_accesses_user_id_tutorial_id_key" ON "free_tutorial_accesses"("user_id", "tutorial_id");

-- AddForeignKey
ALTER TABLE "payment_orders" ADD CONSTRAINT "payment_orders_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "free_tutorial_accesses" ADD CONSTRAINT "free_tutorial_accesses_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "free_tutorial_accesses" ADD CONSTRAINT "free_tutorial_accesses_tutorial_id_fkey" FOREIGN KEY ("tutorial_id") REFERENCES "tutorials"("id") ON DELETE CASCADE ON UPDATE CASCADE;
