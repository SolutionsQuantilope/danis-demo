-- Which built-in game image (assets/game/p-<art>.webp) a pastry uses when it has no uploaded photo.
ALTER TABLE products ADD COLUMN art TEXT;
UPDATE products SET art = id WHERE id IN ('croissant','beignet','cupcake','part','cookie','tarte','flan','gateau');
