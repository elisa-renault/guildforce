import { describe, expect, it } from 'vitest';

import type { Tables } from '@/integrations/supabase/types';
import type { ResponseValue } from '@/types/poll';

import { readPollQuestion, readPollResponses } from '@/lib/pollRows';

const question: Tables<'guild_poll_questions'> = {
  id: 'scale', poll_id: 'p', section_id: null, display_order: 2, created_at: '2026-03-01T10:00:00Z',
  question_text: 'Score?', question_type: 'scale', analysis_intent: 'decision',
  is_required: true, allow_other: false, options: null,
  scale_config: { min: 0, max: 5, step: 0.5, display: 'slider', min_label: 'Low', max_label: 'High' },
  condition: { question_id: 'choice', operator: 'contains', values: ['Yes'] },
};

describe('poll row mapping', () => {
  it('keeps scale labels, conditional logic and choice order', () => {
    expect(readPollQuestion(question)).toEqual({ ...question, options: [] });
    const choice = {
      ...question, question_type: 'single_choice' as const, options: ['Yes', 'No'], condition: null, scale_config: null,
    };
    expect(readPollQuestion(choice)).toEqual(choice);
  });

  it('rejects invalid settings instead of overwriting them with defaults', () => {
    expect(() => readPollQuestion({ ...question, condition: { question_id: 'q', operator: 'unknown', values: [] } })).toThrow(/condition/);
    expect(() => readPollQuestion({ ...question, scale_config: { min: 0, max: 5, step: 'text' } })).toThrow(/scale/);
    expect(() => readPollQuestion({ ...question, options: ['yes', 1] })).toThrow(/options/);
  });

  it('keeps all nine answer formats and only the profile data returned by the query', () => {
    const answers: ResponseValue[] = [
      { type: 'single_choice', value: 'A', other_text: '' },
      { type: 'multiple_choice', values: ['A', 'B'] },
      { type: 'ranking', values: ['B', 'A'] },
      { type: 'rating', value: 0 }, { type: 'scale', value: 1.5 },
      { type: 'text', value: 'Test' }, { type: 'date', value: '2026-03-01' },
      { type: 'time', value: '10:00' }, { type: 'datetime', value: '2026-03-01T10:00' },
    ];
    const rows = answers.map((response_value, i) => ({
      id: String(i), question_id: 'q', user_id: 'u', created_at: question.created_at, response_value,
    }));
    const named = { ...rows[0], user: { id: 'u', username: 'Alice', avatar_url: null } };
    expect(readPollResponses([named])).toEqual([named]);
    expect(readPollResponses([
      { ...rows[0], response_value: null },
      ...rows,
      { ...rows[1], response_value: { type: 'multiple_choice', values: [false] } },
      { ...rows[2], response_value: { type: 'rating', value: 'high' } },
    ])).toEqual(rows);
  });
});
