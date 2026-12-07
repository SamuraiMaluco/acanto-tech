-- Gerenciamento da biblioteca de mídias: hash de conteúdo (cópias idênticas), revisão do arquivo
-- (substituir imagem tratada) e fila de limpeza do armazenamento. Não apaga nem altera dados:
-- colunas novas são nulas (rev = 0, a chave atual de todos os arquivos) e a tabela nova começa vazia.
ALTER TABLE "Media" ADD COLUMN "sha256" TEXT;
ALTER TABLE "Media" ADD COLUMN "rev" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Media" ADD COLUMN "updatedAt" DATETIME;
CREATE INDEX "Media_sha256_idx" ON "Media"("sha256");
CREATE TABLE "StorageOrphan" (
    "key" TEXT NOT NULL PRIMARY KEY,
    "reason" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
