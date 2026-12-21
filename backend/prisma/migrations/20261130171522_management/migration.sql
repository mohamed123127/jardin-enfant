-- CreateEnum
CREATE TYPE "DeliveryType" AS ENUM ('home', 'desk');

-- CreateEnum
CREATE TYPE "OrderStatus" AS ENUM ('pending', 'confirmed', 'shipped', 'delivered', 'cancelled', 'returned');

-- CreateEnum
CREATE TYPE "TransactionType" AS ENUM ('income', 'expense');

-- CreateTable
CREATE TABLE "admins" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "admins_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "wilayas" (
    "id" INTEGER NOT NULL,
    "nameFr" TEXT NOT NULL,
    "nameAr" TEXT NOT NULL,
    "homeFee" INTEGER NOT NULL DEFAULT 0,
    "deskFee" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "wilayas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "orders" (
    "id" SERIAL NOT NULL,
    "customerName" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "wilayaId" INTEGER NOT NULL,
    "commune" TEXT NOT NULL,
    "address" TEXT,
    "deliveryType" "DeliveryType" NOT NULL,
    "subtotal" INTEGER NOT NULL,
    "deliveryFee" INTEGER NOT NULL,
    "total" INTEGER NOT NULL,
    "status" "OrderStatus" NOT NULL DEFAULT 'pending',
    "note" TEXT,
    "deliveredAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "orders_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "order_items" (
    "id" SERIAL NOT NULL,
    "orderId" INTEGER NOT NULL,
    "variantId" INTEGER,
    "productId" INTEGER,
    "productName" TEXT NOT NULL,
    "sizeName" TEXT NOT NULL,
    "colorName" TEXT NOT NULL,
    "unitPrice" INTEGER NOT NULL,
    "unitCost" INTEGER NOT NULL,
    "quantity" INTEGER NOT NULL,

    CONSTRAINT "order_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "transactions" (
    "id" SERIAL NOT NULL,
    "type" "TransactionType" NOT NULL,
    "category" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    "note" TEXT,
    "date" DATE NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "transactions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "admins_email_key" ON "admins"("email");

-- CreateIndex
CREATE INDEX "orders_status_createdAt_idx" ON "orders"("status", "createdAt");

-- CreateIndex
CREATE INDEX "orders_phone_idx" ON "orders"("phone");

-- CreateIndex
CREATE INDEX "orders_createdAt_idx" ON "orders"("createdAt");

-- CreateIndex
CREATE INDEX "order_items_orderId_idx" ON "order_items"("orderId");

-- CreateIndex
CREATE INDEX "transactions_date_idx" ON "transactions"("date");

-- AddForeignKey
ALTER TABLE "orders" ADD CONSTRAINT "orders_wilayaId_fkey" FOREIGN KEY ("wilayaId") REFERENCES "wilayas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_variantId_fkey" FOREIGN KEY ("variantId") REFERENCES "variants"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- The 69 wilayas. Delivery fees start at 0 and are set in the dashboard.
INSERT INTO "wilayas" ("id", "nameFr", "nameAr") VALUES
  (1, 'Adrar', 'أدرار'),
  (2, 'Chlef', 'الشلف'),
  (3, 'Laghouat', 'الأغواط'),
  (4, 'Oum El Bouaghi', 'أم البواقي'),
  (5, 'Batna', 'باتنة'),
  (6, 'Béjaïa', 'بجاية'),
  (7, 'Biskra', 'بسكرة'),
  (8, 'Béchar', 'بشار'),
  (9, 'Blida', 'البليدة'),
  (10, 'Bouira', 'البويرة'),
  (11, 'Tamanrasset', 'تمنراست'),
  (12, 'Tébessa', 'تبسة'),
  (13, 'Tlemcen', 'تلمسان'),
  (14, 'Tiaret', 'تيارت'),
  (15, 'Tizi Ouzou', 'تيزي وزو'),
  (16, 'Alger', 'الجزائر'),
  (17, 'Djelfa', 'الجلفة'),
  (18, 'Jijel', 'جيجل'),
  (19, 'Sétif', 'سطيف'),
  (20, 'Saïda', 'سعيدة'),
  (21, 'Skikda', 'سكيكدة'),
  (22, 'Sidi Bel Abbès', 'سيدي بلعباس'),
  (23, 'Annaba', 'عنابة'),
  (24, 'Guelma', 'قالمة'),
  (25, 'Constantine', 'قسنطينة'),
  (26, 'Médéa', 'المدية'),
  (27, 'Mostaganem', 'مستغانم'),
  (28, 'M''Sila', 'المسيلة'),
  (29, 'Mascara', 'معسكر'),
  (30, 'Ouargla', 'ورقلة'),
  (31, 'Oran', 'وهران'),
  (32, 'El Bayadh', 'البيض'),
  (33, 'Illizi', 'إليزي'),
  (34, 'Bordj Bou Arréridj', 'برج بوعريريج'),
  (35, 'Boumerdès', 'بومرداس'),
  (36, 'El Tarf', 'الطارف'),
  (37, 'Tindouf', 'تندوف'),
  (38, 'Tissemsilt', 'تيسمسيلت'),
  (39, 'El Oued', 'الوادي'),
  (40, 'Khenchela', 'خنشلة'),
  (41, 'Souk Ahras', 'سوق أهراس'),
  (42, 'Tipaza', 'تيبازة'),
  (43, 'Mila', 'ميلة'),
  (44, 'Aïn Defla', 'عين الدفلى'),
  (45, 'Naâma', 'النعامة'),
  (46, 'Aïn Témouchent', 'عين تموشنت'),
  (47, 'Ghardaïa', 'غرداية'),
  (48, 'Relizane', 'غليزان'),
  (49, 'Timimoun', 'تيميمون'),
  (50, 'Bordj Badji Mokhtar', 'برج باجي مختار'),
  (51, 'Ouled Djellal', 'أولاد جلال'),
  (52, 'Béni Abbès', 'بني عباس'),
  (53, 'In Salah', 'عين صالح'),
  (54, 'In Guezzam', 'عين قزام'),
  (55, 'Touggourt', 'تقرت'),
  (56, 'Djanet', 'جانت'),
  (57, 'El M''Ghair', 'المغير'),
  (58, 'El Menia', 'المنيعة'),
  (59, 'Aflou', 'أفلو'),
  (60, 'Barika', 'بريكة'),
  (61, 'Ksar Chellala', 'قصر الشلالة'),
  (62, 'Messaad', 'مسعد'),
  (63, 'Aïn Oussara', 'عين وسارة'),
  (64, 'Bou Saâda', 'بوسعادة'),
  (65, 'El Abiodh Sidi Cheikh', 'الأبيض سيدي الشيخ'),
  (66, 'El Kantara', 'القنطرة'),
  (67, 'Bir El Ater', 'بئر العاتر'),
  (68, 'Ksar El Boukhari', 'قصر البخاري'),
  (69, 'El Aricha', 'العريشة');
