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
  const [isSpeaking, setIsSpeaking] = useState(false);  // Track synthesis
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
        // Buffer time for echo to fade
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

  const callOpenRouter = async (userText: string): Promise<{ reply: string; status: 'confirmed' | 'updated' }> => {
    const apiKey = process.env.NEXT_PUBLIC_OPENROUTER_API_KEY;
    if (!apiKey) {
      throw new Error('OpenRouter API key not set');
    }
//if you want a short answer put this as content on role:system contetnt 'You are a helpful clinic assistant. Respond briefly to confirm or update appointments. End with "confirmed" if yes, or "updated" if reschedule/no. Keep replies short for voice.',
    try {
      const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
          'HTTP-Referer': window.location.origin,  
          'X-Title': 'Clinic Appointment Confirm', 
        },
        body: JSON.stringify({
          model: 'nvidia/nemotron-nano-9b-v2:free',  // Free model
          messages: [
            {
              role: 'system',
              content: 'You are a helpful clinic assistant. Respond briefly to confirm or update appointments. End with "confirmed" if yes, or "updated" if reschedule/no. But answer elaborately just make sure to end with either confirmed or updated',
            },
            {
              role: 'user',
              content: `Appointment: ${appointment.patient_name} at ${new Date(appointment.appointment_time).toLocaleString()}. User said: "${userText}". Confirm or suggest update?`,
            },
          ],
          max_tokens: 100,
          temperature: 0.7,
        }),
      });

      if (!response.ok) {
        throw new Error(`API error: ${response.statusText}`);
      }

      const data = await response.json();
      const aiReply = data.choices[0].message.content?.trim() || 'Sorry, I need more info.';
      const newStatus = aiReply.toLowerCase().includes('confirmed') ? 'confirmed' : 'updated';

      return { reply: aiReply, status: newStatus };
    } catch (err) {
      console.error('OpenRouter error:', err);
      // Fallback to keyword logic if API fails
      if (userText.includes('yes') || userText.includes('confirm')) {
        return { reply: 'Great! Your appointment is confirmed. Goodbye.', status: 'confirmed' };
      } else if (userText.includes('no') || userText.includes('reschedule')) {
        return { reply: 'Okay, let\'s reschedule. Your appointment is now updated. Goodbye.', status: 'updated' };
      } else {
        throw new Error('Failed to process response');
      }
    }
  };

  const handleAIResponse = async (userText: string) => {
    setIsListening(false);
    recognitionRef.current?.stop();  // Stop listening immediately

    try {
      const { reply, status } = await callOpenRouter(userText);
      console.log('this is the replay', reply)
      await speak(reply);
      await updateAppointment(status);
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : 'Sorry, something went wrong. Please try again.';
      await speak('Sorry, I had trouble processing that. Let\'s try again.');
      setError(errorMsg);
      // Retry after error
      setTimeout(() => {
        if (!useTextInput && !isSpeaking) {
          startListening();
        } else {
          setTranscript('');  // Clear for text retry
        }
      }, 1000);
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