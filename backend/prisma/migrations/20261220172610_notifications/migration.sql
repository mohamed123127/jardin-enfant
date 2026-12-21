-- CreateEnum
CREATE TYPE "NotifyEventType" AS ENUM ('store_opening', 'promotion', 'new_collection', 'other');

-- CreateEnum
CREATE TYPE "NotifySignupStatus" AS ENUM ('pending', 'sent', 'failed');

-- CreateTable
CREATE TABLE "notify_events" (
    "id" SERIAL NOT NULL,
    "type" "NotifyEventType" NOT NULL,
    "title" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "sendAt" TIMESTAMP(3) NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT false,
    "sentAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notify_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notify_signups" (
    "id" SERIAL NOT NULL,
    "eventId" INTEGER NOT NULL,
    "email" TEXT NOT NULL,
    "status" "NotifySignupStatus" NOT NULL DEFAULT 'pending',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "error" TEXT,
    "sentAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notify_signups_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "notify_signups_eventId_status_idx" ON "notify_signups"("eventId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "notify_signups_eventId_email_key" ON "notify_signups"("eventId", "email");

-- AddForeignKey
ALTER TABLE "notify_signups" ADD CONSTRAINT "notify_signups_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "notify_events"("id") ON DELETE CASCADE ON UPDATE CASCADE;
