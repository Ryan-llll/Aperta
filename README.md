# Aperta

**Study material that adapts to you.**

Aperta is an inclusive, full-stack learning platform built for **neoCedrus Hackathon 2026 (Tech for Inclusivity)** at Al Akhawayn University by **Team Aflaton**. It turns dense university lectures (**PDF, DOCX, PPTX**) into accessible, adaptive study sets in **Simple English, French, and Moroccan Darija**—tailoring both content and interface to how each student learns.

## Why Aperta

| Learner Profile | Barrier Addressed | How Aperta Adapts |
| :--- | :--- | :--- |
| **ADHD** | Dense walls of text and wandering focus | Fullscreen Focus mode (Space / Y / N), 8-card micro-sessions, short chunked explanations, and gentle break prompts |
| **Dyslexia** | Crowded lines and hard-to-parse typefaces | Atkinson Hyperlegible font, wide spacing, reading ruler, word-by-word highlighted Read-Aloud, and short-sentence definitions |
| **Low Vision** | Small text and low-contrast interfaces | Large typography scale, High-Contrast theme (Cream / Dark / Contrast), persistent Read-Aloud controls, and visible focus rings |
| **Second-Language Learners** | Technical concepts in a non-native language | Opens directly in **Language Bridge** with Simple English, French, and Moroccan Darija translations plus audio pronunciation |

## Architecture & Engineering

- **Grounded Multimodal Synthesis:** Parses PDF, DOCX, and PPTX slides into slide-indexed chunks, generates trilingual glossaries, flashcards, guided reading pages, and prerequisite graphs via Google Gemini, and runs a deterministic grounding gate against source slides before saving.
- **Self-Baseline Adaptive Recall:** Two-button flow (**Show answer -> Got it / Not yet**) graded against the student's own rolling median response time (< 0.7x -> *Easy*, 0.7x-1.5x -> *Good*, > 1.5x -> *Hard*) to drive spaced repetition and card-format adaptation.
- **Non-Crossing Prerequisite Mind Map:** Spanning-tree layout anchored to each concept's primary prerequisite with tri-modal encoding (**word + color + shape**).
- **Resilient Browser TTS:** Web Speech API with word highlighting, speed control (0.75x, 1x, 1.25x), and graceful Darija voice fallback (ar-MA -> ar-* -> readable text).
- **Privacy Isolation:** Accessibility preferences stay strictly on the user's profile record—never written to logs and never sent in AI prompts.

## Tech Stack

- **Frontend:** React, TypeScript, Vite, Web Speech API
- **Backend:** Node.js, Express, TypeScript, PDF/DOCX/PPTX parsers, Google Gemini API
- **Database:** PostgreSQL, Prisma ORM

## Local Setup

1. Clone and configure environment files:
   - git clone https://github.com/Ryan-llll/Aperta.git
   - cd Aperta
   - cp backend/.env.example backend/.env
   - cp frontend/.env.example frontend/.env
2. Set up PostgreSQL and seed demo data:
   - cd backend && npm install && npx prisma migrate dev && npx prisma db seed
3. Run the backend (Terminal 1):
   - npm run dev
4. Run the frontend (Terminal 2):
   - cd ../frontend && npm install && npm run dev
