import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import axios from 'axios';
import { io } from 'socket.io-client';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Brain,
  CheckCircle2,
  ChevronRight,
  Clock,
  Cpu,
  Database,
  Download,
  Eye,
  FileImage,
  FileText,
  Fingerprint,
  Gauge,
  History,
  ImageUp,
  Info,
  Layers,
  Lock,
  LogOut,
  Moon,
  Radar,
  Search,
  Shield,
  ShieldAlert,
  Sparkles,
  Sun,
  UploadCloud,
  Users,
  Zap
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts';
import './styles.css';

type User = { name: string; email: string; role: string; token: string };
type RiskLevel = 'Low' | 'Medium' | 'High' | 'Critical';
type Prediction = {
  id: string;
  filename: string;
  prediction: string;
  normalizedPrediction: 'REAL' | 'FAKE' | 'SUSPICIOUS';
  confidence: number;
  calibratedConfidence?: number;
  riskLevel: RiskLevel;
  model: string;
  modelKey?: string;
  inferenceMs: number;
  processedAt: string;
  topScores: { label: string; score: number }[];
  notes: string[];
  imageUrl?: string;
  usedFallback?: boolean;
  artifactAnalysis?: Record<string, any>;
  explanationMap?: { x: number; y: number; intensity: number; reason: string }[];
  reviewerComment?: string;
  caseStatus?: string;
};
type ModelOption = { key: string; name: string; family: string; status: string; backend: string; description: string };
type Metrics = { confusionMatrix: { name: string; value: number }[]; scores: { metric: string; value: number }[]; roc: { fpr: number; tpr: number }[] };

const api = axios.create({ baseURL: '/api' });
const demoUsers = [
  { label: 'Admin', email: 'admin@deepfakeshield.ai', password: 'password123' },
  { label: 'AI Analyst', email: 'analyst@deepfakeshield.ai', password: 'password123' },
  { label: 'Reviewer', email: 'reviewer@deepfakeshield.ai', password: 'password123' }
];
const trend = [
  { day: 'Mon', real: 18, fake: 7 }, { day: 'Tue', real: 22, fake: 11 }, { day: 'Wed', real: 16, fake: 13 },
  { day: 'Thu', real: 28, fake: 9 }, { day: 'Fri', real: 25, fake: 16 }, { day: 'Sat', real: 19, fake: 6 }, { day: 'Sun', real: 31, fake: 18 }
];

function pct(value?: number) { return `${Math.round((value || 0) * 100)}%`; }
function riskClass(risk?: string) { return `risk ${String(risk || 'low').toLowerCase()}`; }
function downloadText(filename: string, content: string) {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename; a.click(); URL.revokeObjectURL(url);
}

function Login({ onLogin }: { onLogin: (user: User) => void }) {
  const [email, setEmail] = useState('admin@deepfakeshield.ai');
  const [password, setPassword] = useState('password123');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault(); setLoading(true); setError('');
    try { const res = await api.post('/auth/login', { email, password }); onLogin(res.data.user); }
    catch (err: any) { setError(err?.response?.data?.message || 'Login failed'); }
    finally { setLoading(false); }
  }
  return (
    <main className="login-page">
      <div className="grid-bg" />
      <motion.section className="login-hero" initial={{ opacity: 0, y: 22 }} animate={{ opacity: 1, y: 0 }}>
        <div className="brand-row"><div className="brand-icon"><Shield /></div><div><h1>DeepFakeShield</h1><p>Real AI Edition 2.0</p></div></div>
        <h2>AI-powered fake image detection with model selection, artifact review, and analyst reporting.</h2>
        <p className="hero-copy">Upload single or batch images, run a real Hugging Face-backed model route, review confidence, inspect artifact indicators, and export analyst-ready reports.</p>
        <div className="scanner-card"><div className="scanner-line" /><Radar className="scanner-icon" /><div><strong>Real inference architecture</strong><span>React → Express API Gateway → FastAPI AI Service → Hugging Face Transformers</span></div></div>
      </motion.section>
      <motion.form className="login-card" onSubmit={handleSubmit} initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }}>
        <div className="card-kicker"><Lock size={16} /> Secure analyst console</div>
        <h3>Enter AI Detection Console</h3>
        <label>Email</label><input value={email} onChange={(e) => setEmail(e.target.value)} type="email" />
        <label>Password</label><input value={password} onChange={(e) => setPassword(e.target.value)} type="password" />
        {error && <div className="error-box">{error}</div>}
        <motion.button whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }} className="primary-btn" type="submit" disabled={loading}>{loading ? 'Authenticating...' : 'Launch Real AI Console'}</motion.button>
        <div className="demo-grid">{demoUsers.map((u) => <button key={u.email} type="button" onClick={() => { setEmail(u.email); setPassword(u.password); }}><strong>{u.label}</strong><span>{u.email}</span></button>)}</div>
      </motion.form>
    </main>
  );
}

function Sidebar({ user, active, setActive, onLogout }: { user: User; active: string; setActive: (v: string) => void; onLogout: () => void }) {
  const items = ['Dashboard', 'Image Analyzer', 'Model Lab', 'Reports', 'Audit Logs', 'Settings'];
  return (
    <aside className="sidebar">
      <div className="side-brand"><ShieldAlert /><span>DeepFakeShield</span></div>
      <nav>{items.map((item) => <button key={item} onClick={() => setActive(item)} className={active === item ? 'active' : ''}>{item}</button>)}</nav>
      <div className="side-user"><div className="avatar">{user.name[0]}</div><div><strong>{user.name}</strong><span>{user.role}</span></div></div>
      <button className="logout" onClick={onLogout}><LogOut size={16} /> Logout</button>
    </aside>
  );
}

function Dashboard({ user, onLogout }: { user: User; onLogout: () => void }) {
  const [active, setActive] = useState('Dashboard');
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState('');
  const [batchFiles, setBatchFiles] = useState<File[]>([]);
  const [result, setResult] = useState<Prediction | null>(null);
  const [selectedReport, setSelectedReport] = useState<Prediction | null>(null);
  const [history, setHistory] = useState<Prediction[]>([]);
  const [alerts, setAlerts] = useState<string[]>(['System ready: FastAPI AI service expected at http://localhost:8000']);
  const [models, setModels] = useState<ModelOption[]>([]);
  const [modelKey, setModelKey] = useState('hf-vit-default');
  const [metrics, setMetrics] = useState<Metrics | null>(null);
  const [health, setHealth] = useState<any>(null);
  const [audit, setAudit] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [batchLoading, setBatchLoading] = useState(false);
  const [query, setQuery] = useState('');
  const [riskFilter, setRiskFilter] = useState('All');
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const [reviewComment, setReviewComment] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const batchRef = useRef<HTMLInputElement>(null);

  async function refreshData() {
    const [hist, modelRes, metricRes, healthRes, auditRes] = await Promise.allSettled([
      api.get('/history'), api.get('/models'), api.get('/metrics'), api.get('/health'), api.get('/audit')
    ]);
    if (hist.status === 'fulfilled') setHistory(hist.value.data.items || []);
    if (modelRes.status === 'fulfilled') setModels(modelRes.value.data.items || []);
    if (metricRes.status === 'fulfilled') setMetrics(metricRes.value.data);
    if (healthRes.status === 'fulfilled') setHealth(healthRes.value.data);
    if (auditRes.status === 'fulfilled') setAudit(auditRes.value.data.items || []);
  }

  useEffect(() => {
    refreshData();
    const socket = io('http://localhost:5000');
    socket.on('ai-alert', (msg) => setAlerts((prev) => [msg.text, ...prev].slice(0, 5)));
    const timer = window.setInterval(() => api.get('/health').then((r) => setHealth(r.data)).catch(() => null), 15000);
    return () => { socket.disconnect(); window.clearInterval(timer); };
  }, []);

  const stats = useMemo(() => {
    const fake = history.filter((x) => x.normalizedPrediction !== 'REAL').length;
    const real = history.filter((x) => x.normalizedPrediction === 'REAL').length;
    const avg = history.length ? history.reduce((s, x) => s + x.confidence, 0) / history.length : 0;
    return { total: history.length, fake, real, avg };
  }, [history]);

  const filteredHistory = useMemo(() => history.filter((item) => {
    const matchQuery = `${item.filename} ${item.normalizedPrediction} ${item.riskLevel} ${item.model}`.toLowerCase().includes(query.toLowerCase());
    const matchRisk = riskFilter === 'All' || item.riskLevel === riskFilter || item.normalizedPrediction === riskFilter;
    return matchQuery && matchRisk;
  }), [history, query, riskFilter]);

  function chooseFile(selected?: File) {
    if (!selected) return;
    setFile(selected); setPreview(URL.createObjectURL(selected)); setResult(null); setActive('Image Analyzer');
  }
  function chooseBatch(files?: FileList | null) { if (files?.length) setBatchFiles(Array.from(files).slice(0, 10)); }

  async function analyze() {
    if (!file) return;
    setLoading(true);
    const form = new FormData();
    form.append('image', file); form.append('modelKey', modelKey); form.append('actor', user.email);
    try {
      const res = await api.post('/analyze', form, { headers: { 'Content-Type': 'multipart/form-data' } });
      setResult(res.data.result); setHistory((prev) => [res.data.result, ...prev]); setSelectedReport(res.data.result);
      setActive('Image Analyzer'); refreshData();
    } catch (err: any) { alert(err?.response?.data?.message || 'Analysis failed. Make sure server and AI service are running.'); }
    finally { setLoading(false); }
  }

  async function analyzeBatch() {
    if (!batchFiles.length) return;
    setBatchLoading(true);
    const form = new FormData();
    batchFiles.forEach((f) => form.append('images', f)); form.append('modelKey', modelKey); form.append('actor', user.email);
    try {
      const res = await api.post('/analyze-batch', form, { headers: { 'Content-Type': 'multipart/form-data' } });
      setHistory((prev) => [...res.data.results, ...prev]); setResult(res.data.results[0]); setSelectedReport(res.data.results[0]); setBatchFiles([]); refreshData();
    } catch (err: any) { alert(err?.response?.data?.message || 'Batch analysis failed.'); }
    finally { setBatchLoading(false); }
  }

  async function saveReview(status: string) {
    if (!selectedReport) return;
    const res = await api.patch(`/history/${selectedReport.id}/review`, { comment: reviewComment, status, actor: user.email });
    setSelectedReport(res.data.item);
    setHistory((prev) => prev.map((x) => x.id === res.data.item.id ? res.data.item : x));
    refreshData();
  }

  function exportReport(item = selectedReport) {
    if (!item) return;
    const lines = [
      'DeepFakeShield Detection Report', '================================',
      `Report ID: ${item.id}`, `File: ${item.filename}`, `Prediction: ${item.normalizedPrediction}`, `Risk: ${item.riskLevel}`,
      `Confidence: ${pct(item.confidence)}`, `Calibrated confidence: ${pct(item.calibratedConfidence || item.confidence)}`,
      `Model: ${item.model}`, `Inference time: ${item.inferenceMs} ms`, `Processed: ${new Date(item.processedAt).toLocaleString()}`,
      '', 'Top Scores:', ...item.topScores.map((s) => `- ${s.label}: ${pct(s.score)}`),
      '', 'Artifact Analysis:', ...Object.entries(item.artifactAnalysis || {}).map(([k, v]) => `- ${k}: ${Array.isArray(v) ? v.join('; ') : String(v)}`),
      '', 'Notes:', ...item.notes.map((n) => `- ${n}`), '', `Reviewer Comment: ${item.reviewerComment || 'N/A'}`
    ];
    downloadText(`${item.filename.replace(/\.[^.]+$/, '')}-deepfakeshield-report.txt`, lines.join('\n'));
  }

  const pieData = [
    { name: 'Real', value: Math.max(stats.real, 1), color: '#22c55e' },
    { name: 'Fake/Suspicious', value: Math.max(stats.fake, 1), color: '#ef4444' }
  ];

  return (
    <div className={`app-shell ${theme === 'light' ? 'light-mode' : ''}`}>
      <Sidebar user={user} active={active} setActive={setActive} onLogout={onLogout} />
      <main className="main">
        <header className="topbar">
          <div><p className="eyebrow">Real AI integration project</p><h1>Fake Image Detection Console</h1></div>
          <div className="top-actions">
            <div className="status-pill"><Activity size={16} /> API {health?.api || 'checking'} · AI {health?.aiService || 'checking'}</div>
            <button className="icon-btn" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>{theme === 'dark' ? <Sun /> : <Moon />}</button>
          </div>
        </header>
        <section className="kpi-grid">
          <Kpi icon={FileImage} label="Images analyzed" value={String(stats.total)} />
          <Kpi icon={ShieldAlert} label="Fake/suspicious" value={String(stats.fake)} danger />
          <Kpi icon={CheckCircle2} label="Real samples" value={String(stats.real)} />
          <Kpi icon={Gauge} label="Avg confidence" value={pct(stats.avg)} />
        </section>
        {active === 'Dashboard' && <DashboardHome alerts={alerts} metrics={metrics} pieData={pieData} models={models} health={health} />}
        {active === 'Image Analyzer' && <AnalyzerSection file={file} preview={preview} inputRef={inputRef} chooseFile={chooseFile} analyze={analyze} loading={loading} result={result} modelKey={modelKey} setModelKey={setModelKey} models={models} batchRef={batchRef} chooseBatch={chooseBatch} batchFiles={batchFiles} analyzeBatch={analyzeBatch} batchLoading={batchLoading} exportReport={exportReport} setSelectedReport={setSelectedReport} />}
        {active === 'Model Lab' && <ModelLab models={models} metrics={metrics} health={health} />}
        {active === 'Reports' && <Reports history={filteredHistory} query={query} setQuery={setQuery} riskFilter={riskFilter} setRiskFilter={setRiskFilter} setSelectedReport={setSelectedReport} exportReport={exportReport} />}
        {active === 'Audit Logs' && <AuditLogs audit={audit} />}
        {active === 'Settings' && <SettingsPanel />}
      </main>
      <AnimatePresence>{selectedReport && <ReportDrawer item={selectedReport} onClose={() => setSelectedReport(null)} exportReport={() => exportReport(selectedReport)} reviewComment={reviewComment} setReviewComment={setReviewComment} saveReview={saveReview} />}</AnimatePresence>
    </div>
  );
}

function DashboardHome({ alerts, metrics, pieData, models, health }: any) {
  return <>
    <section className="content-grid lower">
      <div className="panel chart-panel"><div className="panel-head"><div><p className="eyebrow">Detection Trend</p><h2>Weekly AI review volume</h2></div><BarChart3 /></div><ResponsiveContainer width="100%" height={250}><AreaChart data={trend}><CartesianGrid strokeDasharray="3 3" stroke="#1f2a44" /><XAxis dataKey="day" stroke="#8ea4c8" /><YAxis stroke="#8ea4c8" /><Tooltip contentStyle={{ background: '#071225', border: '1px solid #1f2a44', color: '#fff' }} /><Area type="monotone" dataKey="real" stackId="1" stroke="#22c55e" fill="#22c55e55" /><Area type="monotone" dataKey="fake" stackId="1" stroke="#ef4444" fill="#ef444455" /></AreaChart></ResponsiveContainer></div>
      <div className="panel chart-panel"><div className="panel-head"><div><p className="eyebrow">Case Split</p><h2>Real vs suspicious</h2></div><Gauge /></div><ResponsiveContainer width="100%" height={250}><PieChart><Pie data={pieData} dataKey="value" innerRadius={62} outerRadius={92}>{pieData.map((entry: any) => <Cell key={entry.name} fill={entry.color} />)}</Pie><Tooltip contentStyle={{ background: '#071225', border: '1px solid #1f2a44', color: '#fff' }} /></PieChart></ResponsiveContainer></div>
    </section>
    <section className="cards-row">{(models || []).slice(0, 4).map((card: ModelOption) => <ModelCard key={card.key} name={card.name} status={card.status} value={card.family} icon={Brain} />)}</section>
    <section className="content-grid lower">
      <div className="panel"><div className="panel-head"><div><p className="eyebrow">Realtime Alerts</p><h2>AI system events</h2></div><AlertTriangle /></div>{alerts.map((a: string, i: number) => <div className="alert-line" key={`${a}-${i}`}><Zap size={15} /> {a}</div>)}<div className="notice"><Info size={16} /> Real-world forensic use needs careful validation. Use results as decision support, not final evidence.</div></div>
      <div className="panel"><div className="panel-head"><div><p className="eyebrow">Deployment Status</p><h2>Service health</h2></div><Activity /></div><div className="health-grid"><div><strong>API</strong><span>{health?.api || 'checking'}</span></div><div><strong>AI Service</strong><span>{health?.aiService || 'checking'}</span></div><div><strong>Model</strong><span>{health?.ai?.model || 'lazy-loaded'}</span></div><div><strong>Device</strong><span>{health?.ai?.device || 'cpu'}</span></div></div></div>
    </section>
    {metrics && <section className="content-grid lower"><MetricChart metrics={metrics} /><RocChart metrics={metrics} /></section>}
  </>;
}

function AnalyzerSection(props: any) {
  const { file, preview, inputRef, chooseFile, analyze, loading, result, modelKey, setModelKey, models, batchRef, chooseBatch, batchFiles, analyzeBatch, batchLoading, exportReport, setSelectedReport } = props;
  return <section className="content-grid analyzer-layout">
    <motion.div className="panel analyzer" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
      <div className="panel-head"><div><p className="eyebrow">Image Analyzer</p><h2>Upload and run real model inference</h2></div><ImageUp /></div>
      <label className="small-label">Model route</label><select className="select" value={modelKey} onChange={(e) => setModelKey(e.target.value)}>{models.map((m: ModelOption) => <option value={m.key} key={m.key}>{m.name} — {m.status}</option>)}</select>
      <div className="dropzone" onClick={() => inputRef.current?.click()} onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); chooseFile(e.dataTransfer.files[0]); }}>
        <input ref={inputRef} type="file" accept="image/*" onChange={(e) => chooseFile(e.target.files?.[0])} hidden />
        {preview ? <img src={preview} alt="preview" /> : <><UploadCloud /><strong>Drop image or click to upload</strong><span>JPG, PNG, WEBP, BMP supported</span></>}
        {loading && <div className="scan-overlay" />}
      </div>
      <button className="primary-btn wide" onClick={analyze} disabled={!file || loading}>{loading ? 'Running model inference...' : 'Analyze Image with Real AI'}</button>
      <div className="batch-box"><input ref={batchRef} type="file" accept="image/*" multiple onChange={(e) => chooseBatch(e.target.files)} hidden /><button className="secondary-btn" onClick={() => batchRef.current?.click()}><Layers size={16} /> Select batch images</button><button className="secondary-btn" onClick={analyzeBatch} disabled={!batchFiles.length || batchLoading}>{batchLoading ? 'Batch running...' : `Analyze Batch ${batchFiles.length ? `(${batchFiles.length})` : ''}`}</button></div>
    </motion.div>
    <div className="panel result-panel"><div className="panel-head"><div><p className="eyebrow">Prediction Result</p><h2>Model output</h2></div><Sparkles /></div><ResultView result={result} preview={preview} exportReport={exportReport} setSelectedReport={setSelectedReport} /></div>
  </section>;
}

function ResultView({ result, preview, exportReport, setSelectedReport }: { result: Prediction | null; preview: string; exportReport: () => void; setSelectedReport: (p: Prediction) => void }) {
  if (!result) return <motion.div className="empty-state" initial={{ opacity: 0 }} animate={{ opacity: 1 }}><Brain size={52} /><h3>No analysis yet</h3><p>Upload an image and run the model to see the real prediction result.</p></motion.div>;
  return <motion.div key={result.id} initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }}>
    <div className={riskClass(result.riskLevel)}>{result.riskLevel} Risk</div><h3 className="prediction">{result.normalizedPrediction}</h3>
    <div className="confidence-wrap"><span style={{ width: `${Math.round(result.confidence * 100)}%` }} /></div><p className="confidence-text">Confidence: {pct(result.confidence)} · Calibrated: {pct(result.calibratedConfidence || result.confidence)}</p>
    <div className="result-meta"><span><Cpu size={14} /> {result.model}</span><span><Clock size={14} /> {result.inferenceMs} ms</span><span><Database size={14} /> {result.usedFallback ? 'Fallback used' : 'Real HF model'}</span></div>
    <div className="explain-preview"><div className="explain-image">{preview && <img src={preview} alt="explain" />}{result.explanationMap?.map((p, i) => <span key={i} className="hotspot" style={{ left: `${p.x}%`, top: `${p.y}%`, opacity: Math.max(0.35, p.intensity) }} title={p.reason} />)}</div><div className="artifact-list"><strong>Artifact indicators</strong>{Object.entries(result.artifactAnalysis || {}).slice(0, 7).map(([k, v]) => <p key={k}><span>{k}</span>{Array.isArray(v) ? v.join(', ') : String(v)}</p>)}</div></div>
    <div className="score-list">{result.topScores.map((s) => <div key={s.label}><span>{s.label}</span><strong>{pct(s.score)}</strong></div>)}</div>
    <div className="report-actions"><button className="secondary-btn" onClick={() => setSelectedReport(result)}><Eye size={16} /> Open full report</button><button className="secondary-btn" onClick={exportReport}><Download size={16} /> Download report</button></div>
    <ul className="notes">{result.notes.map((n) => <li key={n}>{n}</li>)}</ul>
  </motion.div>;
}

function ModelLab({ models, metrics, health }: { models: ModelOption[]; metrics: Metrics | null; health: any }) {
  return <><section className="cards-row model-grid-big">{models.map((m) => <motion.div className="model-card large" key={m.key} whileHover={{ y: -5 }}><Brain /><div><strong>{m.name}</strong><span>{m.description}</span><small>{m.backend}</small></div><em>{m.status}</em></motion.div>)}</section><section className="content-grid lower"><div className="panel"><div className="panel-head"><div><p className="eyebrow">Model Health</p><h2>Monitoring</h2></div><Activity /></div><div className="health-grid"><div><strong>AI URL</strong><span>{health?.aiServiceUrl}</span></div><div><strong>Model</strong><span>{health?.ai?.model}</span></div><div><strong>Device</strong><span>{health?.ai?.device}</span></div><div><strong>Mode</strong><span>Lazy loading</span></div></div></div>{metrics && <MetricChart metrics={metrics} />}</section></>;
}
function Reports({ history, query, setQuery, riskFilter, setRiskFilter, setSelectedReport, exportReport }: any) {
  return <section className="panel history-panel full"><div className="panel-head"><div><p className="eyebrow">Detection Reports</p><h2>Case history and reviewer workflow</h2></div><History /></div><div className="filters"><label><Search size={15} /><input placeholder="Search filename, model, risk..." value={query} onChange={(e) => setQuery(e.target.value)} /></label><select className="select" value={riskFilter} onChange={(e) => setRiskFilter(e.target.value)}>{['All', 'Low', 'Medium', 'High', 'Critical', 'REAL', 'FAKE', 'SUSPICIOUS'].map((x) => <option key={x}>{x}</option>)}</select></div>{history.length === 0 ? <p className="muted">No matching detections.</p> : history.map((h: Prediction) => <div className="history-item rich" key={h.id}><div><strong>{h.filename}</strong><span>{new Date(h.processedAt).toLocaleString()} · {h.model}</span></div><span className={riskClass(h.riskLevel)}>{h.normalizedPrediction} · {pct(h.confidence)}</span><button onClick={() => setSelectedReport(h)}><ChevronRight /></button><button onClick={() => exportReport(h)}><Download /></button></div>)}</section>;
}
function AuditLogs({ audit }: { audit: any[] }) { return <section className="panel full"><div className="panel-head"><div><p className="eyebrow">Audit Trail</p><h2>Recent security and model actions</h2></div><Fingerprint /></div>{audit.length === 0 ? <p className="muted">No audit actions yet.</p> : audit.map((a) => <div className="alert-line" key={a.id}><Fingerprint size={15} /><strong>{a.action}</strong> {a.detail} <span>{new Date(a.createdAt).toLocaleString()}</span></div>)}</section>; }
function SettingsPanel() { return <section className="content-grid lower"><div className="panel"><div className="panel-head"><div><p className="eyebrow">Production Checklist</p><h2>Backend and data improvements</h2></div><Database /></div><ul className="notes"><li>MongoDB/PostgreSQL adapter points are documented in the backend history/audit layer.</li><li>Upload rate limiting, file validation, audit logs, model registry, and Swagger JSON are included.</li><li>For production, replace demo login with hashed passwords and refresh-token authentication.</li></ul></div><div className="panel"><div className="panel-head"><div><p className="eyebrow">Custom Models</p><h2>Checkpoint upload plan</h2></div><UploadCloud /></div><p className="muted">The API supports checkpoint upload storage at <code>/api/models/custom</code>. Add PyTorch/ONNX loader code before using uploaded checkpoints for real inference.</p><div className="notice"><Info size={16} /> Keep large model files out of GitHub. Use Git LFS or external model storage.</div></div></section>; }
function ReportDrawer({ item, onClose, exportReport, reviewComment, setReviewComment, saveReview }: any) { return <motion.aside className="report-drawer" initial={{ x: 480 }} animate={{ x: 0 }} exit={{ x: 520 }}><button className="close-btn" onClick={onClose}>×</button><p className="eyebrow">Full Detection Report</p><h2>{item.filename}</h2><div className={riskClass(item.riskLevel)}>{item.riskLevel} Risk</div><h3 className="prediction small">{item.normalizedPrediction}</h3><p className="confidence-text">Confidence {pct(item.confidence)} · Calibrated {pct(item.calibratedConfidence || item.confidence)}</p><div className="score-list">{item.topScores.map((s: any) => <div key={s.label}><span>{s.label}</span><strong>{pct(s.score)}</strong></div>)}</div><h4>Artifact Analysis</h4><div className="artifact-list wide">{Object.entries(item.artifactAnalysis || {}).map(([k, v]) => <p key={k}><span>{k}</span>{Array.isArray(v) ? v.join(', ') : String(v)}</p>)}</div><h4>Reviewer workflow</h4><textarea value={reviewComment} onChange={(e) => setReviewComment(e.target.value)} placeholder="Add reviewer comment..." /><div className="report-actions"><button className="secondary-btn" onClick={() => saveReview('Under Review')}>Under review</button><button className="secondary-btn" onClick={() => saveReview('Verified')}>Verify</button><button className="secondary-btn" onClick={() => saveReview('Escalated')}>Escalate</button></div><button className="primary-btn wide" onClick={exportReport}><Download size={16} /> Download Report</button><ul className="notes">{item.notes.map((n: string) => <li key={n}>{n}</li>)}</ul></motion.aside>; }
function MetricChart({ metrics }: { metrics: Metrics }) { return <div className="panel chart-panel"><div className="panel-head"><div><p className="eyebrow">Evaluation Dashboard</p><h2>Precision, Recall, F1 and AUC</h2></div><BarChart3 /></div><ResponsiveContainer width="100%" height={250}><BarChart data={metrics.scores}><CartesianGrid strokeDasharray="3 3" stroke="#1f2a44" /><XAxis dataKey="metric" stroke="#8ea4c8" /><YAxis stroke="#8ea4c8" domain={[0, 1]} /><Tooltip contentStyle={{ background: '#071225', border: '1px solid #1f2a44', color: '#fff' }} /><Bar dataKey="value" fill="#2dbbff" radius={[12, 12, 0, 0]} /></BarChart></ResponsiveContainer></div>; }
function RocChart({ metrics }: { metrics: Metrics }) { return <div className="panel chart-panel"><div className="panel-head"><div><p className="eyebrow">ROC Curve</p><h2>Model discrimination view</h2></div><Radar /></div><ResponsiveContainer width="100%" height={250}><LineChart data={metrics.roc}><CartesianGrid strokeDasharray="3 3" stroke="#1f2a44" /><XAxis dataKey="fpr" stroke="#8ea4c8" /><YAxis dataKey="tpr" stroke="#8ea4c8" /><Tooltip contentStyle={{ background: '#071225', border: '1px solid #1f2a44', color: '#fff' }} /><Line type="monotone" dataKey="tpr" stroke="#22c55e" strokeWidth={3} dot /></LineChart></ResponsiveContainer></div>; }
function Kpi({ icon: Icon, label, value, danger = false }: { icon: any; label: string; value: string; danger?: boolean }) { return <motion.div className="kpi" whileHover={{ y: -4 }}><div className={danger ? 'kpi-icon danger' : 'kpi-icon'}><Icon /></div><span>{label}</span><strong>{value}</strong></motion.div>; }
function ModelCard({ name, status, value, icon: Icon }: { name: string; status: string; value: string; icon: any }) { return <motion.div className="model-card" whileHover={{ y: -5 }}><Icon /><div><strong>{name}</strong><span>{value}</span></div><em>{status}</em></motion.div>; }
function App() { const [user, setUser] = useState<User | null>(() => { const saved = localStorage.getItem('dfs-real-user'); return saved ? JSON.parse(saved) : null; }); function handleLogin(u: User) { localStorage.setItem('dfs-real-user', JSON.stringify(u)); setUser(u); } function logout() { localStorage.removeItem('dfs-real-user'); setUser(null); } return user ? <Dashboard user={user} onLogout={logout} /> : <Login onLogin={handleLogin} />; }
createRoot(document.getElementById('root')!).render(<App />);
