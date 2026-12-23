-- A secret token per subscriber for the unsubscribe link, and whether they still want the emails.
ALTER TABLE "notify_subscribers"
  ADD COLUMN "unsubscribeToken" TEXT NOT NULL DEFAULT replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  ADD COLUMN "isSubscribed" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN "unsubscribedAt" TIMESTAMP(3);

CREATE UNIQUE INDEX "notify_subscribers_unsubscribeToken_key" ON "notify_subscribers"("unsubscribeToken");
