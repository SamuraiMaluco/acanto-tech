-- Arquivamento de produtos: coluna opcional, nula para todos os produtos existentes (não destrutiva).
ALTER TABLE "Product" ADD COLUMN "archivedAt" DATETIME;
