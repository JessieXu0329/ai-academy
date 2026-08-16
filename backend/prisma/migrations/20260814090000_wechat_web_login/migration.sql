-- Store the stable identities returned by WeChat Open Platform website login.
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "wechat_open_id" TEXT;
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "wechat_union_id" TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS "users_wechat_open_id_key" ON "users"("wechat_open_id");
CREATE UNIQUE INDEX IF NOT EXISTS "users_wechat_union_id_key" ON "users"("wechat_union_id");
