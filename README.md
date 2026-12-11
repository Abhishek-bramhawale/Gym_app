# GYM MANAGEMENT APP

Expo / React Native gym management app for owners — members, payments, reminders, and WhatsApp templates.

## UI showcase

| Home | Members |
|:---:|:---:|
| ![Home](assets/images/UI/IMG_20261208_161106.jpg) | ![Members](assets/images/UI/IMG_20261208_160853.jpg) |

| Member profile | Payments |
|:---:|:---:|
| ![Member profile](assets/images/UI/IMG_20261208_160937.jpg) | ![Payments](assets/images/UI/IMG_20261208_161028.jpg) |

| More |
|:---:|
| ![More](assets/images/UI/IMG_20261208_161153.jpg) |

## Get started

1. Install dependencies

   ```bash
   npm install
   ```

2. Create a local `.env` (gitignored) with:

   ```bash
   EXPO_PUBLIC_SUPABASE_URL=...
   EXPO_PUBLIC_SUPABASE_ANON_KEY=...
   EXPO_PUBLIC_CLOUDINARY_CLOUD_NAME=...
   EXPO_PUBLIC_CLOUDINARY_API_KEY=...
   ```

   Preview/production builds use the matching **EAS environment** secrets (not this file).

3. Start the app

   ```bash
   npm start
   # or
   npx expo start
   ```

   If PowerShell blocks `npx` (`running scripts is disabled` / `npx.ps1`):

   ```bash
   npx.cmd expo start
   ```

Routes live under `src/app/` ([Expo Router](https://docs.expo.dev/router/introduction)).

## Commands

Use `eas` if installed globally (`npm i -g eas-cli`), or `npx eas-cli@latest` instead of `eas`.

### Local development

```bash
npm install                          # install deps
npm start                            # Expo dev server
npx expo start --android             # open Android
npx expo start --ios                 # open iOS (macOS)
npx expo start --web                 # web
```

### Quality & deps

```bash
npx expo lint                        # lint
npx tsc --noEmit                     # typecheck
npx expo-doctor                      # diagnose Expo / dependency issues
npx expo install <package>           # add a package (SDK-compatible version)
npx expo install --fix              # fix incompatible Expo package versions
```

### EAS login

```bash
eas login
eas whoami
```

### APK / AAB builds (EAS)

Profiles are in `eas.json`. Preview APK is **arm64-only**, minified, for smaller size.

```bash
# Internal preview APK (channel: preview) — usual installable build
eas build --platform android --profile preview

# Dev client APK (channel: development)
eas build --platform android --profile development

# Store AAB (channel: production)
eas build --platform android --profile production

# Optional: iOS
eas build --platform ios --profile preview

# List / open builds
eas build:list
eas build:view
```

Non-interactive:

```bash
eas build --platform android --profile preview --non-interactive
```

### OTA updates (EAS Update)

Ship JS/asset changes **without** a new APK. Channel must match the build profile that produced the installed app. `runtimeVersion` follows `appVersion` in `app.json` — bumping app `version` requires a new native build before OTAs apply.

```bash
# Push OTA to devices on the preview channel (typical for preview APKs)
eas update --channel preview --message "Describe the change" --environment preview

# Development channel
eas update --channel development --message "Describe the change" --environment development

# Production channel
eas update --channel production --message "Describe the change" --environment production

# List published updates
eas update:list
```

In the app: **More → App updates → Check / Download & restart**. Toast/notification also fires after login when an update is available.

### Store submit (optional)

```bash
eas submit --platform android --profile production
```

### Supabase (backend)

```bash
# Link project (once)
npx supabase link --project-ref <project-ref>

# Apply migrations (from supabase/migrations)
npx supabase db push

# Deploy edge functions (e.g. daily-reminders, cloudinary-sign)
npx supabase functions deploy daily-reminders
npx supabase functions deploy cloudinary-sign
npx supabase functions deploy cloudinary-delete
npx supabase functions deploy usage-stats
```

Secrets for functions / cron live in the Supabase dashboard (not in git). GitHub Actions weekly DB backup uses repo **Actions secrets** (`SUPABASE_DB_URL`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`).

## Learn more

- [Expo docs](https://docs.expo.dev/)
- [EAS Build](https://docs.expo.dev/build/introduction/)
- [EAS Update](https://docs.expo.dev/eas-update/introduction/)
- [Expo Router](https://docs.expo.dev/router/introduction/)
