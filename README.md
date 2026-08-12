# LexiEase.io 📚✨

> **A Voice-First, Personalized Reading Companion for Dyslexic Learners**

LexiEase.io is an interactive, multi-modal reading web application engineered specifically for individuals with dyslexia. By transforming dense documents and PDFs into accessible typography, providing context-aware AI text simplification, tracking personal learning hurdles in a vector memory, and enabling complete hands-free voice commands, LexiEase makes digital reading easier, clearer, and more empowering.

---

## 🌐 Live Deployment

The application is deployed on Render and is accessible via the links below:

* **Live Web App (Frontend)**: [https://lexiease-frontend-8nh8.onrender.com](https://lexiease-frontend-8nh8.onrender.com)
* **API Documentation (Backend)**: [https://lexiease-backend-8nh8.onrender.com/docs](https://lexiease-backend-8nh8.onrender.com/docs)

> [!NOTE]
> Since the services are hosted on Render's free tier, the first request may take up to a minute to load as the containers spin up from an idle state.

---

## 🏗️ Architecture

Below is the high-level architecture of LexiEase.io, showing how the Next.js frontend interacts with the FastAPI backend and AI/vector services:

```mermaid
graph TD
    A[Next.js 15 Frontend] -->|Proxy /api/v2| B[FastAPI Backend :8000]
    B -->|SQLAlchemy| C[(SQLite DB: lexiease.db)]
    B -->|Local / Cloud| D[(Qdrant Vector DB)]
    B -->|FastEmbed / OpenAI| E[Embedding Service]
    B -->|LLM & STT API| F[Groq Cloud API]
    B -->|Voice Synthesis| G[Rime TTS API]

    style A fill:#f39c12,stroke:#d35400,stroke-width:2px;
    style B fill:#3498db,stroke:#2980b9,stroke-width:2px;
    style C fill:#2ecc71,stroke:#27ae60,stroke-width:2px;
    style D fill:#9b59b6,stroke:#8e44ad,stroke-width:2px;
    style F fill:#e74c3c,stroke:#c0392b,stroke-width:2px;
    style G fill:#1abc9c,stroke:#16a085,stroke-width:2px;
```

---

## 🌟 Key Features

### 1. Dyslexia-Friendly Custom Typography
* **Dyslexic-Optimized Fonts**: Instantly format text with scientifically backed typefaces such as **OpenDyslexic**, **Atkinson Hyperlegible**, and **Verdana**.
* **Visual Adjustments**: Customize font size, line spacing (loose, extra loose), and letter spacing to follow the British Dyslexia Association guidelines and minimize crowding effects.
* **Warm Theme Palette**: Rendered on soft, low-contrast background tones (`#FAF7F2`) to reduce eye strain and visual distortion.

### 2. Hands-Free Voice Commands (Intent Detection)
* **STT Command Detection**: Powered by Groq's **Whisper-large-v3** and custom intent classification parsing spoken directives.
* **Natural Commands**: Control the entire reading flow using your voice:
  * *"Read this page"* or *"Pause"*
  * *"Simplify this paragraph"*
  * *"Explain what [concept] means"*
  * *"Quiz me on this section"*
  * *"Go to page 5"* or *"Next page"*

### 3. Personal Learner Semantic Memory
* **Context-Aware Recall**: Tracks concepts and vocabulary the reader struggles with, storing them with a calculated difficulty weight in a **Qdrant Vector DB** (`learner_memory` collection).
* **Adaptive Explanations**: When answering user queries or simplifying text, LexiEase automatically queries the vector memory for prior struggles to personalize the analogy, tone, and level of detail.

### 4. Interactive Spoken Quizzes
* **AI Quiz Generation**: Generates contextual multiple-choice or short-answer questions based on the active document chunk.
* **Evaluation & Feedback**: Listens to the user's spoken answer, evaluates the accuracy, and replies with encouraging speech feedback.

### 5. Learning Progress Dashboard
* **SQLite Database Tracking**: Automatically saves current reading pages, active chunk progress, and timestamps.
* **Analytics Panel**: Displays documents read, voice sessions completed, and displays an interactive list of difficult concepts currently registered in the learner's memory.

---

## 🛠️ Technology Stack

| Component | Technology | Description |
| :--- | :--- | :--- |
| **Frontend** | Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS v4, Radix UI Primitives | Modern, high-performance UI tailored with clean accessibility features. |
| **Backend** | FastAPI (Python 3.10+), SQLAlchemy | Lightweight, fast asynchronous backend service. |
| **Database** | SQLite, SQLAlchemy ORM | Local database tracking uploaded documents and user progress. |
| **Vector DB** | Qdrant | Local file-based index (`./qdrant_local`) with cloud hosting options. |
| **Embeddings** | FastEmbed (`bge-small-en-v1.5`) or OpenAI | Fast local or API-driven embedding generation for documents and memory. |
| **LLM Engine** | Groq Cloud API (`llama-3.3-70b-versatile`) | High-speed semantic text processing, quiz generation, and intent parsing. |
| **Speech-to-Text**| Groq STT (`whisper-large-v3`) | Instant transcription of voice commands and quiz replies. |
| **Text-to-Speech**| Rime TTS API (`celeste` / `coda` model) | High-fidelity, naturally spoken voice readings. |

---

## 📂 Project Structure

```
LexiEase.IO/
├── backend/                  # Python FastAPI Backend
│   ├── app/
│   │   ├── services/         # Business logic (PDF, Qdrant, LLM, TTS, STT)
│   │   ├── config.py         # Backend settings & env validation
│   │   └── main.py           # FastAPI server and endpoints
│   ├── uploads/              # Local storage for raw PDF uploads
│   ├── qdrant_local/         # Local file-based vector database index
│   ├── requirements.txt      # Python dependencies
│   └── lexiease.db           # SQLite database for document metadata & reading progress
│
├── LexiEase/                 # Next.js 15 Frontend
│   ├── src/
│   │   ├── app/              # App Router pages (Reader, Upload, Dashboard)
│   │   ├── components/       # Custom React controls & file uploader
│   │   ├── hooks/            # Frontend utility hooks
│   │   └── lib/              # Styling helpers
│   ├── package.json          # Node dependencies & scripts
│   └── next.config.ts        # Next.js configurations & API proxy rewriting
│
└── README.md                 # Root project documentation
```

---

## 🚀 Getting Started

### Prerequisites
* Python 3.10 or higher
* Node.js 18 or higher (with `npm` or `pnpm`)
* A **Groq API Key** (obtainable from [Groq Console](https://console.groq.com/))
* A **Rime API Key** (optional, for premium voice synthesis; see [Rime AI](https://rime.ai/))

---

### Step 1: Backend Setup
1. Open a terminal and navigate to the backend directory:
   ```bash
   cd backend
   ```
2. Create and activate a python virtual environment:
   ```bash
   python -m venv venv
   # On Windows:
   .\venv\Scripts\activate
   # On macOS/Linux:
   source venv/bin/activate
   ```
3. Install the dependencies:
   ```bash
   pip install -r requirements.txt
   ```
4. Configure the environment variables. Copy `.env.example` to `.env`:
   ```bash
   copy .env.example .env     # Windows CMD
   cp .env.example .env       # PowerShell / Linux / macOS
   ```
5. Open `.env` and fill in your API credentials:
   ```env
   GROQ_API_KEY=gsk_...
   RIME_API_KEY=your_rime_api_key_here  # Leave empty/mocked if Rime is unavailable
   ```

6. Start the FastAPI backend development server:
   ```bash
   uvicorn app.main:app --reload
   ```
   The backend will run at `http://localhost:8000`.

---

### Step 2: Frontend Setup
1. Open a new terminal and navigate to the frontend directory:
   ```bash
   cd LexiEase
   ```
2. Install npm dependencies:
   ```bash
   npm install   # or pnpm install
   ```
3. Configure the environment variables. Copy `.env.local.example` to `.env.local`:
   ```bash
   copy .env.local.example .env.local     # Windows CMD
   cp .env.local.example .env.local       # PowerShell / Linux / macOS
   ```
4. Fill in your credentials inside `.env.local`:
   ```env
   GROQ_API_KEY=gsk_...
   ```
5. Launch the Next.js development server:
   ```bash
   npm run dev
   ```
   The application will be accessible at `http://localhost:3000`.

---

## 📖 How to Use

1. **Upload**: Drag-and-drop a PDF textbook or study sheet on the **Upload** page.
2. **Read & Customize**: Open the document in the **Reader**. Set your preferred dyslexia-friendly font, font size, line-spacing, and word spacing using the top control bar.
3. **Listen & Talk**: Click the **Play** button to listen to the natural voice-read of the text. Press the **Mic** button (or press spacebar) and say:
   * *"Explain what photosynthesis is"*
   * *"Make this page simpler"*
   * *"Quiz me"*
4. **Dashboard**: Navigate back to the Home Dashboard to view your progress metrics and review concepts you found challenging.
