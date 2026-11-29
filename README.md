# ResearchPilot 🧭

> **Agentic AI Research and Literature Review Assistant**  
> *Turn collections of academic papers into transparent, traceable, evidence-backed literature reviews—with every important claim linked to its verifiable source.*

[![CI](https://github.com/SiddharthaShukla8/ResearchPilot-/actions/workflows/ci.yml/badge.svg)](https://github.com/SiddharthaShukla8/ResearchPilot-/actions)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Python 3.11+](https://img.shields.io/badge/python-3.11+-blue.svg)](https://www.python.org/)
[![React 18](https://img.shields.io/badge/React-18-61dafb.svg)](https://react.dev/)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.115+-009688.svg)](https://fastapi.tiangolo.com/)
[![PostgreSQL 16+](https://img.shields.io/badge/PostgreSQL-16+-336791.svg)](https://www.postgresql.org/)
[![pgvector](https://img.shields.io/badge/pgvector-0.8+-orange.svg)](https://github.com/pgvector/pgvector)
[![TailwindCSS](https://img.shields.io/badge/Tailwind-3.4-38B2AC.svg)](https://tailwindcss.com/)

---

## Table of Contents
1. [Executive Overview](#1-executive-overview)
2. [The Core Problem](#2-the-core-problem)
3. [Key Architectural Capabilities](#3-key-architectural-capabilities)
4. [What Makes ResearchPilot Different](#4-what-makes-researchpilot-different)
5. [Complete Technology Stack](#5-complete-technology-stack)
6. [System Architecture](#6-system-architecture)
7. [Agentic State Machine & Tool Execution Flow](#7-agentic-state-machine--tool-execution-flow)
8. [Hybrid Retrieval Mechanics: Dense Vector + Lexical RRF](#8-hybrid-retrieval-mechanics-dense-vector--lexical-rrf)
9. [Database Schema & Data Models](#9-database-schema--data-models)
10. [Repository Directory Structure](#10-project-directory-structure)
11. [Environment Variables & Configuration](#11-environment-variables--configuration)
12. [Quick Start: Installation & Running](#12-quick-start-installation--running)
    - [Option A: Containerized via Docker Compose (Recommended)](#option-a-docker-compose-recommended)
    - [Option B: Native macOS / Linux Local Development](#option-b-native-macos--linux-local-development)
13. [End-to-End User Journey Walkthrough](#13-end-to-end-user-journey-walkthrough)
14. [Verification, Testing & Quality Assurance](#14-verification-testing--quality-assurance)
15. [Security, Governance & Data Isolation](#15-security-governance--data-isolation)
16. [Troubleshooting Guide](#16-troubleshooting-guide)
17. [License & Contribution](#17-license--contribution)

---

## 1. Executive Overview

**ResearchPilot** is an open-source, full-stack, agentic research assistant engineered for academic researchers, graduate scholars, clinical reviewers, and engineering teams. Standard LLM chatbots and naive single-prompt "Chat with your PDF" tools fail at rigorous scientific review because they invent plausible-sounding citations, blend unrelated methodologies together, and cannot provide verifiable provenance.

ResearchPilot implements a **bounded, observable agent state machine** with strict mathematical and textual grounding:
- Ingests multi-page academic PDFs with strict cryptographic validation, extracting text with exact 1-based page coordinates.
- Decomposes multidimensional research questions into structured sub-questions, methodological targets, and comparative dimensions.
- Solicits explicit **Human-in-the-Loop (HITL)** plan inspection and approval prior to invoking compute or search resources.
- Performs **Hybrid Retrieval** combining high-dimensional dense embeddings with PostgreSQL full-text search fused via **Reciprocal Rank Fusion (RRF)**.
- Executes an allowlisted suite of agentic tools within bounded iteration constraints.
- Formulates multi-paper comparative matrices (or single-paper deep monographs), synthesizing consensus, methodology variations, and literature gaps.
- **Enforces deterministic citation verification**: Every assertion in the generated review maps directly to verified document IDs, chunk content hashes, and exact 1-based PDF page bounds.

---

## 2. The Core Problem

Traditional RAG setups and LLM applications fail in academic literature reviews due to three systemic vulnerabilities:

```
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                                 THE THREE FAILURES OF NAIVE RAG                        │
├──────────────────────────────┬──────────────────────────────┬──────────────────────────┤
│    1. Hallucinated Proofs    │    2. Black-Box Opacity      │ 3. Uncontrolled Drift   │
│ Direct prompting generates   │ Users cannot see what tools  │ Autonomous agents often  │
│ non-existent citations,      │ were executed, what queries  │ divert compute toward    │
│ fabricated DOIs, and         │ were run, or how ambiguous   │ irrelevant tangents      │
│ statistical metrics not      │ or contradictory findings    │ without human oversight │
│ found in the source text.    │ were weighed.                │ or budget boundaries.    │
└──────────────────────────────┴──────────────────────────────┴──────────────────────────┘
```

**How ResearchPilot Solves This:**
- **Uploaded PDFs as the Sole Ground Truth:** The system cannot invent data outside the corpus.
- **Deterministic Provenance Verifier:** Post-processes candidate syntheses. Any claim without an exact verified chunk excerpt is flagged or removed.
- **Human-in-the-Loop Gatekeeping:** The research plan must be approved by the researcher before execution starts.
- **Auditable Event Streaming:** Every tool call, query iteration, chunk retrieval, and state change is saved to an immutable activity event log.

---

## 3. Key Architectural Capabilities

### 📑 Secure Ingestion & Token-Bounded Parsing
- PDF magic-byte checks (`%PDF-`), MIME-type verification, and path traversal guards.
- PyMuPDF-based text and metadata extraction preserving 1-based page boundaries.
- Scanned/empty document detection with immediate error feedback.
- SHA-256 document hashing for idempotent deduplication across project workspaces.
- TikToken-based recursive chunking (configurable 800 tokens with 120-token overlap).

### 🔍 Hybrid Dense-Vector + Lexical RRF Retrieval
- Dense semantic vector search using PostgreSQL `pgvector` (`cosine` / `vector <=> embedding`).
- PostgreSQL full-text search (`tsvector` and `websearch_to_tsquery`) for exact academic terminologies, author surnames, acronyms, and statistical notations.
- Reciprocal Rank Fusion ($k=60$) combining semantic and lexical ranks without requiring arbitrary score normalization.

### 🧠 Observable Agent State Machine
- Strict progression of states: `queued` &rarr; `retrieving` &rarr; `analysing` &rarr; `synthesising` &rarr; `verifying` &rarr; `completed` (or `cancelled` / `failed`).
- Guaranteed termination via bounded tool call ceilings (`MAX_TOOL_CALLS_PER_RUN=25`) and hard timeout limits (`MAX_RUN_DURATION_SECONDS=300`).
- Transient error recovery with programmatic retry mechanisms.

### 🛡️ Human-in-the-Loop Plan Review
- Automated decomposition into target sub-questions, methodological categories, and cross-paper comparison criteria.
- Researchers can edit sub-questions, add focus keywords, or alter parameters before approving the run.

### 📊 Comparative Analysis & Monograph Synthesizer
- **Multi-Paper Comparative Mode:** Compares 2+ papers side-by-side across objectives, architectures, datasets, sample sizes, benchmark metrics, and limitations.
- **Single-Paper Monograph Mode:** Produces an in-depth architectural deep-dive into mathematical mechanics, loss functions, compute scaling, and dataset nuances.
- **Comparability Tiering:** Classifies method comparisons as `directly_comparable`, `partially_comparable`, or `not_directly_comparable` based on dataset and metric consistency.
- **Agreements, Variations & Research Gaps:** Discovers consensus claims, contextual discrepancies across cohorts/hardware, and unaddressed research gaps.

### 🎯 Interactive Citation & Evidence Inspector
- Click any interactive badge (`[1]`, `[2]`, `[Chen 2023]`) in the web interface to view the exact verbatim chunk excerpt, source document title, and verified PDF page number.
- Verified excerpt cards display source document links with one-click full-text PDF download.

### 🌐 Dual AI Execution Modes
- **Live OpenAI Mode:** Powered by `gpt-4o-mini` and `text-embedding-3-small` (1536-dimensional embeddings).
- **Offline Mock Mode:** Powered by `MockAIProvider` using deterministic bag-of-words hash embeddings and grounded academic templates—enabling complete local offline development, zero-token testing, and private CI pipelines with zero external dependencies.

---

## 4. What Makes ResearchPilot Different

| Dimension | Generic Chatbot (ChatGPT / Claude) | Standard RAG Wrapper | ResearchPilot |
| :--- | :--- | :--- | :--- |
| **Ground Truth Boundary** | Open-world (High hallucination risk) | Top-k vector snippets only | Strict closed-world (User uploaded PDFs only) |
| **Agentic Planning** | ❌ Single prompt response | ❌ Static retrieval | ✅ Structured plan with human-in-the-loop review |
| **Retrieval Strategy** | ❌ None | ⚠️ Vector-only (misses acronyms) | ✅ Hybrid Vector + Lexical RRF ($k=60$) |
| **Multi-Paper Synthesis**| ⚠️ Blends papers together | ⚠️ Fragile prompt stuffing | ✅ Structured comparative matrices & gap detection |
| **Citation Verification** | ❌ Fabricated citations & DOIs | ⚠️ Naive snippet link | ✅ Deterministic chunk hash & page boundary audit |
| **Execution Observability**| ❌ Black-box stream | ❌ Hidden server queries | ✅ Event-streamed activity timeline per tool call |
| **Offline Operation** | ❌ Impossible | ❌ Requires active LLM API | ✅ Full offline execution via `MockAIProvider` |
| **Data Privacy** | ⚠️ Training telemetry risks | ⚠️ Third-party SaaS storage | ✅ Self-hosted PostgreSQL & private file storage |

---

## 5. Complete Technology Stack

```
Frontend:
  ├── React 18 (TypeScript 5.x)
  ├── Vite 5 (High-speed build toolchain)
  ├── Tailwind CSS 3.4 (Tailored editorial styling)
  ├── Lucide React (Accessible iconography)
  ├── React Router DOM v6 (Client-side routing)
  └── Nginx Alpine (Production SPA proxy)

Backend API & Services:
  ├── Python 3.11+ / 3.14 (CPython runtime)
  ├── FastAPI 0.115+ (Asynchronous ASGI framework)
  ├── Pydantic v2 & Pydantic-Settings (Strict validation)
  ├── Uvicorn (Production ASGI server)
  ├── PyMuPDF / fitz (Fast C-backed PDF parsing)
  ├── TikToken (Token-bounded recursive text chunking)
  ├── Argon2-cffi & PyJWT (Enterprise authentication)
  └── OpenAI Python SDK (Structured output & embeddings)

Persistence & Search:
  ├── PostgreSQL 16/18 (ACID relational storage)
  ├── pgvector 0.8+ (Hardware-accelerated vector search)
  ├── SQLAlchemy 2.0 (AsyncIO ORM)
  └── Alembic 1.13+ (Database migration versioning)

Worker & Queue:
  └── PostgreSQL Row-Level Locking Daemon (SELECT ... FOR UPDATE SKIP LOCKED)

Quality & Tooling:
  ├── Pytest & Pytest-AsyncIO (Backend testing)
  ├── Ruff (Fast Python linting and formatting)
  ├── Playwright (End-to-end browser testing)
  ├── Vitest (Frontend unit testing)
  └── Docker & Docker Compose (Containerized infrastructure)
```

---

## 6. System Architecture

```mermaid
flowchart TD
    subgraph Client ["Client Layer"]
        Browser["React 18 SPA (Vite / Nginx :5173)"]
    end

    subgraph Gateway ["Reverse Proxy & Ingress"]
        Nginx["Nginx Reverse Proxy (:80 -> :5173)"]
        FastAPI["FastAPI REST API (:8000)"]
    end

    subgraph CoreServices ["Backend Application Services"]
        Auth["Auth & Ownership (Argon2 / JWT)"]
        Ingest["Document Ingestion & Chunking"]
        Retriever["Hybrid Retrieval (Dense + Lexical RRF)"]
        Planner["Agent Planner & Tool Registry"]
        Orchestrator["Research Orchestrator State Machine"]
        Verifier["Citation Provenance Verifier"]
        Reporter["Report Generator (Markdown & PDF)"]
    end

    subgraph Storage ["Persistence Layer"]
        Postgres[("PostgreSQL 16/18 + pgvector")]
        DocStore[("Private Document File Store")]
    end

    subgraph BackgroundWorkers ["Async Processing"]
        Worker["Job Worker (SELECT FOR UPDATE SKIP LOCKED)"]
    end

    Browser -->|HTTP / REST API| Nginx
    Nginx -->|/api/v1 Proxy| FastAPI
    FastAPI --> Auth
    FastAPI --> Ingest
    FastAPI --> Retriever
    FastAPI --> Planner
    FastAPI -->|Enqueue Jobs| Postgres
    Worker -->|Claim Jobs| Postgres
    Worker --> Orchestrator
    Orchestrator --> Retriever
    Orchestrator --> Verifier
    Orchestrator --> Reporter
    Ingest --> DocStore
    Ingest --> Postgres
    Retriever --> Postgres
```

---

## 7. Agentic State Machine & Tool Execution Flow

```mermaid
stateDiagram-v2
    [*] --> Submitted: Research Question & Selected Papers
    Submitted --> Planning: AI Planner Decomposes Question
    Planning --> AwaitingApproval: Structured Plan Generated
    AwaitingApproval --> Queued: User Inspects & Approves Plan
    AwaitingApproval --> Planning: User Refines Questions / Scope
    Queued --> Retrieving: Worker Claims Run via SKIP LOCKED
    Retrieving --> Analysing: Hybrid Search Gathers Grounded Chunks
    Analysing --> Comparing: Paper Objectives, Methods, Metrics Extracted
    Comparing --> Synthesising: Cross-Paper Synthesis / Monograph Mode
    Synthesising --> Verifying: Deterministic Text & Page Range Check
    Verifying --> Completed: Provenance Score >= 95%
    Completed --> [*]: Literature Review Published
    
    Retrieving --> Failed: Fatal Parsing / Query Error
    Analysing --> Failed: Bounded Tool Limit Exceeded
    Failed --> Queued: User Triggers Run Retry
```

### Allowlisted Tool Registry
During the execution phase, the orchestrator invokes strictly allowlisted tools:
1. `search_paper_library`: Executes hybrid RRF search across indexed project chunks with relevance thresholds.
2. `analyze_paper`: Extracts structured metadata, methodology, dataset characteristics, and author limitations.
3. `compare_findings`: Evaluates numerical metrics and assigns comparability tiers (`directly_comparable`, `partially_comparable`, `not_directly_comparable`).
4. `detect_gaps`: Discovers unresolved limitations, conflicting results, and sample distribution gaps across papers.

---

## 8. Hybrid Retrieval Mechanics: Dense Vector + Lexical RRF

To prevent semantic drift while still capturing exact medical, chemical, and algorithmic terminology, ResearchPilot executes two independent retrieval queries over `document_chunks`:

1. **Dense Vector Query (`pgvector`):**
   ```sql
   SELECT id, document_id, chunk_index, page_start, page_end, text_content,
          1 - (embedding <=> :query_embedding) AS similarity
   FROM document_chunks
   WHERE document_id = ANY(:doc_ids)
   ORDER BY embedding <=> :query_embedding ASC
   LIMIT :k;
   ```

2. **Lexical Full-Text Query (`tsvector`):**
   ```sql
   SELECT id, document_id, chunk_index, page_start, page_end, text_content,
          ts_rank_cd(tsv, websearch_to_tsquery('english', :query_text)) AS rank
   FROM document_chunks
   WHERE document_id = ANY(:doc_ids)
     AND tsv @@ websearch_to_tsquery('english', :query_text)
   ORDER BY rank DESC
   LIMIT :k;
   ```

3. **Reciprocal Rank Fusion (RRF):**
   Ranks from both queries are merged using the standard RRF formula with smoothing parameter $k = 60$:
   $$\text{RRF\_Score}(d) = \sum_{m \in \{\text{dense}, \text{lexical}\}} \frac{1}{k + \text{rank}_m(d)}$$

---

## 9. Database Schema & Data Models

ResearchPilot stores all data in PostgreSQL with relational integrity and foreign-key cascades:

```
┌─────────────────────────────────┐       ┌─────────────────────────────────┐
│              users              │       │            projects             │
├─────────────────────────────────┤       ├─────────────────────────────────┤
│ id (UUID, PK)                   │◄──────│ id (UUID, PK)                   │
│ email (VARCHAR, Unique)         │       │ user_id (UUID, FK -> users.id)  │
│ password_hash (VARCHAR)         │       │ title (VARCHAR)                 │
│ created_at (TIMESTAMP)          │       │ description (TEXT)              │
└─────────────────────────────────┘       └────────────────┬────────────────┘
                                                           │
                                                           │ 1:N
┌─────────────────────────────────┐                        │
│            documents            │◄───────────────────────┤
├─────────────────────────────────┤                        │
│ id (UUID, PK)                   │                        │
│ project_id (UUID, FK)           │                        │
│ filename (VARCHAR)              │                        │
│ file_hash (SHA-256)             │                        │
│ page_count (INT)                │                        │
│ processing_status (VARCHAR)     │                        │
└────────────────┬────────────────┘                        │
                 │ 1:N                                     │ 1:N
┌────────────────▼────────────────┐       ┌────────────────▼────────────────┐
│         document_chunks         │       │          research_runs          │
├─────────────────────────────────┤       ├─────────────────────────────────┤
│ id (UUID, PK)                   │       │ id (UUID, PK)                   │
│ document_id (UUID, FK)          │       │ project_id (UUID, FK)           │
│ chunk_index (INT)               │       │ research_question (TEXT)        │
│ page_start (INT), page_end (INT)│       │ plan_json (JSONB)               │
│ text_content (TEXT)             │       │ status (VARCHAR)                │
│ embedding (vector(1536))        │       │ report_json (JSONB)             │
│ tsv (tsvector)                  │       │ report_markdown (TEXT)          │
└─────────────────────────────────┘       └────────────────┬────────────────┘
                                                           │ 1:N
┌─────────────────────────────────┐       ┌────────────────▼────────────────┐
│         report_citations        │◄──────┤          agent_events           │
├─────────────────────────────────┤       ├─────────────────────────────────┤
│ id (UUID, PK)                   │       │ id (UUID, PK)                   │
│ run_id (UUID, FK)               │       │ run_id (UUID, FK)               │
│ chunk_id (UUID, FK)             │       │ event_type (VARCHAR)            │
│ citation_key (VARCHAR)          │       │ message (TEXT)                  │
│ verbatim_excerpt (TEXT)         │       │ metadata_json (JSONB)           │
│ page_number (INT)               │       │ created_at (TIMESTAMP)          │
└─────────────────────────────────┘       └─────────────────────────────────┘
```

---

## 10. Project Directory Structure

```text
ResearchPilot-/
├── .github/
│   └── workflows/
│       └── ci.yml                 # Automated CI pipeline (lint, test, build)
├── backend/
│   ├── alembic/
│   │   ├── env.py                 # Async migration engine configuration
│   │   └── versions/              # Database migration revision history
│   ├── src/researchpilot/
│   │   ├── agents/
│   │   │   ├── orchestrator.py    # Observable state machine & synthesis logic
│   │   │   ├── planner.py         # Sub-question decomposition agent
│   │   │   ├── schemas.py         # Pydantic schemas for runs, plans & reports
│   │   │   ├── tools.py           # Allowlisted tool registry
│   │   │   └── verifier.py        # Strict chunk & page citation verifier
│   │   ├── api/
│   │   │   ├── routes_auth.py     # Registration, login, token refresh
│   │   │   ├── routes_projects.py # Multi-project workspace management
│   │   │   ├── routes_docs.py     # PDF upload, deduplication, chunk status
│   │   │   ├── routes_runs.py     # Run creation, approval, cancel, retry
│   │   │   └── routes_retrieval.py# Ad-hoc hybrid retrieval inspection
│   │   ├── core/
│   │   │   ├── config.py          # Environment settings with validation
│   │   │   └── security.py        # Argon2 hashing & JWT token management
│   │   ├── db/
│   │   │   ├── models.py          # SQLAlchemy ORM model definitions
│   │   │   └── session.py         # Async database session factory
│   │   ├── jobs/
│   │   │   └── worker.py          # Background queue daemon with SKIP LOCKED
│   │   ├── reports/
│   │   │   └── generator.py       # Publication-ready Markdown & PDF rendering
│   │   └── services/
│   │       ├── ai_provider.py     # OpenAI client & deterministic MockAIProvider
│   │       ├── pdf_parser.py      # PyMuPDF ingestion & token chunking
│   │       ├── retrieval.py       # Hybrid dense + lexical RRF search engine
│   │       └── storage.py         # Document file storage with path isolation
│   ├── tests/
│   │   ├── conftest.py            # Async SQLite in-memory test fixtures
│   │   ├── test_agent_orchestration.py
│   │   ├── test_auth_and_projects.py
│   │   ├── test_documents.py
│   │   ├── test_health.py
│   │   └── test_retrieval.py
│   ├── Dockerfile                 # Optimized multi-stage backend container
│   ├── entrypoint.sh              # DB migration runner and process launcher
│   └── pyproject.toml             # Python 3.11+ dependencies & tool settings
├── frontend/
│   ├── src/
│   │   ├── api/                   # Type-safe Axios/Fetch API client
│   │   ├── components/            # Reusable UI widgets & shell navigation
│   │   ├── context/               # Authentication state provider
│   │   ├── pages/
│   │   │   ├── LoginPage.tsx      # User authentication & registration
│   │   │   ├── ProjectsPage.tsx   # Workspace portfolio dashboard
│   │   │   ├── WorkspacePage.tsx  # Document manager & run launcher
│   │   │   ├── PlanReviewPage.tsx # Human-in-the-loop plan review & editor
│   │   │   ├── ActivityPage.tsx   # Real-time event timeline monitor
│   │   │   └── ReportViewerPage.tsx# 4-tab synthesized review with citation modal
│   │   └── types/                 # TypeScript interfaces for API payloads
│   ├── e2e/                       # Playwright browser end-to-end tests
│   ├── nginx.conf                 # Production Nginx SPA & reverse proxy config
│   ├── Dockerfile                 # Production multi-stage frontend container
│   └── package.json               # Node.js dependencies & scripts
├── data/
│   └── sample_papers/             # Synthetic benchmark academic papers
├── real_papers/                   # Genuine published PDFs for validation
├── scripts/
│   └── generate_sample_papers.py  # Script generating synthetic benchmark PDFs
├── docs/                          # Architecture records, guides, and audit logs
├── docker-compose.yml             # Full-stack 4-service container orchestration
├── .env.example                   # Annotated environment variable template
└── README.md                      # Comprehensive project documentation
```

---

## 11. Environment Variables & Configuration

Copy `.env.example` to `.env` in the repository root:

```bash
cp .env.example .env
```

### Complete Environment Specification

| Parameter | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `APP_ENV` | `str` | `development` | Deployment environment (`development` / `production`). |
| `DEBUG` | `bool` | `true` | Enables verbose debug logging and stack traces. |
| `APP_SECRET_KEY` | `str` | *None* | Cryptographic salt (min 32 chars) for JWT signatures. |
| `HOST` | `str` | `0.0.0.0` | API bind address. |
| `PORT` | `int` | `8000` | API server port. |
| `FRONTEND_ORIGIN` | `str` | `http://localhost:5173` | CORS allowed origin for web browser clients. |
| `DATABASE_URL` | `str` | `postgresql+asyncpg://...` | Asynchronous PostgreSQL connection string. |
| `LOCAL_STORAGE_PATH` | `str` | `./storage/documents` | Directory where uploaded PDFs are stored securely. |
| `ACCESS_TOKEN_TTL_MINUTES` | `int` | `30` | Access token lifespan in minutes. |
| `REFRESH_TOKEN_TTL_DAYS` | `int` | `7` | Refresh token expiration window in days. |
| `OPENAI_API_KEY` | `str` | `""` | *(Optional)* OpenAI API key. If left blank, offline `MockAIProvider` is activated. |
| `OPENAI_CHAT_MODEL` | `str` | `gpt-4o-mini` | OpenAI completion model for agent reasoning. |
| `OPENAI_EMBEDDING_MODEL`| `str` | `text-embedding-3-small`| Dense vector embedding model name. |
| `EMBEDDING_DIMENSIONS` | `int` | `1536` | Vector dimensionality configured in `pgvector`. |
| `MAX_UPLOAD_MB` | `int` | `25` | Maximum allowable file size per uploaded PDF. |
| `MAX_PDF_PAGES` | `int` | `500` | Maximum page count threshold per document. |
| `CHUNK_SIZE_TOKENS` | `int` | `800` | Target token limit per document chunk. |
| `CHUNK_OVERLAP_TOKENS` | `int` | `120` | Overlap between adjacent chunks for contextual continuity. |
| `MAX_TOOL_CALLS_PER_RUN` | `int` | `25` | Maximum allowed tool invocations per research run. |
| `MAX_RETRIEVED_CHUNKS_PER_RUN` | `int` | `40` | Maximum retrieved chunks passed to synthesis stage. |
| `MAX_RUN_DURATION_SECONDS` | `int` | `300` | Hard timeout ceiling in seconds for background jobs. |

---

## 12. Quick Start: Installation & Running

ResearchPilot supports two deployment configurations:

### Option A: Docker Compose (Recommended)

Docker Compose provisions all 4 services with a single command, automatically creating the PostgreSQL database, compiling the `pgvector` extension, running Alembic migrations, starting the background worker, and compiling the React frontend.

```bash
# 1. Clone the repository
git clone https://github.com/SiddharthaShukla8/ResearchPilot-.git
cd ResearchPilot-

# 2. Setup your environment
cp .env.example .env

# 3. Launch all containers
docker compose up --build
```

**Live Endpoints:**
- **Web User Interface:** `http://localhost:5173`
- **FastAPI Documentation (Swagger):** `http://localhost:8000/docs`
- **Health Verification:** `http://localhost:8000/health/live`
- **Capabilities Matrix:** `http://localhost:8000/health/capabilities`

---

### Option B: Native macOS / Linux Local Development

For developers making real-time code modifications with hot module reloading across backend and frontend.

#### 1. Install System Dependencies
On macOS (using Homebrew):
```bash
brew install postgresql@18 pgvector node uv
```

#### 2. Configure PostgreSQL & Enable pgvector
```bash
# Start PostgreSQL service
brew services start postgresql@18

# Initialize user and database
psql -d postgres -c "CREATE USER postgres WITH SUPERUSER PASSWORD 'postgres';"
psql -d postgres -c "CREATE DATABASE researchpilot OWNER postgres;"

# Enable pgvector extension
psql -U postgres -d researchpilot -c "CREATE EXTENSION IF NOT EXISTS vector;"
```

#### 3. Setup Python Backend
```bash
cd backend
cp ../.env.example .env

# Create virtual environment and install dependencies
uv venv
source .venv/bin/activate
uv pip install -e ".[dev]" greenlet "email-validator>=2.0.0"

# Run database schema migrations
PYTHONPATH=src uv run alembic upgrade head
```

#### 4. Launch Services in Separate Terminals

**Terminal 1 — Backend REST API:**
```bash
cd backend
PYTHONPATH=src uv run uvicorn researchpilot.main:app --host 0.0.0.0 --port 8000 --reload
```

**Terminal 2 — Background Job Worker:**
```bash
cd backend
PYTHONPATH=src uv run python -m researchpilot.jobs.worker
```

**Terminal 3 — Frontend Development Server:**
```bash
cd frontend
npm install
npm run dev
```

Visit **`http://localhost:5173`** in your browser.

---

## 13. End-to-End User Journey Walkthrough

```text
Step 1: Authenticate
└── Create a user account or sign in with existing credentials at /login.

Step 2: Initialize Workspace Project
└── Click "New Project" and specify a domain (e.g. "Brain Tumor MRI Segmentation Review").

Step 3: Ingest Academic Literature
└── Drag & drop PDFs into the project workspace (or use sample papers in data/sample_papers/).
└── The background worker extracts text, verifies checksums, chunks text, and computes embeddings.
└── Verify that all paper cards transition to the green "Ready" state.

Step 4: Formulate Research Query
└── Click "Start Research Run".
└── Enter your research question (e.g., "Compare 3D U-Net CNN architectures with Vision Transformers for volumetric glioma segmentation").
└── Select the target papers and click "Generate Research Plan".

Step 5: Human-in-the-Loop Plan Review
└── Review the generated sub-questions, methodological categories, and target dimensions.
└── Refine or add query targets, then click "Approve & Execute".

Step 6: Live Activity Monitoring
└── Watch the observable event timeline stream live tool executions:
    ├── search_paper_library (Hybrid RRF vector & keyword matches)
    ├── analyze_paper (Objective, architecture, and metric extraction)
    ├── compare_findings (Side-by-side performance benchmarking)
    └── detect_gaps (Literature discrepancy & research gap analysis)

Step 7: Explore Grounded Synthesis
└── Open the comprehensive literature review report across 4 dedicated views:
    ├── Thematic Review: Detailed narrative synthesis with inline verified citation tags.
    ├── Comparison Matrix: Side-by-side tables contrasting datasets, models, metrics, and comparability tiers.
    ├── Agreements & Variations: Highlighting cross-study consensus and context-dependent divergences.
    └── Research Gaps: Critical synthesis of unaddressed clinical and architectural challenges.

Step 8: Interactive Citation Provenance Inspection
└── Click any citation pill ([1], [2], [Gupta 2024]) to trigger the Evidence Inspector modal.
└── Inspect the exact verbatim excerpt retrieved from the chunk, similarity score, and 1-based page coordinates.
└── Click "View Full PDF" to open the source document directly.

Step 9: Export
└── Export your review as clean GitHub-Flavored Markdown or click "Print / Save PDF" for a formatted paper.
```

---

## 14. Verification, Testing & Quality Assurance

ResearchPilot maintains rigorous test coverage spanning unit, integration, and end-to-end browser tests.

### Backend Automated Test Suite
```bash
cd backend
uv run pytest -v
```
*Output: 10 passed across async orchestration, user authentication, multi-project ownership, PDF ingestion, and hybrid retrieval.*

### Code Quality & Static Analysis
```bash
cd backend
uv run ruff check src
```
*Output: All checks passed with zero linting violations.*

### Frontend Production Build & Unit Tests
```bash
cd frontend
npm test
npm run build
```
*Output: Type-checking clean (`tsc -b`), Vitest tests passing, Vite production bundle generated without errors.*

### Generating Synthetic Benchmark Papers
To generate synthetic academic benchmark PDFs locally for automated testing and demonstrations:
```bash
./scripts/generate_sample_papers.py
```
*(Automatically resolves the virtual environment and outputs PDFs to `data/sample_papers/`)*.

---

## 15. Security, Governance & Data Isolation

1. **Deterministic Grounding:** The system does not access the open web during synthesis and cannot cite external materials not provided in the workspace.
2. **Multi-Tenant Ownership Isolation:** Every database operation enforces strict user ownership (`WHERE project.user_id == current_user.id`). Users cannot access, search, or view another user's documents, runs, or citations.
3. **Cryptographic Integrity:** Files are verified by magic-byte checking and stored under unguessable UUID filenames, fully mitigating path traversal attempts (`../../etc/passwd`).
4. **Credential Safety:** Passwords are encrypted using Argon2id with unique cryptographic salts. JWT refresh tokens are hashed and rotated upon every issuance with support for immediate session revocation.

---

## 16. Troubleshooting Guide

### 1. Database Connection Refused (`connection refused on port 5432`)
- Ensure PostgreSQL is active:
  ```bash
  brew services list          # On macOS
  docker ps                   # If using Docker
  ```
- Confirm connection credentials in `.env`: `DATABASE_URL=postgresql+asyncpg://postgres:postgres@localhost:5432/researchpilot`.

### 2. Missing Vector Extension (`extension "vector" is not available`)
- Ensure `pgvector` is installed on your PostgreSQL server:
  ```bash
  psql -U postgres -d researchpilot -c "CREATE EXTENSION IF NOT EXISTS vector;"
  ```
- If running natively on macOS: `brew install pgvector`.

### 3. Background Jobs Remain in `queued` State
- Verify that the background worker process is running:
  ```bash
  cd backend && PYTHONPATH=src uv run python -m researchpilot.jobs.worker
  ```
- For Docker users, inspect worker container logs:
  ```bash
  docker logs -f researchpilot-worker
  ```

### 4. Port Conflict on Port 8000 or 5173
- Check which process is occupying the port:
  ```bash
  lsof -i :8000 -i :5173
  ```
- Terminate the conflicting process or alter `PORT` in `.env` and `vite.config.ts`.

---

## 17. License & Contribution

- **License:** Distributed under the permissive [MIT License](LICENSE).
- **Author:** Siddhartha Shukla ([GitHub Profile](https://github.com/SiddharthaShukla8))
- **Repository:** [https://github.com/SiddharthaShukla8/ResearchPilot-](https://github.com/SiddharthaShukla8/ResearchPilot-)

---

<div align="center">
  <sub>Built with precision for transparent, traceable, and grounded academic research.</sub>
</div>
