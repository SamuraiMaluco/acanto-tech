-- Fotos tratadas na biblioteca de mídias (remoção de fundo): a nova mídia guarda a original e os ajustes.
-- Colunas opcionais, nulas para todas as mídias existentes: não apaga nem altera dados.
ALTER TABLE "Media" ADD COLUMN "sourceId" TEXT;
ALTER TABLE "Media" ADD COLUMN "edit" TEXT;
CREATE INDEX "Media_sourceId_idx" ON "Media"("sourceId");
