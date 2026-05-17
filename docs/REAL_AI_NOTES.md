# Real AI Integration Notes

This project uses a Python FastAPI microservice to load a Hugging Face image-classification model.

Default model: `dima806/deepfake_vs_real_image_detection`

You can change the model by setting:

```bash
HF_MODEL_ID=another/model-id
```

The model is downloaded by Transformers on first inference and cached locally.
