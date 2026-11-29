import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.56.0';
import { z } from 'https://deno.land/x/zod@v3.22.4/mod.ts';
import { getCorsHeaders } from '../_shared/cors.ts';
import { checkRateLimit, getClientIp, createRateLimitResponse } from '../_shared/rateLimit.ts';
import { parseBodyWithLimit } from '../_shared/mod.ts';

// Zod schema for input validation
const SessionFinishSchema = z.object({
  session_id: z.string().uuid()
});

interface MissedQuestion {
  question_id: string;
  staging_id: number;
  question_text: string;
  selected: string;
  correct_answer: string;
  explanation: string | null;
  skill_code: string;
  time_ms: number;
  miss_reason: string | null;
}

serve(async (req) => {
  const corsHeaders = getCorsHeaders(req);
  
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY');
    
    if (!supabaseUrl || !supabaseAnonKey) {
      return new Response(JSON.stringify({ error: 'Server misconfigured' }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }
    
    const authHeader = req.headers.get('authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Missing authorization header' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } }
    });

    const { data: { user }, error: authError } = await supabase.auth.getUser();
    
    if (authError || !user) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Rate limiting: 20 finishes per minute
    const clientIp = getClientIp(req);
    const isAllowed = await checkRateLimit(user.id, clientIp, 'session-finish', 20, 60000);
    if (!isAllowed) {
      return createRateLimitResponse(corsHeaders);
    }

    // Parse and validate input
    const parsed = await parseBodyWithLimit(req, corsHeaders);
    if ('error' in parsed) return parsed.error;
    const body = parsed.data;
    const validationResult = SessionFinishSchema.safeParse(body);
    
    if (!validationResult.success) {
      return new Response(JSON.stringify({ 
        error: 'Invalid request data',
        details: validationResult.error.errors 
      }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }
    
    const { session_id } = validationResult.data;

    // Verify session belongs to user
    const { data: session, error: sessionError } = await supabase
      .from('sessions')
      .select('*')
      .eq('id', session_id)
      .eq('user_id', user.id)
      .single();

    if (sessionError || !session) {
      return new Response(JSON.stringify({ error: 'Session not found' }), {
        status: 404,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Mark session as ended
    const { error: updateError } = await supabase
      .from('sessions')
      .update({ ended_at: new Date().toISOString() })
      .eq('id', session_id)
      .eq('user_id', user.id);

    if (updateError) {
      console.error('Session update error:', updateError);
      return new Response(JSON.stringify({ error: 'Failed to finish session' }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Get all responses for the session
    const { data: responses, error: responsesError } = await supabase
      .from('responses')
      .select('*')
      .eq('session_id', session_id);

    if (responsesError) {
      console.error('Responses fetch error:', responsesError);
      return new Response(JSON.stringify({ error: 'Failed to fetch responses' }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Calculate summary statistics
    const totalQuestions = responses?.length || 0;
    const correctAnswers = responses?.filter(r => r.correct).length || 0;
    const rawScore = correctAnswers;
    const accuracy = totalQuestions > 0 ? (correctAnswers / totalQuestions) * 100 : 0;
    const avgTimeMs = totalQuestions > 0 ? responses.reduce((sum, r) => sum + (r.time_ms || 0), 0) / totalQuestions : 0;

    // Get staging_items data for skill codes and missed question details
    const questionIds = responses?.map(r => r.question_id) || [];
    // Only purely numeric ids are staging ids (parseInt("35d5...-uuid") would wrongly yield 35)
    const isStagingId = (id: string) => /^\d+$/.test(id);
    const stagingIds = questionIds.filter(isStagingId).map(id => Number(id));
    
    const skillStats: Record<string, { correct: number; total: number; totalTime: number }> = {};
    const missedQuestions: MissedQuestion[] = [];
    
    if (stagingIds.length > 0) {
      // Service role: answers/explanations are not readable by students directly.
      const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
      if (!serviceKey) {
        return new Response(JSON.stringify({ error: 'Server misconfigured' }), {
          status: 500,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      const serviceClient = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } });
      const { data: stagingItems } = await serviceClient
        .from('staging_items')
        .select('staging_id, skill_code, question, answer, explanation, choice_a, choice_b, choice_c, choice_d')
        .in('staging_id', stagingIds);
      
      // deno-lint-ignore no-explicit-any
      const stagingItemMap = new Map<number, any>();
      stagingItems?.forEach(item => {
        stagingItemMap.set(item.staging_id, item);
      });
      
      responses?.forEach(response => {
        if (!isStagingId(response.question_id)) return;
        const stagingId = Number(response.question_id);
        const stagingItem = stagingItemMap.get(stagingId);
        
        if (stagingItem) {
          const skillCode = stagingItem.skill_code;
          
          if (!skillStats[skillCode]) {
            skillStats[skillCode] = { correct: 0, total: 0, totalTime: 0 };
          }
          skillStats[skillCode].total++;
          skillStats[skillCode].totalTime += response.time_ms || 0;
          if (response.correct) {
            skillStats[skillCode].correct++;
          } else {
            missedQuestions.push({
              question_id: response.question_id,
              staging_id: stagingId,
              question_text: stagingItem.question,
              selected: response.selected,
              correct_answer: stagingItem.answer,
              explanation: stagingItem.explanation,
              skill_code: skillCode,
              time_ms: response.time_ms,
              miss_reason: response.miss_reason || null,
            });
          }
        }
      });
    }

    // Misses go to Missed Questions (error_bank) and Spaced Repetition (review_queue, keyed by staging_id)
    if (missedQuestions.length > 0) {
      try {
        const due = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString();
        const { error: reviewError } = await supabase
          .from('review_queue')
          .upsert(
            missedQuestions.map(m => ({ user_id: user.id, question_id: m.staging_id, due_at: due, interval_days: 2 })),
            { onConflict: 'user_id,question_id' },
          );
        if (reviewError) console.error('Error adding misses to review:', reviewError);
        for (const m of missedQuestions) {
          const { error: bankError } = await supabase.rpc('increment_error_bank', {
            p_user_id: user.id,
            p_question_id: m.question_id,
          });
          if (bankError) console.error('Error adding miss to error bank:', bankError);
        }
      } catch (reviewErr) {
        console.error('Failed to queue misses for review:', reviewErr);
      }
    }

    const perSkill = Object.entries(skillStats).map(([skill_id, stats]) => ({
      skill_id,
      correct: stats.correct,
      total: stats.total,
      accuracy: (stats.correct / stats.total) * 100,
      avg_time_ms: stats.totalTime / stats.total,
    }));

    const summary = {
      total_questions: totalQuestions,
      correct_answers: correctAnswers,
      raw_score: rawScore,
      accuracy,
      avg_time_ms: avgTimeMs,
    };

    // Persist sim_results row for analytics / history
    const timeStatsJson = {
      avg_time_ms: avgTimeMs,
      per_skill: perSkill,
    };

    const { error: simInsertError } = await supabase
      .from('sim_results')
      .insert({
        user_id: user.id,
        section: session.section,
        raw_score: rawScore,
        started_at: session.started_at,
        ended_at: new Date().toISOString(),
        time_stats_json: timeStatsJson,
      });

    if (simInsertError) {
      console.error('Failed to insert sim_results:', simInsertError);
      // Non-blocking — still return results to user
    }

    // Study plan: a scheduled practice test (FA/FB/FC) checks off once all 4 sections are finished
    const formPrefix = String(session.form_id ?? '').slice(0, 2);
    const planServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    if (['FA', 'FB', 'FC'].includes(formPrefix) && planServiceKey) {
      try {
        const planClient = createClient(supabaseUrl, planServiceKey, { auth: { persistSession: false } });
        const { data: finishedSessions } = await planClient
          .from('sessions')
          .select('form_id')
          .eq('user_id', user.id)
          .like('form_id', `${formPrefix}_%`)
          .not('ended_at', 'is', null);
        const sectionsDone = new Set((finishedSessions ?? []).map(s => s.form_id));
        if (sectionsDone.size >= 4) {
          await planClient
            .from('study_tasks')
            .update({ status: 'DONE' })
            .eq('user_id', user.id)
            .eq('type', 'SIM')
            .eq('form_id', formPrefix)
            .in('status', ['PENDING', 'STARTED']);
        }
      } catch (planErr) {
        console.error('Failed to check off practice test task:', planErr);
      }
    }

    return new Response(JSON.stringify({
      summary,
      per_skill: perSkill,
      missed_questions: missedQuestions,
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

  } catch (error) {
    console.error('Error in session-finish function:', error);
    return new Response(JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
