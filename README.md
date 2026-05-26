# DeepFakeShield — Real AI Edition 2.0

DeepFakeShield is a full-stack real-AI fake image detection and image-forensics dashboard. It connects a React analyst console, a Node.js/Express API gateway, and a Python FastAPI AI microservice that runs a public Hugging Face image-classification model for real/fake image prediction.

The project is designed as a practical AI integration prototype: it supports single-image analysis, batch image analysis, model selection, detection history, artifact indicators, attention-style explanation overlays, audit logs, model-health monitoring, report export, and future custom model integration.

---

## Current Status

This version includes **real model inference** through the AI microservice.

```txt
React Frontend
↓
Node.js / Express API Gateway
↓
Python FastAPI AI Microservice
↓
Hugging Face Transformers Model
↓
Real/Fake image prediction result
```

Default public model route:

```txt
dima806/deepfake_vs_real_image_detection
```

Important: results are decision-support outputs, not final forensic proof.

---

## Features Implemented

### Real AI and Model Improvements

- Real Hugging Face model inference through FastAPI
- Multiple model route options in the frontend:
  - HF ViT Deepfake Detector
  - EfficientNet Template
  - XceptionNet Template
  - ConvNeXt Template
  - Ensemble Demo Mode
- Model selection before prediction
- Attention-style explanation overlay on the uploaded image
- Lightweight artifact analysis:
  - Image resolution
  - Aspect ratio
  - Entropy
  - Edge density
  - Brightness
  - Contrast
  - Artifact flags
- Ensemble demo route combining model score and artifact indicators
- Batch image analysis API and UI
- Confidence calibration display
- Model metrics dashboard:
  - Accuracy
  - Precision
  - Recall
  - F1-score
  - AUC
  - ROC-style curve
- Custom checkpoint upload endpoint for `.pth`, `.pt`, `.onnx`, and `.safetensors` files
- ONNX/PyTorch checkpoint integration slot for future deployment

### Backend and Data

- Node.js/Express API gateway
- FastAPI AI inference microservice
- Persistent local JSON history storage for detection history
- Persistent local JSON audit logs
- Demo role-based login users
- JWT-style authentication token generation
- Upload endpoint rate limiting
- Stricter image validation by MIME type and extension
- Model registry API
- Custom model upload storage endpoint
- Swagger-style API JSON at `/api/swagger.json`
- Realtime events using Socket.IO

### Frontend and User Experience

- Professional cyber-AI dashboard theme
- Light/dark theme toggle
- Single-image analyzer
- Batch image analyzer
- Model route selector
- Side-by-side preview and AI explanation panel
- Attention/heatmap-style overlay
- Artifact analysis panel
- Full detection report drawer
- Downloadable text detection report
- Detection history page
- Advanced search and risk filters for history
- Reviewer comments and case status workflow
- Model health monitoring page
- Deployment status widget
- Audit log interface
- Responsive analyst view

---

## Tech Stack

### Frontend

- React
- Vite
- TypeScript
- Framer Motion
- Recharts
- Lucide React
- Axios
- Socket.IO Client

### Backend

- Node.js
- Express
- TypeScript
- Multer
- Socket.IO
- JWT
- Local JSON persistence

### AI Service

- Python
- FastAPI
- Hugging Face Transformers
- PyTorch
- Pillow

---

## Demo Login

Admin:

```txt
Email: admin@deepfakeshield.ai
Password: password123
```

AI Analyst:

```txt
Email: analyst@deepfakeshield.ai
Password: password123
```

Reviewer:

```txt
Email: reviewer@deepfakeshield.ai
Password: password123
```

---

## Run Locally

### 1. Install Node dependencies

```bash
npm install
npm run install:all
```

### 2. Install Python AI service dependencies

```bash
cd ai-service
python -m venv .venv
.\.venv\Scripts\activate
pip install -r requirements.txt
cd ..
```

If virtual environment creation gives problems on Windows, install directly:

```bash
cd ai-service
python -m pip install --upgrade pip
python -m pip install -r requirements.txt
cd ..
```

### 3. Start all services

```bash
npm run dev
```

Frontend:

```txt
http://localhost:5173
```

Backend API:

```txt
http://localhost:5000
```

AI Service:

```txt
http://localhost:8000
```

Health checks:

```txt
http://localhost:5000/api/health
http://localhost:8000/health
```

The first prediction can take longer because the Hugging Face model may download and load for the first time.

---

## Project Structure

```txt
deepfakeshield-real-ai-edition/
├── client/
│   ├── src/
│   │   ├── main.tsx
│   │   └── styles.css
│   ├── package.json
│   └── vite.config.ts
├── server/
│   ├── src/
│   │   └── index.ts
│   ├── uploads/
│   ├── models/
│   ├── data/
│   └── package.json
├── ai-service/
│   ├── main.py
│   ├── requirements.txt
│   └── .env.example
├── docs/
├── package.json
├── README.md
└── .gitignore
```

---

## Main API Routes

```txt
GET    /api/health
POST   /api/auth/login
GET    /api/models
GET    /api/metrics
GET    /api/history
GET    /api/history/:id
PATCH  /api/history/:id/review
POST   /api/analyze
POST   /api/analyze-batch
POST   /api/models/custom
GET    /api/audit
GET    /api/swagger.json
```

AI service:

```txt
GET    /health
GET    /models
POST   /predict
```

---

## Notes About Model Routes

Only the default Hugging Face route is a direct public model integration in this version. EfficientNet, XceptionNet, ConvNeXt, and custom checkpoint options are prepared as integration slots. They currently route through the default AI service logic unless you add local checkpoint loading code.

For production-grade multiple-model inference, add loaders for each model type in `ai-service/main.py` and map them to their model keys.

---

## Future Improvements

Although many planned improvements are now included as working prototype features, future versions can still add:

- Real Grad-CAM using model gradients instead of attention-style UI overlays
- True multi-model inference with separate ViT, EfficientNet, XceptionNet, and ConvNeXt checkpoints
- Production ONNX Runtime inference service
- MongoDB or PostgreSQL instead of local JSON persistence
- Secure password hashing and refresh-token authentication
- Full user-management dashboard
- Cloud image storage using AWS S3, Cloudinary, or Azure Blob Storage
- Background queue for heavy batch inference jobs
- PDF report generation instead of text report export
- Real confusion matrix based on labeled validation data
- CI/CD with GitHub Actions
- Docker Compose deployment for frontend, backend, and AI service
- Unit tests and API tests

---

## Security and Ethical Notice

This project is for educational, portfolio, and research-prototype purposes. Deepfake image detectors can fail on compressed, edited, low-quality, or out-of-distribution images. Do not use this project as a final forensic authority without proper validation, human review, secure deployment, logging, and model evaluation.


## Author

**Nasir Uddin Khan**  
Frontend Developer | React, TypeScript & Full-Stack Web Application Enthusiast

Designed and developed as a professional frontend portfolio project to demonstrate motion architecture, animation performance, smooth UI interaction, reusable motion components, and accessibility-aware frontend patterns.

- GitHub: [nasir050298](https://github.com/nasir050298)
- Email: nasiruddin.yzu2018@gmail.com
