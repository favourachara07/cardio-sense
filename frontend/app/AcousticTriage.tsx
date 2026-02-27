"use client";

import React, { useState, useRef } from 'react';
import { Mic, Square, Activity, AlertCircle, CheckCircle2 } from 'lucide-react';

export default function AcousticTriage() {
  const [isRecording, setIsRecording] = useState(false);
  const [audioBlob, setAudioBlob] = useState(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [result, setResult] = useState(null);
  
  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);

  // --- RECORDING LOGIC ---
  const startRecording = async () => {
    try {
      setResult(null); // Clear previous results
// Check if we're in a browser and if getUserMedia is supported
      if (typeof window === 'undefined' || !navigator?.mediaDevices?.getUserMedia) {
        alert("Audio recording is not supported in this browser or requires HTTPS.");
        return;
      }
      
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onstop = () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        setAudioBlob(audioBlob);
        
        // Stop all microphone tracks to turn off the red recording dot on the phone
        stream.getTracks().forEach(track => track.stop());
      };

      mediaRecorder.start();
      setIsRecording(true);
      
      // Auto-stop after 5 seconds to match your AI model's training!
      setTimeout(() => {
        if (mediaRecorder.state === 'recording') {
          stopRecording();
        }
      }, 5000);

    } catch (error) {
      console.error("Error accessing microphone:", error);
      alert("Please allow microphone access to record your heart sound.");
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
    }
  };

  // --- API SUBMISSION LOGIC ---
  const analyzeAudio = async () => {
    if (!audioBlob) return;
    setIsAnalyzing(true);

    // We will build the actual Python backend next. 
    // This is how the frontend will send the audio file to it.
    const formData = new FormData();
    formData.append('audio_file', audioBlob, 'heartbeat.webm');

    try {
       // UNCOMMENT THIS WHEN BACKEND IS READY
      const response = await fetch('http://127.0.0.1:8000/predict', {
        method: 'POST',
        body: formData,
      });
      const data = await response.json();
      setResult(data);
      

      // MOCK DELAY for the Hackathon UI testing
    //   setTimeout(() => {
    //     setResult({
    //       diagnosis: "Abnormal",
    //       confidence: "94.2",
    //       message: "Potential murmur detected. Please schedule an EKG."
    //     });
    //     setIsAnalyzing(false);
    //   }, 2000);

    } catch (error) {
      console.error("Error analyzing audio:", error);
      setIsAnalyzing(false);
    }
  };

  return (
    <div className="max-w-md mx-auto p-6 bg-white rounded-2xl shadow-xl font-sans">
      <div className="text-center mb-8">
        <h2 className="text-2xl font-bold text-slate-800">Acoustic Triage</h2>
        <p className="text-slate-500 text-sm mt-2">Place your phone's microphone flat against your chest to record.</p>
      </div>

      {/* RECORDING BUTTON UI */}
      <div className="flex flex-col items-center justify-center space-y-6">
        <button
          onClick={isRecording ? stopRecording : startRecording}
          className={`relative flex items-center justify-center w-32 h-32 rounded-full transition-all duration-300 ${
            isRecording 
              ? 'bg-red-100 text-red-600 animate-pulse' 
              : 'bg-blue-600 text-white hover:bg-blue-700 shadow-lg hover:shadow-blue-500/50'
          }`}
        >
          {isRecording ? <Square size={40} className="fill-current" /> : <Mic size={48} />}
          
          {/* Trust UI: Pulsing ring while recording */}
          {isRecording && (
            <div className="absolute inset-0 rounded-full border-4 border-red-500 animate-ping opacity-20"></div>
          )}
        </button>
        
        <p className="text-sm font-medium text-slate-600">
          {isRecording ? "Recording... Hold still (5s)" : "Tap to start 5-second scan"}
        </p>
      </div>

      {/* ANALYSIS UI */}
      {audioBlob && !isRecording && !result && (
        <div className="mt-8 text-center animate-fade-in">
          <button 
            onClick={analyzeAudio}
            disabled={isAnalyzing}
            className="w-full py-3 px-4 bg-slate-800 text-white rounded-lg font-semibold hover:bg-slate-700 disabled:opacity-70 flex items-center justify-center space-x-2"
          >
            {isAnalyzing ? (
              <>
                <Activity className="animate-spin" size={20} />
                <span>Running AI Analysis...</span>
              </>
            ) : (
              <span>Analyze Recording</span>
            )}
          </button>
        </div>
      )}

      {/* RESULT UI */}
      {result && (
        <div className={`mt-8 p-5 rounded-xl border-2 transition-all ${
          result.diagnosis === 'Normal' ? 'bg-green-50 border-green-200' : 'bg-red-50 border-red-200'
        }`}>
          <div className="flex items-center space-x-3 mb-2">
            {result.diagnosis === 'Normal' 
              ? <CheckCircle2 className="text-green-600" size={24} /> 
              : <AlertCircle className="text-red-600" size={24} />
            }
            <h3 className={`text-lg font-bold ${result.diagnosis === 'Normal' ? 'text-green-800' : 'text-red-800'}`}>
              {result.diagnosis} Rhythm Detected
            </h3>
          </div>
          <p className="text-slate-700 text-sm">{result.message}</p>
          <div className="mt-3 text-xs text-slate-500 font-mono">
            AI Confidence: {result.confidence}%
          </div>
        </div>
      )}
    </div>
  );
}