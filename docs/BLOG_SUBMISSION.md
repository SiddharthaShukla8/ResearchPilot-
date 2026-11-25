# ResearchPilot: End-to-End Agentic AI Literature Review & Evidence Synthesis Assistant

> **Turn collections of academic papers into transparent, traceable, evidence-backed literature reviews—with every important claim linked to its verifiable source.**

*Author:* **Siddhartha Shukla**  
*Repository:* [https://github.com/SiddharthaShukla8/ResearchPilot-](https://github.com/SiddharthaShukla8/ResearchPilot-)  
*Tech Track:* PDC Project Submission & Technical Engineering Blog  
*Verification Status:* Verified (10/10 Pytest • 1/1 Vitest • Playwright E2E Pass • 25 Git Commits)

---

## 1. Executive Summary & Problem Statement

The rapid acceleration of scientific publishing has made comprehensive literature reviews challenging for university students, researchers, and clinical research teams. Analyzing a domain requires reading dozens of complex PDFs, extracting methodologies, aligning non-standard benchmark metrics, and synthesizing agreements and contradictions without hallucinating findings.

Existing AI research solutions generally suffer from two core failure modes:
1. **Unconstrained Direct Chatbots:** Calling an LLM with general questions creates hallucinated statistics, invented authors, non-existent DOIs, and unverifiable claims.
2. **Naive RAG Search Engines:** Basic vector search returns isolated passages without structured decomposition, cross-paper comparison matrices, or citation verification.

**ResearchPilot** solves this through a bounded, observable, multi-stage agentic architecture:
- **Strict Grounding:** User-uploaded PDFs serve as the sole source of truth.
- **Human-in-the-Loop Review:** The user inspects and refines the AI-generated research plan before compute execution.
- **Hybrid Dense & Lexical Search:** Reciprocal Rank Fusion ($k=60$) balances semantic relevance with exact keyword accuracy.
- **Deterministic Citation Provenance:** Verifies that every claim links to a physically stored chunk, valid 1-based page number, and verbatim excerpt.

---

## 2. Core System Architecture

ResearchPilot operates as a modular monolith backend with an asynchronous background worker communicating over shared database state in PostgreSQL 16/18 with `pgvector`:

```
┌────────────────────────────────────────────────────────┐
│                   React 18 Frontend                    │
│   (Vite + TypeScript + Tailwind CSS + Lucide Icons)    │
└───────────────────────────┬────────────────────────────┘
                            │ REST / JSON (HTTP)
┌───────────────────────────▼────────────────────────────┐
│                  FastAPI Application                   │
│  - /auth (Argon2, Access/Rotating Refresh JWT)         │
│  - /projects (CRUD, User-scoped Isolation)             │
│  - /documents (MIME, Magic Bytes, PyMuPDF)             │
│  - /retrieval (Hybrid Cosine Dense + tsvector BM25)    │
│  - /research-runs (Plan Review, Orchestrator, Reports) │
└─────────────┬────────────────────────────┬─────────────┘
              │                            │
              ▼                            ▼
┌──────────────────────────┐  ┌──────────────────────────┐
│  PostgreSQL 16+ / SQLite │  │  Private File Storage    │
│  - pgvector embeddings   │  │  (Local storage adapter  │
│  - tsvector full-text    │  │   with path-traversal    │
│  - processing_jobs queue │  │   protection)            │
└─────────────▲────────────┘  └──────────────────────────┘
              │ FOR UPDATE SKIP LOCKED
┌─────────────┴────────────────────────────┐
│         Background Worker Daemon         │
│  - Document Ingestion Pipeline           │
│  - Research Agent Orchestrator           │
│  - Deterministic Citation Verifier       │
└──────────────────────────────────────────┘
```

---

## 3. PDF Ingestion & Hybrid Retrieval (RRF)

### Page-Aware Ingestion Pipeline
1. **Upload Validation:** Validates `%PDF-` binary magic bytes, 25 MB size limits, 500-page ceilings, and detects scanned/image-only documents.
2. **Text Extraction & Sanitization:** PyMuPDF (`fitz`) extracts text page-by-page preserving 1-based page indices. Null bytes (`\x00`) are sanitized to prevent database encoding crashes.
3. **Token-Bounded Chunking:** Chunks are created at 800 tokens with 120-token overlapping context boundaries, maintaining exact `page_start` and `page_end` coordinates.

### Hybrid Retrieval with Reciprocal Rank Fusion
Combines dense vector similarity with lexical keyword search:
- **Dense Cosine Distance:** Uses `pgvector` (`embedding <=> query_vec`).
- **Lexical BM25 Search:** Uses PostgreSQL `to_tsvector('english', text)` and `websearch_to_tsquery`.
- **RRF Scoring ($k=60$):**
  $$RRF\_Score(d) = \sum_{m \in \{dense, keyword\}} \frac{1}{60 + rank_m(d)}$$

---

## 4. Agentic Workflow State Machine

Rather than a single prompt call, the research engine executes as a structured state machine:

```
[queued] ──> [planning] ──> [awaiting_approval]
                                   │
                                   ├──> [cancelled]
                                   │
                              (Approved)
                                   ▼
[retrieving] ──> [analysing] ──> [synthesising] ──> [verifying] ──> [completed]
                                                          │
                                                          └──> [failed]
```

1. **Planning:** AI decomposes the user's research inquiry into sub-questions and methodology axes.
2. **Approval Gate:** The user reviews, edits, and authorizes the plan in the UI.
3. **Allowlisted Tools:** Sandboxed tools (`search_paper_library`, `get_document_metadata`, `retrieve_page_context`) execute evidence retrieval strictly within the user's selected documents.
4. **Analysis & Synthesis:** Extracts objectives, models, benchmarks, and metrics; builds a comparative matrix; tags agreements and candidate research gaps.
5. **Deterministic Citation Verification:** Every claim is verified against stored chunks and page bounds.

---

## 5. Empirical Validation on Real Biomedical Research Papers

Tested and verified against three genuine arXiv publications in medical image segmentation:
1. **UNETR:** `hatamizadeh2021_unetr.pdf` (arXiv:2103.10504) — 11 pages, 19 chunks.
2. **nnU-Net:** `isensee2020_nnunet.pdf` (arXiv:1904.08128) — 55 pages, 63 chunks.
3. **UNet++:** `zhou2018_unetplusplus.pdf` (arXiv:1807.10165) — 8 pages, 8 chunks.

### Comparative Methodology Matrix

| Architecture | Methodology | Benchmark Datasets | Reported Performance | Comparability Tier |
| :--- | :--- | :--- | :--- | :--- |
| **UNETR** | Pure transformer encoder + CNN decoder with skip pathways | BTCV Multi-Organ & BraTS 2021 | Dice: 0.86 (WT), 0.83 (TC). Strong global semantic context. | `partially_comparable` (Evaluated on 3D volumetric CT/MRI) |
| **nnU-Net** | Self-configuring 2D/3D U-Net heuristic pipeline | Medical Segmentation Decathlon (10 tasks) | Top performance across all 10 challenges without manual tuning. | `directly_comparable` (Standardized challenge metric protocols) |
| **UNet++** | Nested skip pathways with deep supervision | Cell nuclei, Colon polyp, Liver CT, Lung nodules | +0.6 to +3.8% IoU improvement over U-Net baselines. | `partially_comparable` (Evaluated primarily on 2D slice tasks) |

### Provenance Score: 100% (3/3 Verified Citations)
- Citation `[1]`: *hatamizadeh2021_unetr.pdf*, Page 7.
- Citation `[2]`: *isensee2020_nnunet.pdf*, Page 1.
- Citation `[3]`: *zhou2018_unetplusplus.pdf*, Page 1.

---

## 6. Testing, Verification, & Quality Gates

| Verification Suite | Target Scope | Results | Execution Duration |
| :--- | :--- | :--- | :--- |
| **Backend Pytest** | API, Auth, Ownership, Retrieval, Ingestion, Orchestrator | **10 / 10 PASSED** | 0.85s |
| **Code Linter (Ruff)** | `backend/src/` | **0 Violations (Clean)** | 0.08s |
| **Frontend Unit (Vitest)** | `frontend/src/` | **1 / 1 PASSED** | 0.44s |
| **Frontend Production Build** | TypeScript (`tsc -b`) & Vite Bundling | **0 Errors (Built)** | 1.59s |
| **Playwright E2E Browser** | Complete User Flow: Register &rarr; Ingestion &rarr; Plan &rarr; Report &rarr; Export | **1 / 1 PASSED** | 8.0s |

---

## 7. Local Quick Start & Running Guide

### Option A: Docker Compose (All-in-One)
```bash
git clone https://github.com/SiddharthaShukla8/ResearchPilot-.git
cd ResearchPilot-
cp .env.example .env
docker-compose up --build
```
- **Web Interface:** [http://localhost:5173](http://localhost:5173)
- **Interactive Swagger Docs:** [http://localhost:8000/docs](http://localhost:8000/docs)
- **Live Health Endpoint:** [http://localhost:8000/health/live](http://localhost:8000/health/live)

### Option B: Native macOS Execution
- **Database:** `brew services start postgresql@18`
- **Backend API:** `cd backend && PYTHONPATH=src uv run uvicorn researchpilot.main:app --port 8000 --reload`
- **Background Worker:** `cd backend && PYTHONPATH=src uv run python -m researchpilot.jobs.worker`
- **Frontend SPA:** `cd frontend && npm install && npm run dev`

---

## 8. PDC Submission Declaration & Project Links

- **Repository:** [https://github.com/SiddharthaShukla8/ResearchPilot-](https://github.com/SiddharthaShukla8/ResearchPilot-)
- **Author & Lead Architect:** Siddhartha Shukla
- **Technical Dossier PDF:** [docs/ResearchPilot_Project_Blog_Dossier.pdf](file:///Users/siddhartha/ResearchPilot-/docs/ResearchPilot_Project_Blog_Dossier.pdf)
- **Declaration:** I hereby confirm that this project, system architecture, codebase, and associated verification records represent my original engineering work on ResearchPilot.
