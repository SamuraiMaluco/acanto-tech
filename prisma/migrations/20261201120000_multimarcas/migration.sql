-- Catálogo multimarcas, descontos por produto e favoritos. Só acréscimos: nenhuma coluna ou tabela é removida ou reescrita.
ALTER TABLE "Product" ADD COLUMN "brand" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Product" ADD COLUMN "model" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Product" ADD COLUMN "sku" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Product" ADD COLUMN "priceVisibility" TEXT NOT NULL DEFAULT 'inherit';
ALTER TABLE "Product" ADD COLUMN "publishedAt" DATETIME;
ALTER TABLE "Product" ADD COLUMN "extra" TEXT NOT NULL DEFAULT '{}';
ALTER TABLE "Category" ADD COLUMN "parentId" TEXT;
ALTER TABLE "Category" ADD COLUMN "position" INTEGER NOT NULL DEFAULT 0;
CREATE TABLE "Favorite" (
    "userId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY ("userId", "productId")
);
CREATE INDEX "Favorite_userId_idx" ON "Favorite"("userId");
