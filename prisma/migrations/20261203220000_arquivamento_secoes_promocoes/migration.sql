-- Corrige 20261203120000_produtos_arquivados: o schema.prisma também declara archivedAt em SiteSection e
-- Promotion, mas a migration anterior só criou a coluna em Product (erro P2022 em produção).
-- Colunas opcionais, nulas para todos os registros existentes: não apaga nem altera dados.
ALTER TABLE "SiteSection" ADD COLUMN "archivedAt" DATETIME;
ALTER TABLE "Promotion" ADD COLUMN "archivedAt" DATETIME;
