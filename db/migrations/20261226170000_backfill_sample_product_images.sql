UPDATE products AS p
JOIN (
  SELECT 'DU-001' AS sku,
         'https://res.cloudinary.com/ds7s204b4/image/upload/v1798306155/inventory/c2034505-e235-48cd-9d1e-83f151f904aa.webp' AS image_url,
         'inventory/c2034505-e235-48cd-9d1e-83f151f904aa' AS image_public_id
  UNION ALL
  SELECT 'DU-002' AS sku,
         'https://res.cloudinary.com/ds7s204b4/image/upload/v1798306159/inventory/1931d7d2-0a50-4428-95cc-702b952497a7.webp' AS image_url,
         'inventory/1931d7d2-0a50-4428-95cc-702b952497a7' AS image_public_id
  UNION ALL
  SELECT 'DU-003' AS sku,
         'https://res.cloudinary.com/ds7s204b4/image/upload/v1798306160/inventory/699c6e80-eae3-4bf4-a2b1-ce9c5de616ab.webp' AS image_url,
         'inventory/699c6e80-eae3-4bf4-a2b1-ce9c5de616ab' AS image_public_id
  UNION ALL
  SELECT 'BK-001' AS sku,
         'https://res.cloudinary.com/ds7s204b4/image/upload/v1798306162/inventory/aec870e5-a841-45e3-9a18-80ef2b95510a.webp' AS image_url,
         'inventory/aec870e5-a841-45e3-9a18-80ef2b95510a' AS image_public_id
  UNION ALL
  SELECT 'BK-002' AS sku,
         'https://res.cloudinary.com/ds7s204b4/image/upload/v1798306163/inventory/276a01ba-a4d0-4606-bc01-ffefe87e5dc1.webp' AS image_url,
         'inventory/276a01ba-a4d0-4606-bc01-ffefe87e5dc1' AS image_public_id
  UNION ALL
  SELECT 'GV-001' AS sku,
         'https://res.cloudinary.com/ds7s204b4/image/upload/v1798306164/inventory/dd019769-62d6-454a-999f-e109cdccbec0.webp' AS image_url,
         'inventory/dd019769-62d6-454a-999f-e109cdccbec0' AS image_public_id
  UNION ALL
  SELECT 'GV-002' AS sku,
         'https://res.cloudinary.com/ds7s204b4/image/upload/v1798306166/inventory/f5cec6d9-c0ec-404e-a6a6-bf742840b7b0.webp' AS image_url,
         'inventory/f5cec6d9-c0ec-404e-a6a6-bf742840b7b0' AS image_public_id
  UNION ALL
  SELECT 'GV-003' AS sku,
         'https://res.cloudinary.com/ds7s204b4/image/upload/v1798306168/inventory/c26b4cf8-e3fa-46a6-8e03-7b7c00416999.webp' AS image_url,
         'inventory/c26b4cf8-e3fa-46a6-8e03-7b7c00416999' AS image_public_id
  UNION ALL
  SELECT 'GD-001' AS sku,
         'https://res.cloudinary.com/ds7s204b4/image/upload/v1798306170/inventory/d4a1e90c-8214-451a-b0ea-78356bae16ac.webp' AS image_url,
         'inventory/d4a1e90c-8214-451a-b0ea-78356bae16ac' AS image_public_id
  UNION ALL
  SELECT 'GD-002' AS sku,
         'https://res.cloudinary.com/ds7s204b4/image/upload/v1798306171/inventory/7980e141-1cf1-463e-9370-4a877b069c1f.webp' AS image_url,
         'inventory/7980e141-1cf1-463e-9370-4a877b069c1f' AS image_public_id
) AS sample ON p.sku = sample.sku
SET p.image_url = sample.image_url,
    p.image_public_id = sample.image_public_id
WHERE COALESCE(TRIM(p.image_url), '') = ''
  AND COALESCE(TRIM(p.image_public_id), '') = '';
