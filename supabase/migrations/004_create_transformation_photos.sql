-- transformation_photos: before/after gallery (Cloudinary)
create table public.transformation_photos (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.members (id),
  cloudinary_public_id text not null,
  image_url text,
  taken_at timestamptz not null,
  created_at timestamptz not null default now()
);
