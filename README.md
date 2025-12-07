# Clinic Appointment Calendar App

A simple, single-page Next.js application for viewing, confirming, and updating patient appointments via a calendar interface. Built for a developer challenge, it integrates Supabase for data persistence and a mock phone call feature powered by Web Speech API for voice interactions, with optional AI enhancement via OpenRouter for natural language processing.

## 🚀 Features

- **Interactive Calendar**: Visualize appointments with color-coded status (red: pending, green: confirmed, orange: updated) using `react-big-calendar`.
- **Mock Database**: Stores appointments in Supabase (patient name, phone, time, status).
- **Mock Call Simulation**: Click an appointment to initiate a "phone call" modal with voice synthesis (AI speaks) and recognition (user responds via mic or text fallback).
- **AI Integration**: Uses OpenRouter's free tier for conversational responses—processes user input to confirm/update appointments intelligently (e.g., detects "yes" or "reschedule" via LLM).
- **Seamless Updates**: Confirmation/rescheduling auto-updates Supabase and refreshes the calendar.
- **User-Friendly**: Mobile-responsive UI with Tailwind CSS; handles browser mic/speech support gracefully.

## 🛠 Tech Stack

- **Frontend**: Next.js 14 (App Router), TypeScript, Tailwind CSS, `react-big-calendar` + `date-fns`.
- **Backend/Database**: Supabase (PostgreSQL for appointments table).
- **Voice/Mock Call**: Web Speech API (synthesis & recognition).
- **AI**: OpenRouter API (free models like Nemotron Nano for chat completions).
- **Deployment**: Vercel (one-click from GitHub).

## 📋 Prerequisites

- Node.js 18+.
- Supabase account (free tier).
- OpenRouter API key (free signup at [openrouter.ai](https://openrouter.ai)).

## 🏗 Setup Instructions

1. **Clone & Install**:
   ```bash
   git clone <your-repo-url> calendar-app
   cd calendar-app
   npm install
   ```

2. **Supabase Configuration**:
   - Create a free project at [supabase.com](https://supabase.com).
   - Run this SQL in the Dashboard > SQL Editor to create the table:
     ```sql
     CREATE TABLE appointments (
       id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
       patient_name TEXT NOT NULL,
       phone TEXT NOT NULL,
       appointment_time TIMESTAMPTZ NOT NULL,
       status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'updated'))
     );
     ```
   - Seed sample data (via Table Editor or script):

     | patient_name | phone       | appointment_time          | status  |
     |--------------|-------------|---------------------------|---------|
     | John Doe    | +123456789 | 2025-12-08T10:00:00Z     | pending |
     | Jane Smith  | +198765432 | 2025-12-08T14:00:00Z     | pending |
     | Bob Johnson | +155512345 | 2025-12-09T09:00:00Z     | pending |

   - Copy your project's URL and Anon Key to `.env.local`:
     ```
     NEXT_PUBLIC_SUPABASE_URL=your_url
     NEXT_PUBLIC_SUPABASE_ANON_KEY=your_key
     ```

3. **OpenRouter AI (Optional but Recommended)**:
   - Sign up at [openrouter.ai](https://openrouter.ai) and get a free API key.
   - Add to `.env.local`:
     ```
     NEXT_PUBLIC_OPENROUTER_API_KEY=sk-or-your_key_here
     ```
   - Without it, falls back to simple keyword matching.

4. **Run Locally**:
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000). Grant mic permissions in Chrome for voice features.

5. **Build & Deploy**:
   ```bash
   npm run build
   npm start  # Production mode
   ```
   Deploy to Vercel: Connect GitHub repo → Import project → Deploy (auto-handles env vars).

## 🎮 Usage

1. **View Calendar**: Load the app—see sample appointments as red events (pending).
2. **Initiate Call**: Click an event → "Start Mock Call" in modal.
3. **Interact**:
   - AI greets: "Hello, confirming your appointment with [Name] on [Time]. Is this correct?"
   - Speak/type: "Yes" (confirms → green event) or "No, reschedule" (updates → orange event).
   - AI responds via voice/text, updates Supabase, closes modal, refreshes calendar.
4. **Text Fallback**: If mic unsupported (e.g., Firefox), type responses.

### Example Flow:
- Click John Doe's 10 AM slot.
- Start call → Hear greeting.
- Say "yes" → AI: "Great! Confirmed." → Event turns green.

## 🔍 Mock Call Deep Dive

- **Voice Engine**: Browser's Web Speech API (synthesis for AI speech, recognition for user input).
- **AI Logic**:
  - **Default**: Keyword detection (e.g., "yes" → confirm).
  - **Enhanced (OpenRouter)**: Sends transcript to LLM with prompt: "Confirm/update based on user input." Parses reply for status.
- **Echo Prevention**: Waits 500ms after AI speaks before listening.
- **Error Handling**: Mic fails? Switches to text. API down? Keyword fallback.
- **Extensibility**: Swap OpenRouter for OpenAI/ElevenLabs by updating `callOpenRouter()`.

## 🐛 Troubleshooting

- **No Events?** Seed Supabase table (see Setup). Check console for fetch errors.
- **Mic/Speech Issues?** Use Chrome; allow permissions. Test in incognito.
- **API 404/401?** Verify OpenRouter key/model in env (e.g., `nvidia/nemotron-nano-9b-v2:free`). Check free credits.
- **TS Errors?** Run `npm run lint`. Restart dev server after env changes.
- **Dates Off?** Ensure `appointment_time` is UTC ISO (e.g., `2025-12-08T10:00:00Z`).

## 📖 Development Notes (For Challenge Evaluation)

- **Code Quality**: Modular components, TypeScript types, ESLint clean. Comments explain decisions.
- **UI/UX**: Intuitive modal flow; color-coding for status; responsive design.
- **Functionality**: Full CRUD via Supabase; async updates with refresh.
- **Mock Simulation**: Realistic voice convo; AI adds "wow" factor without complexity.
- **Decisions**:
  - `react-big-calendar`: Lightweight, no heavy deps.
  - Web Speech: Zero-cost mock; OpenRouter for AI (free, unified API).
  - No Auth: Internal tool assumption; add Supabase Auth for prod.
- **Time to Build**: ~3 hours (setup: 30min, core: 1.5hr, polish: 1hr).
- **Scalability**: Easy to add real Twilio calls or reschedule inputs.

## 🤝 Contributing

Fork, PR, or issues welcome! For interview prep: Be ready to walk through `MockCallModal.tsx` (voice + AI flow).

## 📄 License

MIT—feel free to adapt.

**Built By Abrham Tesfaye for the Developer Challenge.**