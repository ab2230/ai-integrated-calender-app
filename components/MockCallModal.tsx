'use client';
import { useState, useEffect, useRef } from 'react';
import { Appointment } from '@/types/appointment';
import { supabase } from '@/lib/supabase';

interface Props {
  appointment: Appointment;
  onClose: () => void;
}

export default function MockCallModal({ appointment, onClose }: Props) {
  const [callStatus, setCallStatus] = useState<'idle' | 'connecting' | 'active' | 'ended'>('idle');
  const [transcript, setTranscript] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);  // NEW: Track synthesis
  const [useTextInput, setUseTextInput] = useState(false);
  const [error, setError] = useState('');

  const recognitionRef = useRef<any | null>(null); 
  const synthRef = useRef<SpeechSynthesis | null>(null);

  useEffect(() => {
    synthRef.current = 'speechSynthesis' in window ? window.speechSynthesis : null;
    const SpeechRecognitionClass = (window as any).webkitSpeechRecognition || (window as any).SpeechRecognition;
    if (!SpeechRecognitionClass) {
      setUseTextInput(true);
      return;
    }

    // Create shared recognition instance
    const recognition = new SpeechRecognitionClass();
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.lang = 'en-US';

    recognition.onresult = (event: any) => {
      if (isSpeaking) return;  // Ignore if AI is speaking
      const text = event.results[0][0].transcript.toLowerCase();
      setTranscript(text);
      handleAIResponse(text);
    };

    recognition.onerror = (event: any) => {
      console.error('Speech recognition error:', event.error);
      setError(`Mic error: ${event.error}. Try text input?`);
      setIsListening(false);
    };

    recognition.onend = () => {
      setIsListening(false);
    };

    recognitionRef.current = recognition;
  }, [isSpeaking]);  

  const speak = async (text: string): Promise<void> => {
    if (!synthRef.current) {
      console.warn('Speech synthesis not supported');
      return;
    }

    return new Promise((resolve) => {
      setIsSpeaking(true);
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = 0.9;

      utterance.onend = () => {
        setIsSpeaking(false);
        // NEW: Buffer time for echo to fade
        setTimeout(resolve, 500);
      };

      utterance.onerror = () => {
        setIsSpeaking(false);
        resolve();  // Resolve anyway on error
      };

      synthRef?.current?.speak(utterance);
    });
  };

  const startCall = async () => {
    setCallStatus('connecting');
    setError('');
    setTimeout(async () => {
      setCallStatus('active');
      await speak(`Hello, this is the clinic calling to confirm your appointment with ${appointment.patient_name} on ${new Date(appointment.appointment_time).toLocaleString()}. Is this correct?`);
      // NOW start listening AFTER speech ends + delay
      if (!useTextInput && !isSpeaking) {
        startListening();
      } else if (useTextInput) {
        setTranscript('');
      }
    }, 2000);
  };

  const startListening = () => {
    const recognition = recognitionRef.current;
    if (!recognition || isSpeaking) {
      if (isSpeaking) console.log('Waiting for speech to end...');
      return;
    }

    setIsListening(true);
    try {
      // Stop any prior (safety)
      recognition.stop();
      recognition.start();
    } catch (err) {
      console.error('Failed to start recognition:', err);
      setError('Failed to start mic. Use text below.');
      setUseTextInput(true);
    }
  };

  const handleTextInput = () => {
    if (transcript.trim()) {
      handleAIResponse(transcript.toLowerCase());
    }
  };

  const handleAIResponse = async (userText: string) => {
    setIsListening(false);
    recognitionRef.current?.stop();  // NEW: Stop listening immediately

    // Simple "AI" logic: Keyword matching (mock AI)
    if (userText.includes('yes') || userText.includes('confirm')) {
      await speak('Great! Your appointment is confirmed. Goodbye.');
      await updateAppointment('confirmed');
    } else if (userText.includes('no') || userText.includes('reschedule')) {
      await speak('Okay, let\'s reschedule. Your appointment is now updated. Goodbye.');
      await updateAppointment('updated');
    } else {
      await speak('Sorry, I didn\'t catch that. Please say or type "yes" to confirm or "no" to reschedule.');
      // NEW: Wait for speech + delay before retry listen
      setTimeout(() => {
        if (!useTextInput && !isSpeaking) {
          startListening();
        } else {
          setTranscript('');  // Clear for text retry
        }
      }, 1000);  // Shorter buffer for retry
      return;
    }
    setTimeout(() => setCallStatus('ended'), 3000);
  };

  const updateAppointment = async (status: 'confirmed' | 'updated') => {
    const { error } = await supabase
      .from('appointments')
      .update({ status })
      .eq('id', appointment.id);
    if (!error) onClose();
  };

  if (callStatus === 'ended') {
    setTimeout(onClose, 1000);
    return null;
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white p-6 rounded-lg max-w-md w-full mx-4">
        <h2 className="text-xl font-bold mb-4">Calling {appointment.patient_name}</h2>
        <div className={`text-center py-4 rounded mb-4 ${
          callStatus === 'connecting' ? 'bg-yellow-200' :
          callStatus === 'active' ? 'bg-green-200' : 'bg-gray-200'
        }`}>
          {callStatus === 'connecting' && <p>Connecting...</p>}
          {callStatus === 'active' && (
            <>
              <p className="mb-2">
                AI: {isSpeaking ? 'Speaking...' : isListening ? 'Listening...' : 'Waiting...'}
              </p>
              {isListening && !useTextInput && <p className="text-sm">🎤 Speak now (say "yes" or "no")</p>}
              {error && <p className="text-red-500 text-sm">{error}</p>}
              {!useTextInput ? (
                <p className="text-sm mt-2">You said: {transcript || '...'}</p>
              ) : (
                <div className="mt-2">
                  <input
                    type="text"
                    value={transcript}
                    onChange={(e) => setTranscript(e.target.value)}
                    placeholder="Type 'yes' or 'no'..."
                    className="border p-2 w-full rounded text-sm"
                  />
                  <button
                    onClick={handleTextInput}
                    className="w-full mt-1 bg-blue-500 text-white py-1 rounded text-sm"
                  >
                    Submit
                  </button>
                </div>
              )}
            </>
          )}
        </div>
        {callStatus === 'idle' && (
          <button
            onClick={startCall}
            className="w-full bg-blue-500 text-white py-2 rounded hover:bg-blue-600"
          >
            Start Mock Call
          </button>
        )}
        {useTextInput && callStatus === 'idle' && (
          <p className="text-sm text-gray-500 mt-2">Speech not supported—using text mode.</p>
        )}
        <button
          onClick={onClose}
          className="w-full mt-4 bg-gray-500 text-white py-2 rounded hover:bg-gray-600"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}