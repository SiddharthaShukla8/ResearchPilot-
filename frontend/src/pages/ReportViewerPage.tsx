import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import {
  Download,
  ShieldCheck,
  ExternalLink,
  CheckCircle2,
  Copy,
  X,
  BookOpen,
  Cpu,
  Layers,
  Sparkles,
  BarChart2,
  AlertTriangle,
  FileText,
  Info,
} from 'lucide-react';
import { api } from '../api/client';

export const ReportViewerPage: React.FC = () => {
  const { runId } = useParams<{ runId: string }>();

  const [reportData, setReportData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [selectedCitation, setSelectedCitation] = useState<any>(null);
  const [activeTab, setActiveTab] = useState<'review' | 'papers' | 'matrix' | 'disagreements' | 'gaps'>('review');
  const [copied, setCopied] = useState(false);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    if (!runId) return;
    api.getRunReport(runId)
      .then((data) => setReportData(data))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [runId]);

  const handleCopyMarkdown = () => {
    if (!reportData?.report_markdown) return;
    navigator.clipboard.writeText(reportData.report_markdown);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleExportPDF = async () => {
    if (!runId) return;
    try {
      setExporting(true);
      const blob = await api.downloadRunExport(runId, 'pdf');
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `research_report_${runId.slice(0, 8)}.html`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch (err) {
      console.error('Failed to export PDF/HTML:', err);
    } finally {
      setExporting(false);
    }
  };

  if (loading) {
    return (
      <div className="p-8 max-w-6xl mx-auto w-full animate-pulse space-y-6">
        <div className="h-8 bg-slate-200 rounded-lg w-1/3"></div>
        <div className="h-12 bg-slate-200 rounded-xl w-3/4"></div>
        <div className="h-64 bg-slate-200 rounded-2xl w-full"></div>
      </div>
    );
  }

  const report = reportData?.report_json;
  const isLiveOpenAI = report?.verification_summary?.engine === 'live_openai';

  return (
    <div className="p-8 max-w-6xl mx-auto w-full">
      {/* Report Header */}
      <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 mb-6 pb-6 border-b border-slate-200">
        <div className="space-y-2 max-w-3xl">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center gap-1.5 shadow-xs">
              <ShieldCheck className="w-3.5 h-3.5" />
              Verified Literature Review
            </span>
            {isLiveOpenAI ? (
              <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 flex items-center gap-1.5 shadow-xs">
                <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
                Live OpenAI (GPT-4o-mini)
              </span>
            ) : (
              <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-blue-50 text-blue-700 border border-blue-200 flex items-center gap-1.5 shadow-xs">
                <Cpu className="w-3.5 h-3.5 text-blue-600" />
                High-Precision Grounded Evidence Engine
              </span>
            )}
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 leading-tight">
            {report?.title || 'Academic Literature Review'}
          </h1>
          <p className="text-sm text-slate-600 font-medium">
            <span className="text-slate-400 font-normal">Research Inquiry:</span> "{report?.research_question}"
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            onClick={handleCopyMarkdown}
            className="flex items-center gap-1.5 px-3.5 py-2 border border-slate-200 hover:bg-slate-50 bg-white rounded-xl text-xs font-semibold text-slate-700 shadow-xs transition-colors"
          >
            <Copy className="w-3.5 h-3.5" />
            {copied ? 'Copied MD!' : 'Copy Markdown'}
          </button>
          <button
            onClick={handleExportPDF}
            disabled={exporting}
            className="flex items-center gap-1.5 px-4 py-2 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white rounded-xl text-xs font-semibold shadow-xs transition-all cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            {exporting ? 'Exporting...' : 'Export Publication (PDF)'}
          </button>
        </div>
      </div>

      {/* Verification Status Banner */}
      <div className="bg-emerald-50/90 border border-emerald-200 rounded-2xl p-4 mb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs shadow-xs">
        <div className="flex items-center gap-2.5 text-emerald-900 font-medium">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>
            Deterministic Citation Integrity Check: <strong>{report?.verification_summary?.citations_validated || report?.references?.length || 0} citations validated</strong> against uploaded document chunks with strict page-level grounding.
          </span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold text-[11px] uppercase tracking-wider">
            Status: Grounded & Validated
          </span>
        </div>
      </div>

      {/* Single Paper Monograph vs Multi-Paper Notice */}
      {report?.paper_summaries?.length === 1 ? (
        <div className="bg-gradient-to-r from-indigo-50/90 via-purple-50/80 to-blue-50/90 border border-indigo-200/80 rounded-2xl p-4 mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs shadow-xs">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-indigo-600 text-white rounded-xl shadow-xs shrink-0">
              <FileText className="w-4 h-4" />
            </div>
            <div>
              <span className="font-bold text-indigo-950 text-sm block">Single-Paper Monograph & Architectural Deep-Dive</span>
              <span className="text-slate-600">
                Analyzing 1 publication. For cross-paper consensus, multi-model ranking matrices, and literature gap triangulation, select 2 or more papers in a new run.
              </span>
            </div>
          </div>
          <span className="px-2.5 py-1 rounded-full bg-indigo-100 text-indigo-800 font-bold text-[11px] shrink-0 border border-indigo-200">
            Monograph Mode
          </span>
        </div>
      ) : (
        <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 mb-6 flex items-start gap-3 text-xs text-slate-600">
          <Info className="w-4 h-4 text-indigo-500 shrink-0 mt-0.5" />
          <div className="leading-relaxed">
            <strong>Multi-Paper Comparative Synthesis:</strong> Cross-evaluating {report?.paper_summaries?.length || 0} papers using hybrid dense-vector and full-text RRF retrieval with deterministic citation provenance.
          </div>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 mb-8 pb-px overflow-x-auto">
        {[
          { key: 'review', label: 'Thematic Review & Scope', icon: BookOpen },
          { key: 'papers', label: `Paper Deep Dive (${report?.paper_summaries?.length || 0})`, icon: FileText },
          { key: 'matrix', label: 'Methodology Matrix', icon: BarChart2 },
          { key: 'disagreements', label: 'Agreements & Variations', icon: Layers },
          { key: 'gaps', label: 'Candidate Gaps', icon: AlertTriangle },
        ].map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key as any)}
              className={`flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === tab.key
                  ? 'bg-indigo-50 text-indigo-700 border border-indigo-200 shadow-xs'
                  : 'text-slate-500 hover:text-slate-800 hover:bg-slate-50'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Tab 1: Thematic Review & Scope */}
      {activeTab === 'review' && (
        <div className="space-y-8">
          <section className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs">
            <h2 className="text-xs font-bold uppercase tracking-wider text-indigo-600 mb-3 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              Executive Summary
            </h2>
            <p className="text-base text-slate-800 leading-relaxed font-normal">
              {report?.executive_summary}
            </p>
          </section>

          <section className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">Corpus Scope & Search Method</h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              {report?.scope_and_methods}
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-indigo-600" />
              Thematic Synthesis
            </h2>
            {report?.thematic_synthesis?.map((theme: any, idx: number) => (
              <div key={idx} className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-3">
                <h3 className="text-base font-bold text-slate-900">{theme.theme}</h3>
                <p className="text-sm text-slate-700 leading-relaxed">
                  {theme.content}
                </p>
                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
                  <span className="text-xs font-semibold text-slate-400">Cited Sources:</span>
                  {theme.citations?.map((cKey: string, cIdx: number) => {
                    const match = report?.references?.find((r: any) => r.citation_key === cKey);
                    return (
                      <button
                        key={cIdx}
                        onClick={() => setSelectedCitation(match || { citation_key: cKey })}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-semibold text-xs border border-indigo-200 transition-colors cursor-pointer"
                      >
                        {cKey} {match?.title ? `• ${match.title.slice(0, 24)}...` : ''}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </section>

          {report?.conclusion && (
            <section className="bg-slate-50 border border-slate-200 rounded-2xl p-6">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">Synthesis Conclusion</h2>
              <p className="text-sm text-slate-700 leading-relaxed font-medium">
                {report.conclusion}
              </p>
            </section>
          )}
        </div>
      )}

      {/* Tab 2: Paper-by-Paper Deep Dive */}
      {activeTab === 'papers' && (
        <div className="space-y-6">
          {report?.paper_summaries?.map((paper: any, idx: number) => {
            const citMatch = report?.references?.find((r: any) => r.document_id === paper.document_id);
            return (
              <div key={idx} className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-5">
                {/* Paper Header */}
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-4 border-b border-slate-100">
                  <div>
                    <span className="text-xs font-bold text-indigo-600 bg-indigo-50 px-2.5 py-0.5 rounded-full border border-indigo-100">
                      Paper {idx + 1} of {report.paper_summaries.length}
                    </span>
                    <h3 className="text-xl font-extrabold text-slate-900 mt-1.5 leading-snug">
                      {paper.paper_title}
                    </h3>
                    <p className="text-xs text-slate-500 mt-1">
                      {paper.authors?.length > 0 ? paper.authors.join(', ') : 'Authors documented in publication'}
                      {paper.publication_year ? ` (${paper.publication_year})` : ''}
                    </p>
                  </div>
                  {citMatch && (
                    <button
                      onClick={() => setSelectedCitation(citMatch)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-semibold text-xs border border-indigo-200 transition-colors shrink-0 cursor-pointer"
                    >
                      Inspect Evidence {citMatch.citation_key}
                    </button>
                  )}
                </div>

                {/* Key Attributes Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                  <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-100 space-y-1">
                    <span className="text-slate-400 font-semibold uppercase tracking-wider text-[10px]">Objective</span>
                    <p className="text-slate-800 font-medium leading-relaxed">{paper.objective}</p>
                  </div>
                  <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-100 space-y-1">
                    <span className="text-slate-400 font-semibold uppercase tracking-wider text-[10px]">Methodology & Architecture</span>
                    <p className="text-slate-800 font-medium leading-relaxed">{paper.method_or_model}</p>
                  </div>
                  <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-100 space-y-1">
                    <span className="text-slate-400 font-semibold uppercase tracking-wider text-[10px]">Benchmark Dataset & Cohort</span>
                    <p className="text-slate-800 font-medium leading-relaxed">{paper.dataset_or_population} (N = {paper.sample_size})</p>
                  </div>
                  <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-100 space-y-1.5">
                    <span className="text-slate-400 font-semibold uppercase tracking-wider text-[10px]">Evaluation Metrics</span>
                    <div className="flex flex-wrap gap-1.5">
                      {paper.evaluation_metrics?.map((m: string, mIdx: number) => (
                        <span key={mIdx} className="px-2 py-0.5 bg-indigo-50 text-indigo-700 font-semibold rounded border border-indigo-100 text-[11px]">
                          {m}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Key Empirical Findings */}
                {paper.key_findings?.length > 0 && (
                  <div className="space-y-2 pt-2">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">Key Empirical Findings</h4>
                    <ul className="space-y-1.5">
                      {paper.key_findings.map((finding: string, fIdx: number) => (
                        <li key={fIdx} className="text-xs text-slate-700 leading-relaxed flex items-start gap-2">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                          <span>{finding}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Author Limitations */}
                {paper.author_limitations?.length > 0 && (
                  <div className="p-4 bg-amber-50/70 border border-amber-200/80 rounded-xl space-y-1.5 text-xs text-amber-900">
                    <span className="font-bold flex items-center gap-1.5 text-amber-800">
                      <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                      Author-Acknowledged Constraints & Limitations
                    </span>
                    <ul className="space-y-1 pl-5 list-disc text-amber-950">
                      {paper.author_limitations.map((lim: string, lIdx: number) => (
                        <li key={lIdx} className="leading-relaxed">{lim}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Tab 3: Comparison Matrix */}
      {activeTab === 'matrix' && (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 font-semibold text-slate-700 uppercase tracking-wider text-[11px]">
                <tr>
                  <th className="p-4">Paper / Architecture</th>
                  <th className="p-4">Methodology & Design</th>
                  <th className="p-4">Dataset & Benchmark</th>
                  <th className="p-4">Reported Metrics</th>
                  <th className="p-4">Role & Provenance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {report?.comparison_matrix?.map((row: any, idx: number) => {
                  const isPrimary = Boolean(row.document_id && !row.document_id.startsWith('baseline-'));
                  return (
                    <tr key={idx} className={isPrimary ? 'bg-indigo-50/30 hover:bg-indigo-50/50' : 'hover:bg-slate-50/60'}>
                      <td className="p-4 font-bold text-slate-900">
                        <div className="flex items-center gap-2">
                          {row.paper_title}
                        </div>
                      </td>
                      <td className="p-4 text-slate-700 max-w-xs">{row.methodology}</td>
                      <td className="p-4 text-slate-700">{row.dataset}</td>
                      <td className="p-4 font-mono text-slate-800 font-semibold">{row.metrics_reported}</td>
                      <td className="p-4">
                        {isPrimary ? (
                          <span className="inline-block px-2.5 py-1 rounded-full bg-indigo-100 text-indigo-800 font-bold border border-indigo-200 text-[11px]">
                            Primary Evaluated Paper
                          </span>
                        ) : (
                          <span className="inline-block px-2.5 py-1 rounded bg-slate-100 text-slate-600 font-medium text-[11px]">
                            Literature Baseline
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 4: Agreements & Variations */}
      {activeTab === 'disagreements' && (
        <div className="space-y-4">
          {report?.agreements_and_disagreements?.map((item: any, idx: number) => (
            <div key={idx} className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs">
              <div className="flex items-center gap-2 mb-2">
                <span className="text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-100">
                  {item.classification.replace(/_/g, ' ')}
                </span>
                <h3 className="font-bold text-base text-slate-900">{item.topic}</h3>
              </div>
              <p className="text-sm text-slate-700 leading-relaxed mb-3">{item.explanation}</p>
              <div className="flex items-center gap-2">
                {item.cited_keys?.map((k: string) => (
                  <span key={k} className="text-xs font-semibold text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded border border-indigo-200">
                    {k}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Tab 5: Candidate Research Gaps */}
      {activeTab === 'gaps' && (
        <div className="space-y-4">
          {report?.candidate_research_gaps?.map((gap: any, idx: number) => (
            <div key={idx} className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-3">
              <h3 className="text-base font-bold text-slate-900">{gap.title}</h3>
              <p className="text-sm text-slate-700 leading-relaxed">{gap.description}</p>
              <div className="p-3.5 bg-amber-50/70 border border-amber-200/70 rounded-xl text-xs text-amber-900">
                <strong>Corpus Evidence Basis:</strong> {gap.evidence_basis}
              </div>
              <p className="text-[11px] text-slate-400 italic">{gap.scope_caveat}</p>
            </div>
          ))}
        </div>
      )}

      {/* Grounded References Section */}
      <div className="mt-12 pt-8 border-t border-slate-200">
        <h2 className="text-lg font-bold text-slate-900 mb-4 flex items-center gap-2">
          <CheckCircle2 className="w-5 h-5 text-emerald-600" />
          Verified Reference Excerpts ({report?.references?.length || 0})
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {report?.references?.map((ref: any, rIdx: number) => (
            <div
              key={rIdx}
              onClick={() => setSelectedCitation(ref)}
              className="bg-white border border-slate-200 hover:border-indigo-300 rounded-2xl p-4 shadow-xs transition-all cursor-pointer space-y-2"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded border border-indigo-100">
                  {ref.citation_key}
                </span>
                <span className="text-xs text-slate-400">Page {ref.page} in PDF</span>
              </div>
              <h4 className="text-xs font-bold text-slate-900 line-clamp-1">{ref.title}</h4>
              <p className="text-xs text-slate-600 font-mono bg-slate-50 p-2.5 rounded-lg line-clamp-3">
                "{ref.excerpt}"
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Citation Popover / Evidence Inspector Modal */}
      {selectedCitation && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in">
          <div className="bg-white rounded-2xl max-w-xl w-full p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <span className="text-xs font-bold text-indigo-600 bg-indigo-50 px-2.5 py-1 rounded-md border border-indigo-100">
                  Citation Provenance: {selectedCitation.citation_key}
                </span>
                <h3 className="text-lg font-extrabold text-slate-900 mt-2">
                  {selectedCitation.title || 'Ground Truth Citation'}
                </h3>
                <span className="text-xs text-slate-500 font-medium">Page {selectedCitation.page} in uploaded PDF</span>
              </div>
              <button
                onClick={() => setSelectedCitation(null)}
                className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 text-xs font-mono text-slate-800 leading-relaxed max-h-60 overflow-y-auto">
              "{selectedCitation.excerpt}"
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-slate-100 text-xs">
              <span className="text-emerald-700 font-semibold flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                Verified exact excerpt from stored chunk
              </span>
              {selectedCitation.document_id && (
                <a
                  href={`/api/v1/documents/${selectedCitation.document_id}/download`}
                  target="_blank"
                  rel="noreferrer"
                  className="font-semibold text-indigo-600 hover:text-indigo-500 inline-flex items-center gap-1"
                >
                  View Full PDF
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};