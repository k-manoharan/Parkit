-- AlterTable
ALTER TABLE "ParkingSlot" ADD COLUMN     "polygon_points" JSONB;

-- AlterTable
ALTER TABLE "RawSlotDetection" ADD COLUMN     "polygon_points" JSONB;
