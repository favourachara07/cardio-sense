import os
import tempfile
import numpy as np
import librosa
import tensorflow as tf
from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.middleware.cors import CORSMiddleware

# Initialize FastAPI App
app = FastAPI(title="EchoTriage API", version="1.0")

# Enable CORS so your Next.js frontend can communicate with this API
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], # In production, replace with your Vercel URL
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# --- 1. CONFIGURATION & MODEL LOADING ---
MODEL_PATH = "echotriage_model.h5"
SAMPLE_RATE = 16000
DURATION = 5
SAMPLES_PER_TRACK = SAMPLE_RATE * DURATION

print("Loading AI Model... This may take a moment.")
model = tf.keras.models.load_model(MODEL_PATH)
print("Model loaded successfully!")

# --- 2. AUDIO PROCESSING FUNCTION ---
def preprocess_audio(file_path):
    try:
        # Load audio (librosa automatically handles webm/wav conversion if ffmpeg is present)
        y, sr = librosa.load(file_path, sr=SAMPLE_RATE)

        # Pad or Truncate to exactly 5 seconds
        if len(y) > SAMPLES_PER_TRACK:
            y = y[:SAMPLES_PER_TRACK]
        else:
            padding = SAMPLES_PER_TRACK - len(y)
            y = np.pad(y, (0, padding), mode='constant')

        # Generate Mel-Spectrogram
        mel_spectrogram = librosa.feature.melspectrogram(y=y, sr=sr, n_mels=128)
        mel_spectrogram_db = librosa.power_to_db(mel_spectrogram, ref=np.max)

        # Normalize
        img = (mel_spectrogram_db - mel_spectrogram_db.min()) / (mel_spectrogram_db.max() - mel_spectrogram_db.min())
        
        # Add channel and batch dimensions: (1, 128, 157, 1)
        img = img[np.newaxis, ..., np.newaxis] 
        return img
    except Exception as e:
        print(f"Error processing audio: {e}")
        return None

# --- 3. API ENDPOINT ---
@app.post("/predict")
async def predict_heartbeat(audio_file: UploadFile = File(...)):
    # Create a temporary file to save the uploaded audio
    with tempfile.NamedTemporaryFile(delete=False, suffix=".webm") as temp_audio:
        content = await audio_file.read()
        temp_audio.write(content)
        temp_path = temp_audio.name

    try:
        # Preprocess the audio into a spectrogram
        spectrogram = preprocess_audio(temp_path)
        
        if spectrogram is None:
            raise HTTPException(status_code=400, detail="Could not process audio file.")

        # Run the AI Prediction
        prediction_prob = model.predict(spectrogram, verbose=0)[0][0]
        
        # Calculate Confidence and Diagnosis
        # Recall: 0 = Normal, 1 = Abnormal
        if prediction_prob > 0.5:
            diagnosis = "Abnormal"
            confidence = round(float(prediction_prob) * 100, 1)
            message = "Potential murmur or anomaly detected. Please schedule an EKG for formal evaluation."
        else:
            diagnosis = "Normal"
            confidence = round(float(1 - prediction_prob) * 100, 1)
            message = "No critical acoustic anomalies detected in this recording."

        return {
            "diagnosis": diagnosis,
            "confidence": confidence,
            "message": message
        }

    finally:
        # Clean up the temporary file so the server doesn't run out of storage
        if os.path.exists(temp_path):
            os.remove(temp_path)

# Run instructions for local testing
if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)