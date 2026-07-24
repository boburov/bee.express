-- AlterTable: extend payment method + add card-transfer verification fields
ALTER TABLE `Order`
    MODIFY `paymentMethod` ENUM('COD', 'CARD') NOT NULL DEFAULT 'COD',
    ADD COLUMN `paymentStatus` ENUM('UNPAID', 'AWAITING_REVIEW', 'VERIFIED', 'REJECTED') NOT NULL DEFAULT 'UNPAID',
    ADD COLUMN `paymentReceiptUrl` VARCHAR(191) NULL,
    ADD COLUMN `paymentReviewedAt` DATETIME(3) NULL,
    ADD COLUMN `paymentReviewNote` TEXT NULL;
