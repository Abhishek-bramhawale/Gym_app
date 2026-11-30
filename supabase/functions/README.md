# Cloudinary Edge Functions

Deploy (from repo root, with Supabase CLI logged in):

```bash
supabase functions deploy cloudinary-sign
supabase functions deploy cloudinary-delete
```

Set secrets (API secret must never go in the Expo app):

```bash
supabase secrets set CLOUDINARY_API_SECRET=your_secret CLOUDINARY_API_KEY=your_key CLOUDINARY_CLOUD_NAME=your_cloud
```

Client already has `EXPO_PUBLIC_CLOUDINARY_API_KEY` and `EXPO_PUBLIC_CLOUDINARY_CLOUD_NAME` in `.env` for URL building; the Edge Functions use the same key/name plus the secret for signing/deletes.
