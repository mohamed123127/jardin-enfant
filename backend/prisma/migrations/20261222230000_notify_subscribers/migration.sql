-- Every email left on the coming-soon page, kept even when no event is open.
CREATE TABLE "notify_subscribers" (
    "id" SERIAL NOT NULL,
    "email" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notify_subscribers_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "notify_subscribers_email_key" ON "notify_subscribers"("email");

-- Keep the emails already collected by the events.
INSERT INTO "notify_subscribers" ("email", "createdAt")
SELECT "email", MIN("createdAt") FROM "notify_signups" GROUP BY "email";
