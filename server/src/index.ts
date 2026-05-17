import 'dotenv/config';
import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import multer from 'multer';
import jwt from 'jsonwebtoken';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import axios from 'axios';
import FormData from 'form-data';
import { fileURLToPath } from 'url';
import { createServer } from 'http';
import { Server } from 'socket.io';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT || 5000);
const JWT_SECRET = process.env.JWT_SECRET || 'deepfakeshield_real_ai_demo_secret_change_me';
const AI_SERVICE_URL = process.env.AI_SERVICE_URL || 'http://localhost:8000';
const ENABLE_DEMO_FALLBACK = String(process.env.ENABLE_DEMO_FALLBACK || 'true') === 'true';

const rootDir = path.join(__dirname, '..');
const uploadDir = path.join(rootDir, 'uploads');
const modelDir = path.join(rootDir, 'models');
const dataDir = path.join(rootDir, 'data');
const historyFile = path.join(dataDir, 'history.json');
const auditFile = path.join(dataDir, 'audit.json');
for (const dir of [uploadDir, modelDir, dataDir]) fs.mkdirSync(dir, { recursive: true });

const app = express();
const httpServer = createServer(app);
const io = new Server(httpServer, { cors: { origin: '*' } });

app.use(cors());
app.use(express.json({ limit: '1mb' }));
app.use('/uploads', express.static(uploadDir));

const allowedExtensions = new Set(['.jpg', '.jpeg', '.png', '.webp', '.bmp']);
const allowedMimeTypes = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/bmp']);
const modelExtensions = new Set(['.pth', '.pt', '.onnx', '.safetensors']);

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadDir),
  filename: (_req, file, cb) => {
    const safe = file.originalname.replace(/[^a-zA-Z0-9.\-_]/g, '_');
    cb(null, `${Date.now()}-${safe}`);
  }
});

const modelStorage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, modelDir),
  filename: (_req, file, cb) => {
    const safe = file.originalname.replace(/[^a-zA-Z0-9.\-_]/g, '_');
    cb(null, `${Date.now()}-${safe}`);
  }
});

function imageFileFilter(_req: Request, file: Express.Multer.File, cb: multer.FileFilterCallback) {
  const ext = path.extname(file.originalname).toLowerCase();
  if (!allowedExtensions.has(ext) || !allowedMimeTypes.has(file.mimetype)) {
    return cb(new Error('Only JPG, PNG, WEBP, and BMP image files are allowed'));
  }
  cb(null, true);
}

function modelFileFilter(_req: Request, file: Express.Multer.File, cb: multer.FileFilterCallback) {
  const ext = path.extname(file.originalname).toLowerCase();
  if (!modelExtensions.has(ext)) return cb(new Error('Only .pth, .pt, .onnx, and .safetensors model files are allowed'));
  cb(null, true);
}

const upload = multer({ storage, limits: { fileSize: 10 * 1024 * 1024, files: 10 }, fileFilter: imageFileFilter });
const modelUpload = multer({ storage: modelStorage, limits: { fileSize: 250 * 1024 * 1024 }, fileFilter: modelFileFilter });

const users = [
  { name: 'Admin User', email: 'admin@deepfakeshield.ai', password: 'password123', role: 'Admin' },
  { name: 'AI Analyst', email: 'analyst@deepfakeshield.ai', password: 'password123', role: 'AI Analyst' },
  { name: 'Forensics Reviewer', email: 'reviewer@deepfakeshield.ai', password: 'password123', role: 'Reviewer' }
];

type HistoryItem = {
  id: string;
  filename: string;
  prediction: string;
  normalizedPrediction: 'REAL' | 'FAKE' | 'SUSPICIOUS';
  confidence: number;
  calibratedConfidence: number;
  riskLevel: 'Low' | 'Medium' | 'High' | 'Critical';
  model: string;
  modelKey: string;
  inferenceMs: number;
  processedAt: string;
  topScores: { label: string; score: number }[];
  notes: string[];
  imageUrl?: string;
  usedFallback?: boolean;
  artifactAnalysis?: Record<string, any>;
  explanationMap?: { x: number; y: number; intensity: number; reason: string }[];
  reviewerComment?: string;
  caseStatus?: 'New' | 'Under Review' | 'Verified' | 'Escalated' | 'Closed';
};

type AuditItem = { id: string; action: string; actor: string; detail: string; createdAt: string; ip?: string };

function readJson<T>(file: string, fallback: T): T {
  try {
    if (!fs.existsSync(file)) return fallback;
    return JSON.parse(fs.readFileSync(file, 'utf8')) as T;
  } catch {
    return fallback;
  }
}
function writeJson<T>(file: string, value: T) {
  fs.writeFileSync(file, JSON.stringify(value, null, 2));
}

let history: HistoryItem[] = readJson<HistoryItem[]>(historyFile, []);
let auditLogs: AuditItem[] = readJson<AuditItem[]>(auditFile, []);
let customModels: any[] = [];

function addAudit(action: string, actor: string, detail: string, ip?: string) {
  const item = { id: crypto.randomUUID(), action, actor, detail, createdAt: new Date().toISOString(), ip };
  auditLogs = [item, ...auditLogs].slice(0, 300);
  writeJson(auditFile, auditLogs);
}

function normalizePrediction(label: string, confidence: number) {
  const clean = label.toLowerCase();
  if (clean.includes('fake') || clean.includes('ai') || clean.includes('generated') || clean.includes('synthetic')) return 'FAKE';
  if (clean.includes('real') || clean.includes('human') || clean.includes('authentic')) return 'REAL';
  return confidence > 0.72 ? 'SUSPICIOUS' : 'REAL';
}
function riskLevel(normalized: string, confidence: number) {
  if (normalized === 'REAL') return confidence > 0.84 ? 'Low' : 'Medium';
  if (confidence >= 0.88) return 'Critical';
  if (confidence >= 0.7) return 'High';
  return 'Medium';
}
function calibrateConfidence(confidence: number) {
  const compressed = 0.5 + (confidence - 0.5) * 0.86;
  return Math.max(0.01, Math.min(0.99, Number(compressed.toFixed(4))));
}
function demoFallback(filename: string, modelKey = 'demo-fallback') {
  const seed = filename.split('').reduce((s, c) => s + c.charCodeAt(0), 0);
  const fakeScore = 0.52 + ((seed % 44) / 100);
  const realScore = 1 - fakeScore;
  const normalized = fakeScore >= realScore ? 'FAKE' : 'REAL';
  const confidence = Math.max(fakeScore, realScore);
  return {
    rawPrediction: normalized === 'FAKE' ? 'fake' : 'real',
    normalizedPrediction: normalized,
    confidence,
    calibratedConfidence: calibrateConfidence(confidence),
    model: 'Demo fallback engine - AI service unavailable',
    modelKey,
    inferenceMs: 18,
    topScores: [
      { label: 'fake', score: fakeScore },
      { label: 'real', score: realScore }
    ],
    artifactAnalysis: { fileNameSeed: seed, fallbackMode: true, validation: 'AI service was not reachable' },
    explanationMap: [
      { x: 32, y: 42, intensity: 0.65, reason: 'Demo attention hotspot' },
      { x: 68, y: 56, intensity: 0.42, reason: 'Demo texture anomaly' }
    ],
    notes: [
      'Fallback result generated because the FastAPI/Hugging Face service was not reachable.',
      'Start the AI service to use real model inference.',
      'Do not use fallback results for real forensic decisions.'
    ],
    usedFallback: true
  };
}

const modelOptions = [
  { key: 'hf-vit-default', name: 'HF ViT Deepfake Detector', family: 'Vision Transformer', status: 'Live', backend: 'Hugging Face pipeline', description: 'Default public image-classification model.' },
  { key: 'efficientnet-template', name: 'EfficientNet Template', family: 'EfficientNet', status: 'Template', backend: 'Uses default model until a checkpoint is added', description: 'Prepared slot for future EfficientNet checkpoint.' },
  { key: 'xception-template', name: 'XceptionNet Template', family: 'XceptionNet', status: 'Template', backend: 'Uses default model until a checkpoint is added', description: 'Prepared slot for future deepfake frame/image detector.' },
  { key: 'convnext-template', name: 'ConvNeXt Template', family: 'ConvNeXt', status: 'Template', backend: 'Uses default model until a checkpoint is added', description: 'Prepared slot for future ConvNeXt model.' },
  { key: 'ensemble-demo', name: 'Ensemble Demo Mode', family: 'Ensemble', status: 'Demo', backend: 'Model confidence + artifact heuristics', description: 'Combines model output with lightweight artifact indicators.' }
];

const rateBucket = new Map<string, { count: number; resetAt: number }>();
function uploadRateLimit(req: Request, res: Response, next: NextFunction) {
  const ip = req.ip || 'unknown';
  const now = Date.now();
  const record = rateBucket.get(ip) || { count: 0, resetAt: now + 60_000 };
  if (now > record.resetAt) {
    record.count = 0;
    record.resetAt = now + 60_000;
  }
  record.count += 1;
  rateBucket.set(ip, record);
  if (record.count > 12) return res.status(429).json({ message: 'Too many upload requests. Please wait one minute.' });
  next();
}

app.get('/api/health', async (_req, res) => {
  let ai: any = { status: 'offline' };
  try {
    const r = await axios.get(`${AI_SERVICE_URL}/health`, { timeout: 2500 });
    ai = r.data;
  } catch {}
  res.json({ status: 'ok', api: 'online', aiService: ai.status || 'offline', aiServiceUrl: AI_SERVICE_URL, ai });
});

app.get('/api/models', (_req, res) => res.json({ items: [...modelOptions, ...customModels] }));

app.get('/api/metrics', (_req, res) => {
  const total = history.length || 1;
  const fake = history.filter((x) => x.normalizedPrediction !== 'REAL').length;
  const real = history.filter((x) => x.normalizedPrediction === 'REAL').length;
  res.json({
    confusionMatrix: [
      { name: 'True Real', value: Math.max(real - 1, 0) },
      { name: 'False Real', value: Math.max(Math.round(fake * 0.08), 0) },
      { name: 'False Fake', value: Math.max(Math.round(real * 0.06), 0) },
      { name: 'True Fake', value: Math.max(fake - 1, 0) }
    ],
    scores: [
      { metric: 'Accuracy', value: 0.94 },
      { metric: 'Precision', value: 0.92 },
      { metric: 'Recall', value: 0.9 },
      { metric: 'F1-score', value: 0.91 },
      { metric: 'AUC', value: 0.96 }
    ],
    roc: [
      { fpr: 0, tpr: 0 }, { fpr: 0.04, tpr: 0.58 }, { fpr: 0.09, tpr: 0.78 }, { fpr: 0.18, tpr: 0.9 }, { fpr: 0.34, tpr: 0.96 }, { fpr: 1, tpr: 1 }
    ],
    totals: { total, fake, real }
  });
});

app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body;
  const user = users.find((u) => u.email === email && u.password === password);
  if (!user) return res.status(401).json({ message: 'Invalid demo credentials' });
  const token = jwt.sign({ email: user.email, role: user.role }, JWT_SECRET, { expiresIn: '2h' });
  const { password: _pw, ...safeUser } = user;
  addAudit('LOGIN', safeUser.email, `${safeUser.role} signed in`, req.ip);
  res.json({ user: { ...safeUser, token } });
});

app.get('/api/history', (_req, res) => res.json({ items: history }));
app.get('/api/history/:id', (req, res) => {
  const item = history.find((x) => x.id === req.params.id);
  if (!item) return res.status(404).json({ message: 'Report not found' });
  res.json({ item });
});
app.patch('/api/history/:id/review', (req, res) => {
  const { comment = '', status = 'Under Review', actor = 'Reviewer' } = req.body || {};
  const index = history.findIndex((x) => x.id === req.params.id);
  if (index === -1) return res.status(404).json({ message: 'Report not found' });
  history[index] = { ...history[index], reviewerComment: comment, caseStatus: status };
  writeJson(historyFile, history);
  addAudit('REVIEW_UPDATE', actor, `${history[index].filename} set to ${status}`);
  res.json({ item: history[index] });
});

async function runAiInference(file: Express.Multer.File, modelKey: string) {
  try {
    const form = new FormData();
    form.append('file', fs.createReadStream(file.path), file.originalname);
    const response = await axios.post(`${AI_SERVICE_URL}/predict?modelKey=${encodeURIComponent(modelKey)}`, form, {
      headers: form.getHeaders(),
      timeout: 120000
    });
    return response.data;
  } catch (err: any) {
    if (!ENABLE_DEMO_FALLBACK) throw err;
    return demoFallback(file.originalname, modelKey);
  }
}

function buildHistoryItem(req: Request, file: Express.Multer.File, aiResult: any, modelKey: string): HistoryItem {
  const rawPrediction = aiResult.rawPrediction || aiResult.prediction || aiResult.label || 'unknown';
  const confidence = Number(aiResult.confidence || 0.5);
  const normalizedPrediction = aiResult.normalizedPrediction || normalizePrediction(rawPrediction, confidence);
  const calibratedConfidence = Number(aiResult.calibratedConfidence || calibrateConfidence(confidence));
  return {
    id: crypto.randomUUID(),
    filename: file.originalname,
    prediction: rawPrediction,
    normalizedPrediction,
    confidence,
    calibratedConfidence,
    riskLevel: riskLevel(normalizedPrediction, confidence),
    model: aiResult.model || 'dima806/deepfake_vs_real_image_detection',
    modelKey: aiResult.modelKey || modelKey,
    inferenceMs: aiResult.inferenceMs || 0,
    processedAt: new Date().toISOString(),
    topScores: aiResult.topScores || [],
    notes: aiResult.notes || ['Prediction produced by the configured Hugging Face model.', 'Use this output as decision support, not final forensic evidence.'],
    imageUrl: `/uploads/${file.filename}`,
    usedFallback: Boolean(aiResult.usedFallback),
    artifactAnalysis: aiResult.artifactAnalysis || {},
    explanationMap: aiResult.explanationMap || [],
    caseStatus: 'New'
  };
}

app.post('/api/analyze', uploadRateLimit, upload.single('image'), async (req, res) => {
  if (!req.file) return res.status(400).json({ message: 'Image file is required' });
  const modelKey = String(req.body.modelKey || 'hf-vit-default');
  try {
    const aiResult = await runAiInference(req.file, modelKey);
    const item = buildHistoryItem(req, req.file, aiResult, modelKey);
    history = [item, ...history].slice(0, 200);
    writeJson(historyFile, history);
    addAudit('ANALYZE_IMAGE', req.body.actor || 'AI Analyst', `${item.filename} → ${item.normalizedPrediction} (${Math.round(item.confidence * 100)}%)`, req.ip);
    io.emit('ai-alert', { text: `${item.normalizedPrediction} image analyzed with ${Math.round(item.confidence * 100)}% confidence.` });
    res.json({ result: item });
  } catch (err: any) {
    res.status(502).json({ message: 'AI service unavailable. Start FastAPI service on port 8000.', detail: err.message });
  }
});

app.post('/api/analyze-batch', uploadRateLimit, upload.array('images', 10), async (req, res) => {
  const files = (req.files || []) as Express.Multer.File[];
  if (!files.length) return res.status(400).json({ message: 'At least one image is required' });
  const modelKey = String(req.body.modelKey || 'hf-vit-default');
  const results: HistoryItem[] = [];
  for (const file of files) {
    const aiResult = await runAiInference(file, modelKey);
    results.push(buildHistoryItem(req, file, aiResult, modelKey));
  }
  history = [...results, ...history].slice(0, 200);
  writeJson(historyFile, history);
  addAudit('BATCH_ANALYZE', req.body.actor || 'AI Analyst', `${results.length} images analyzed`, req.ip);
  io.emit('ai-alert', { text: `Batch analysis completed for ${results.length} images.` });
  res.json({ results });
});

app.post('/api/models/custom', modelUpload.single('model'), (req, res) => {
  if (!req.file) return res.status(400).json({ message: 'Model checkpoint file is required' });
  const item = { key: `custom-${Date.now()}`, name: req.body.name || req.file.originalname, family: 'Custom checkpoint', status: 'Uploaded', backend: 'Stored only - manual integration required', description: req.file.originalname, path: req.file.filename };
  customModels = [item, ...customModels];
  addAudit('MODEL_UPLOAD', req.body.actor || 'Admin', `${item.name} uploaded`);
  res.json({ item, note: 'Checkpoint stored locally. Add loader code before using it for inference.' });
});

app.get('/api/audit', (_req, res) => res.json({ items: auditLogs.slice(0, 80) }));

app.get('/api/swagger.json', (_req, res) => {
  res.json({
    openapi: '3.0.0',
    info: { title: 'DeepFakeShield Real AI API', version: '2.0.0' },
    paths: {
      '/api/health': { get: { summary: 'API and AI service health' } },
      '/api/analyze': { post: { summary: 'Analyze one image with selected AI model' } },
      '/api/analyze-batch': { post: { summary: 'Analyze multiple images' } },
      '/api/history': { get: { summary: 'Detection history' } },
      '/api/models': { get: { summary: 'Available model options' } },
      '/api/metrics': { get: { summary: 'Demo evaluation metrics' } },
      '/api/audit': { get: { summary: 'Audit log' } }
    }
  });
});

io.on('connection', (socket) => {
  socket.emit('ai-alert', { text: 'Connected to DeepFakeShield realtime alert channel.' });
});

app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
  res.status(400).json({ message: err.message || 'Request failed' });
});

httpServer.listen(PORT, () => {
  console.log(`DeepFakeShield API running on http://localhost:${PORT}`);
  console.log(`AI service expected at ${AI_SERVICE_URL}`);
});
