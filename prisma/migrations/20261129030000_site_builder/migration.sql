-- Construtor de conteúdo ("Personalizar site"), promoções e vídeos próprios.
-- Somente criação de tabelas e colunas novas com valor padrão: nada existente é alterado ou removido.
ALTER TABLE "Media" ADD COLUMN "kind" TEXT NOT NULL DEFAULT 'image';
ALTER TABLE "Media" ADD COLUMN "mime" TEXT NOT NULL DEFAULT 'image/webp';
ALTER TABLE "Media" ADD COLUMN "size" INTEGER NOT NULL DEFAULT 0;
CREATE TABLE "SiteSection" ("id" TEXT NOT NULL PRIMARY KEY,"draft" TEXT NOT NULL,"live" TEXT,"position" INTEGER NOT NULL DEFAULT 0,"hidden" BOOLEAN NOT NULL DEFAULT false,"publishedAt" DATETIME,"createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,"updatedAt" DATETIME NOT NULL);
CREATE INDEX "SiteSection_position_idx" ON "SiteSection"("position");
CREATE TABLE "Promotion" ("id" TEXT NOT NULL PRIMARY KEY,"draft" TEXT NOT NULL,"live" TEXT,"position" INTEGER NOT NULL DEFAULT 0,"publishedAt" DATETIME,"createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,"updatedAt" DATETIME NOT NULL);
CREATE TABLE "ContentVersion" ("id" TEXT NOT NULL PRIMARY KEY,"kind" TEXT NOT NULL,"refId" TEXT NOT NULL,"action" TEXT NOT NULL,"payload" TEXT NOT NULL,"actor" TEXT NOT NULL,"createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE INDEX "ContentVersion_kind_refId_createdAt_idx" ON "ContentVersion"("kind","refId","createdAt");
