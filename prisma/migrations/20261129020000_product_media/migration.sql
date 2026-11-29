-- Galeria de fotos, vídeo e selo personalizado por produto. Apenas acréscimos: nenhum dado existente é alterado.
ALTER TABLE "Product" ADD COLUMN "badge" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Product" ADD COLUMN "gallery" TEXT NOT NULL DEFAULT '[]';
ALTER TABLE "Product" ADD COLUMN "videoId" TEXT NOT NULL DEFAULT '';
