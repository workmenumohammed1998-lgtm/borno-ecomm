-- Run once if the product-images bucket has an image-only restriction.
-- This keeps the existing public bucket and raises its limit to 50 MB,
-- while allowing both existing images and promotion videos.
update storage.buckets
set
  file_size_limit = 52428800,
  allowed_mime_types = array['image/*', 'video/*']::text[]
where id = 'product-images';
