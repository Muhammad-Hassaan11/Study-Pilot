# Groq planner, text and voice setup

Typed planning, text replies and voice-transcript planning use Groq chat completions
with strict structured output. Plans
still pass the existing parser, domain validation, conflict checks and atomic save.

In the Supabase project used by `mobile/.env.local`, set Edge Functions secrets:

| Secret | Value |
| --- | --- |
| GROQ_API_KEY | A private Groq API key for planning and voice transcription |
| AI_PLANNER_GROQ_MODEL | Optional; defaults to openai/gpt-oss-120b. Must support strict structured output |
| AI_PLANNER_ENABLED | true |
| AI_WRITES_ENABLED | true to save planner changes |
| AI_TRANSCRIPTION_MODEL | whisper-large-v3-turbo |
| AI_VOICE_ENABLED | true to enable Groq voice transcription |

Do not put provider keys in source control or EXPO_PUBLIC variables. Rotate keys
shared in chat. Enable model access and check quota in your Groq organization.
Legacy GEMINI_API_KEY and AI_PLANNER_MODEL are ignored by this version. There is
no automatic Gemini fallback. Existing Groq voice credentials can serve both paths.
Planning uses one attempt, a 45-second timeout and a 4,096 completion-token cap;
provider quota errors ask the user to retry later. Free request and token limits
apply across the organization, not per user of StudyPilot.

From the repository root:

```powershell
cd backend
npx supabase login
npx supabase link --project-ref YOUR_PROJECT_REF
npx supabase migration list
npx supabase db push --dry-run
# Review pending migrations before applying them:
npx supabase db push
node scripts/prepare-ai-function.mjs
npx.cmd supabase functions deploy mobile-ai-planner --use-api
```

Apply missing migrations in order through `202610110009_mobile_ai_planner.sql`.
Before every deployment, run `prepare-ai-function.mjs` to refresh the generated
domain modules under `_shared/domain`. This keeps uploads inside the function
directory and avoids Windows CLI errors reading `../mobile` files. `--use-api`
bundles remotely without Docker. `node scripts/prepare-ai-function.mjs --check`
verifies that the deployment copies match the mobile source.
Do not replay existing migrations. Sign in with Google, reopen the AI screen and
try "Add a task to revise chapter 3 tomorrow". Verify the item and its Undo action.
If unavailable, inspect the function's response and Supabase Edge Function logs.

Voice transcription uses Groq with GROQ_API_KEY and AI_VOICE_ENABLED=true.
Keep AI_PLANNER_ENABLED=true: Groq interprets the resulting transcript too.
No OpenAI API key is required. Update any old AI_TRANSCRIPTION_MODEL=whisper-1
setting to whisper-large-v3-turbo. Recordings remain limited to 10 MB and 60 seconds.
Voice input currently requests English transcription. To test, allow microphone
access and say "Add a task to revise chapter 3 tomorrow", then verify the saved item.
Spoken replies use the existing device speech feature.

Planning API reference: https://console.groq.com/docs/structured-outputs

Migration spec: [Phase 6](../../../../mobile/specs/010-ai-planner/phase-6-groq-migration.md).
No new database migration is introduced by this provider switch. For an existing
installation whose migrations are current, configure the secrets, refresh domain
copies and deploy the function. Test typed creation, clarification, read-only text,
voice creation, overlap confirmation, replay and Undo before release.

Voice API reference: https://console.groq.com/docs/speech-to-text
