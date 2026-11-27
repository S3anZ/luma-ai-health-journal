<p align="center">
  <img src="./public/luma-logo.png" alt="Luma Logo" width="72" height="72" />
</p>

<h1 align="center">Luma — AI Health Companion</h1>

<p align="center">
  A calm, clinical field journal for organizing symptoms, exploring general health information, tracking longitudinal patterns, and preparing structured consultation notes for licensed clinicians.
</p>

> **Medical Disclaimer:** Luma provides personal health organization and general health information—it is **not** a substitute for professional medical diagnosis, triage, or emergency care. If you experience urgent red-flag symptoms, contact local emergency services immediately.

---

## Key Capabilities

- **Conversational Health Companion (`/conversation`)**
  - **Progressive Multi-Turn Intake**: Tracks extracted symptoms, onset, severity, triggers, and prior relief across turns so the companion avoids repeating questions.
  - **Structured Assessments**: Generates scannable 4-section assessments (**Assessment Summary**, **Likely Possibilities**, **What May Help Now**, **When to Seek Care Promptly**) alongside 1–3 **Suggested Consultation Notes** users can **Add** or **Reject**.
  - **Interactive Context Controls**: Inline 1–5 severity/intensity picker when asked, one-time Quick Context Insertion chips, optional vitals attachment (`BP`, `HR`, `Temp`) with inline validation, and urgent red-flag keyword alerts.
  - **Multi-Layer Domain Safeguards**: Input size checks, prompt-injection detection, off-topic filtering (blocks recipes, coding, trivia, etc. while permitting health-context questions), and safety-first system policies.
- **Dual LLM Support (Local + Cloud)**
  - **Local Ollama (`MedAIBase/MedGemma1.5:4b-it-q8_0`)**: Run private, offline clinical reasoning locally via Ollama.
  - **Cloud Groq (`openai/gpt-oss-120b` / `qwen/qwen3.8-27b`)**: Low-latency cloud inference with automatic model fallback and runtime switching right in the conversation header.
- **Personalized Clinical Safety Context (`/onboarding`, `/settings-and-profile`)**
  - Captures preferred measurement units (`metric` / `imperial`), `age_range`, `allergies`, `medications`, `conditions`, vocabulary preference (`standard` / `clinical`), and response depth (`detailed` / `concise` / `minimal`), injecting them with a strict cross-check safety rule on every chat turn.
- **Overview Dashboard (`/overview`)**
  - Quick symptom/intensity/sleep check-ins, trend charting (`PatternsChart`), shared clinician discussion checklist, scheduled follow-up micro-checks wired to the header notification bell, and journal summary export.
- **Past Chats & Chronological Health History (`/conversations`, `/health-history`)**
  - Browse and resume past chats or cascade-delete conversations alongside their linked consultation notes and history briefs.
  - `/health-history` automatically syncs and backfills conversation briefs with full scrollable transcripts, category/date search filters, Undo-enabled manual record management, and `.json` / `.txt` exports.

---

## System Architecture

```mermaid
flowchart LR
    subgraph Browser["Client Layer (Next.js App Router)"]
        Landing["Landing & Auth (/ , /sign-in, /onboarding)"]
        Workspace["Clinical Workspaces (/overview, /conversation, /conversations, /health-history, /settings-and-profile)"]
        Providers["React Contexts (SessionContext, ToastContext)"]
    end

    subgraph Edge["Next.js Server & Guardrails"]
        MW["Middleware Session & Route Guard"]
        ChatRoute["POST & GET /api/chat (Safeguards, Memory & Mode Router)"]
    end

    subgraph Data["Supabase Backend"]
        Auth["Supabase Auth & PKCE Callback"]
        DB[("Postgres + Row Level Security")]
    end

    subgraph Models["Dual LLM Backends"]
        Ollama["Local Ollama (MedAIBase/MedGemma1.5:4b-it-q8_0)"]
        Groq["Cloud Groq API (gpt-oss-120b / qwen3.8-27b)"]
    end

    Landing --> MW
    MW --> Workspace
    Workspace <--> Providers
    Workspace <-->|"Direct Client Queries (RLS)"| DB
    Workspace <-->|"Sign-in / OAuth / Sign-out"| Auth
    Workspace -->|"Chat Turn + Selected Provider"| ChatRoute
    ChatRoute -->|"Read Profile, Check-ins & Prior History"| DB
    ChatRoute -->|"provider = ollama"| Ollama
    ChatRoute -->|"provider = groq"| Groq

    classDef ui fill:#FFFFFF,stroke:#39745F,color:#202522,stroke-width:1.5px;
    classDef server fill:#F0F5F0,stroke:#39745F,color:#202522,stroke-width:1.5px;
    classDef db fill:#DCE5DE,stroke:#2D6954,color:#202522,stroke-width:1.5px;
    classDef llm fill:#FFFFFF,stroke:#68716C,color:#202522,stroke-width:1.5px;

    class Landing,Workspace,Providers ui;
    class MW,ChatRoute server;
    class Auth,DB db;
    class Ollama,Groq llm;
```

---

## Chat Pipeline & Safety Flow

```mermaid
flowchart TD
    Req["Incoming User Message"] --> Validate{"Non-empty & <= 4000 chars?"}
    Validate -- No --> Err400["Return HTTP 400 Validation Error"]
    Validate -- Yes --> Guard{"Prompt Injection or Off-Topic?"}

    Guard -- Yes --> Refusal["Return Calm Health-Scope Redirect (No LLM Call)"]
    Guard -- No --> Urgent["Scan User History for Urgent Red-Flag Keywords"]

    Urgent --> Context["Load Supabase Profile, Check-ins & Recent History"]
    Context --> Facts["Extract Symptoms, Onset, Severity, Triggers & Relief"]
    Facts --> Mode{"Select Companion Mode"}

    subgraph Modes["Prompt & Response Modes"]
        UrgentMode["Urgent Safety Guidance (Red-Flag Priority)"]
        AssessMode["Concise 4-Section Assessment + 3 Suggested Notes"]
        IntakeMode["Single Targeted Follow-Up Question (Anti-Repetition)"]
    end

    Mode -->|"Urgent Flagged"| UrgentMode
    Mode -->|"Assessment Requested or Ready"| AssessMode
    Mode -->|"Missing Intake Details"| IntakeMode

    UrgentMode --> LLM["Invoke Selected Provider (Groq Cloud or Local Ollama)"]
    AssessMode --> LLM
    IntakeMode --> LLM

    LLM --> Clean["Strip Reasoning Tags & Detect Refusal / Severity Prompt"]
    Clean --> Resp["Return Reply, Context Chips, Severity Picker Flag & Notes"]

    classDef safe fill:#FCEEEB,stroke:#A94F43,color:#202522,stroke-width:1.5px;
    classDef process fill:#F0F5F0,stroke:#39745F,color:#202522,stroke-width:1.5px;
    classDef output fill:#FFFFFF,stroke:#39745F,color:#202522,stroke-width:1.5px;

    class Err400,Refusal,UrgentMode safe;
    class Context,Facts,IntakeMode,AssessMode,Clean process;
    class Req,LLM,Resp output;
```

---

## Database Schema (Supabase Postgres)

All tables are protected by Row Level Security (`auth.uid() = user_id` / `id`), defined in [`supabase/migrations/001_initial_schema.sql`](./supabase/migrations/001_initial_schema.sql).

```mermaid
erDiagram
    AUTH_USERS ||--|| PROFILES : "trigger creates"
    AUTH_USERS ||--o{ CHECK_INS : owns
    AUTH_USERS ||--o{ CONVERSATIONS : owns
    AUTH_USERS ||--o{ CONVERSATION_MESSAGES : owns
    AUTH_USERS ||--o{ HEALTH_HISTORY_ENTRIES : owns
    AUTH_USERS ||--o{ CLINICIAN_QUESTIONS : owns
    AUTH_USERS ||--o{ SCHEDULED_MICRO_CHECKS : owns
    CONVERSATIONS ||--o{ CONVERSATION_MESSAGES : contains
    CONVERSATIONS ||--o| HEALTH_HISTORY_ENTRIES : "syncs brief via source_conversation_id"

    PROFILES {
        uuid id PK
        text preferred_name
        text units
        text age_range
        text allergies
        text medications
        text conditions
        boolean notify_pre_visit
        boolean notify_micro_check
        boolean notify_weekly_digest
        boolean has_completed_onboarding
    }

    CONVERSATIONS {
        uuid id PK
        uuid user_id FK
        text title
        text_array indicators
        text triggers_text
        text onset_text
        boolean urgent_flagged
    }

    CONVERSATION_MESSAGES {
        uuid id PK
        uuid conversation_id FK
        text sender
        text content
        text vitals_summary
        text attached_note
    }

    HEALTH_HISTORY_ENTRIES {
        uuid id PK
        uuid user_id FK
        uuid source_conversation_id FK
        text code
        text category
        text title
        text_array tags
        text severity
        text summary
    }

    CHECK_INS {
        uuid id PK
        uuid user_id FK
        text_array tags
        text note
        int intensity
        text sleep_hours
    }

    CLINICIAN_QUESTIONS {
        uuid id PK
        uuid user_id FK
        text text
        text source
        boolean checked
    }

    SCHEDULED_MICRO_CHECKS {
        uuid id PK
        uuid user_id FK
        text title
        text scheduled_label
        text notes
    }
```

---

## Setup Guide

### 1. Prerequisites
- **Node.js 20+** and **npm**
- A **Supabase** project (free tier works cleanly)
- At least one LLM backend:
  - **Local**: [Ollama](https://ollama.com/) installed locally
  - **Cloud**: A [Groq Console](https://console.groq.com/) API key

### 2. Clone & Install
```bash
git clone https://github.com/<your-username>/<your-repo>.git
cd <your-repo>
npm install
```

### 3. Supabase Database & Auth Setup
1. Create a new project in the [Supabase Dashboard](https://supabase.com/dashboard).
2. Open **SQL Editor** → paste the full contents of [`supabase/migrations/001_initial_schema.sql`](./supabase/migrations/001_initial_schema.sql) and run it.
   - This creates all tables, indexes, RLS policies, and the `on_auth_user_created` profile trigger.
3. In **Authentication → URL Configuration**:
   - Set **Site URL** to `http://localhost:3000` (or your production domain).
   - Add `http://localhost:3000/auth/callback` to **Redirect URLs**.
4. Copy **Project URL** and **Publishable / Anon Key** from **Project Settings → API**.

### 4. Environment Configuration (`.env.local`)
Copy the example file:
```bash
cp .env.example .env.local
```

Configure `.env.local`:
```env
# Supabase Project Configuration
NEXT_PUBLIC_SUPABASE_URL=https://your-project-id.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your-supabase-publishable-or-anon-key

# LLM Provider ("auto", "groq", or "ollama")
# "auto" selects Groq if GROQ_API_KEY is present, otherwise falls back to Ollama
LLM_PROVIDER=auto

# Option A: Cloud Groq
GROQ_API_KEY=your-groq-api-key
GROQ_MODEL=openai/gpt-oss-120b

# Option B: Local Ollama
OLLAMA_BASE_URL=http://127.0.0.1:11434
OLLAMA_MODEL=MedAIBase/MedGemma1.5:4b-it-q8_0
```

### 5. Model Setup

#### Option A — Local Inference (Ollama + MedGemma 1.5 4B)
```bash
# Pull the quantized MedGemma 1.5 4B model (~4.7 GB)
ollama pull MedAIBase/MedGemma1.5:4b-it-q8_0

# Verify Ollama is serving on 127.0.0.1:11434
ollama list
```
You can switch to **Local MedGemma** anytime using the header toggle inside `/conversation`.

#### Option B — Cloud Inference (Groq)
1. Generate an API key in [Groq Console](https://console.groq.com/).
2. Set `GROQ_API_KEY` and `GROQ_MODEL` (default `openai/gpt-oss-120b`; automatically falls back across `openai/gpt-oss-120b`, `qwen/qwen3.8-27b`, and `openai/gpt-oss-20b` if a model is disabled on your workspace).
3. Switch between **Groq Cloud** and **Local MedGemma** live in the conversation header.

### 6. Run & Verify
```bash
# Start development server
npm run dev
```
Open [http://localhost:3000](http://localhost:3000).

Useful checks:
```bash
npx tsc --noEmit   # TypeScript typecheck
npm run lint       # ESLint check
npm run build      # Production build (stop dev server before running)
```

---

## Project Structure

```text
├── public/
│   └── luma-logo.png                   # App brand mark
├── supabase/
│   └── migrations/
│       └── 001_initial_schema.sql      # Schema, RLS policies & auth trigger
├── src/
│   ├── middleware.ts                   # Auth protection & onboarding/sign-in redirects
│   ├── app/
│   │   ├── layout.tsx                  # Root layout, fonts, icons & Toast/Session providers
│   │   ├── page.tsx                    # Public/session-aware landing route
│   │   ├── api/chat/route.ts           # Dual LLM API, guardrails, memory & notes generator
│   │   ├── auth/callback/route.ts      # Supabase PKCE auth callback
│   │   ├── sign-in/page.tsx
│   │   ├── onboarding/page.tsx
│   │   ├── overview/page.tsx
│   │   ├── conversation/page.tsx
│   │   ├── conversations/page.tsx
│   │   ├── health-history/page.tsx
│   │   └── settings-and-profile/page.tsx
│   ├── components/
│   │   ├── AppShell.tsx                # Sidebar, mobile nav & live notification bell
│   │   ├── ConversationWorkspace.tsx   # Chat UI, model toggle, severity & note cards
│   │   ├── ConversationHistoryWorkspace.tsx
│   │   ├── HealthHistoryWorkspace.tsx  # Chronological archive, auto-backfill & exports
│   │   ├── OverviewDashboard.tsx       # Check-ins, trends chart, agenda & reminders
│   │   ├── ProfileSettingsWorkspace.tsx
│   │   ├── OnboardingFlow.tsx
│   │   ├── LandingPage.tsx
│   │   ├── PatternsChart.tsx
│   │   ├── ScrollableTranscript.tsx
│   │   └── LumaLogo.tsx
│   ├── context/
│   │   ├── SessionContext.tsx          # Auth, profile settings & preference sync
│   │   └── ToastContext.tsx            # Stacked notifications & Undo actions
│   └── lib/
│       ├── conversationBrief.ts        # Shared clinical brief & severity extractor
│       ├── formatMessage.tsx           # Scannable assessment markdown renderer
│       ├── dateFormat.ts
│       └── supabase/                   # Browser, server & env helpers
├── .env.example
├── DESIGN.md
└── package.json
```
