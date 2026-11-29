import React, { createContext, useContext, useState, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from '@/hooks/use-toast';
import type { TutorMessage, TutorContextData, TutorChatRequest, TutorChatResponse, TutorChatErrorResponse, TutorChatSuccessResponse } from '@/types/tutor';
import { reportError } from '@/lib/errorReporter';

function isTutorError(data: TutorChatResponse | null): data is TutorChatErrorResponse {
  return data !== null && 'error' in data && typeof data.error === 'string';
}

function isTutorSuccess(data: TutorChatResponse | null): data is TutorChatSuccessResponse {
  return data !== null && 'assistant_message' in data;
}

interface TutorContextType {
  isOpen: boolean;
  messages: TutorMessage[];
  context: TutorContextData | null;
  loading: boolean;
  sessionId: string | null;
  openTutor: (initialContext: TutorContextData) => void;
  closeTutor: () => void;
  sendUserMessage: (content: string) => Promise<void>;
  setProblemContext: (problem: TutorContextData['problem']) => void;
  clearMessages: () => void;
}

const TutorContext = createContext<TutorContextType | undefined>(undefined);

export function TutorProvider({ children }: { children: React.ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<TutorMessage[]>([]);
  const [context, setContext] = useState<TutorContextData | null>(null);
  const [loading, setLoading] = useState(false);
  const [sessionId, setSessionId] = useState<string | null>(null);

  const openTutor = useCallback((initialContext: TutorContextData) => {
    setContext(initialContext);
    setIsOpen(true);
  }, []);

  const closeTutor = useCallback(() => {
    setIsOpen(false);
  }, []);

  const setProblemContext = useCallback((problem: TutorContextData['problem']) => {
    setContext((prev) => {
      if (!prev) return prev;
      return { ...prev, problem };
    });
  }, []);

  const clearMessages = useCallback(() => {
    setMessages([]);
    setSessionId(null);
  }, []);

  const sendUserMessage = useCallback(async (content: string) => {
    if (!context || !content.trim()) return;

    const userMessage: TutorMessage = {
      id: crypto.randomUUID(),
      role: 'user',
      content: content.trim(),
      createdAt: new Date(),
    };

    setMessages((prev) => [...prev, userMessage]);
    setLoading(true);

    try {
      const { data: { user } } = await supabase.auth.getUser();

      // Send last 15 messages to keep context manageable
      const recentMessages = [...messages, userMessage].slice(-15);

      const requestBody: TutorChatRequest = {
        user_id: user?.id,
        subject: context.subject,
        topic: context.topic,
        mode: context.mode,
        // tutor-chat rejects empty problem text. Opened from a lesson (no specific question), say so.
        problem: context.problem?.text?.trim()
          ? context.problem
          : { id: null, text: `General question about the lesson "${context.topic}". No specific problem.` },
        messages: recentMessages.map((msg) => ({
          role: msg.role,
          content: msg.content,
          timestamp: msg.createdAt.toISOString(),
        })),
        session_id: sessionId || undefined,
      };

      const { data, error } = await supabase.functions.invoke<TutorChatResponse>('tutor-chat', {
        body: requestBody,
      });

      // Check if function returned an error response (200 with error field)
      if (isTutorError(data)) {
        throw new Error(data.error);
      }

      if (error) throw error;

      if (isTutorSuccess(data)) {
        if (!data.assistant_message.trim()) {
          // Empty response - show a helpful message
          toast({
            title: 'Empty Response',
            description: 'The tutor returned an empty response. Please try rephrasing your question.',
            variant: 'default',
          });
          setMessages((prev) => prev.slice(0, -1)); // Remove user message
          return;
        }

        const assistantMessage: TutorMessage = {
          id: crypto.randomUUID(),
          role: 'assistant',
          content: data.assistant_message,
          createdAt: new Date(),
        };

        setMessages((prev) => [...prev, assistantMessage]);

        if (data.session_id && !sessionId) {
          setSessionId(data.session_id);
        }
      }
    } catch (error: unknown) {
      reportError(error instanceof Error ? error : new Error(String(error)), { component: 'useTutor' });
      
      const errorMessage = error instanceof Error ? error.message : String(error);
      
      let displayMessage = 'Failed to get response from tutor. Please try again.';
      
      if (errorMessage.includes('LOVABLE_API_KEY not configured') || 
          errorMessage.includes('Tutor is not configured on the server')) {
        displayMessage = 'The tutor is not fully configured on the server yet. Please contact support.';
      } else if (errorMessage.includes('429') || errorMessage.includes('Rate limit')) {
        displayMessage = 'Too many requests. Please wait a moment and try again.';
      } else if (errorMessage.includes('402') || errorMessage.includes('credits exhausted')) {
        displayMessage = 'AI credits exhausted. Please contact support.';
      } else if (errorMessage.length < 200 && !errorMessage.includes('fetch')) {
        // Show the actual error message if it's user-safe
        displayMessage = errorMessage;
      }

      toast({
        title: 'Error',
        description: displayMessage,
        variant: 'destructive',
      });

      // Remove the user message on error
      setMessages((prev) => prev.slice(0, -1));
    } finally {
      setLoading(false);
    }
  }, [context, messages, sessionId]);

  return (
    <TutorContext.Provider
      value={{
        isOpen,
        messages,
        context,
        loading,
        sessionId,
        openTutor,
        closeTutor,
        sendUserMessage,
        setProblemContext,
        clearMessages,
      }}
    >
      {children}
    </TutorContext.Provider>
  );
}

export function useTutor() {
  const context = useContext(TutorContext);
  if (context === undefined) {
    throw new Error('useTutor must be used within a TutorProvider');
  }
  return context;
}
