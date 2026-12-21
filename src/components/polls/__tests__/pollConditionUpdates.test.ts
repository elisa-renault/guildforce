import { describe, expect, it } from 'vitest';

import type { PollFormData, QuestionFormData } from '@/types/poll';

import { getPollConditionUpdates } from '@/components/polls/pollConditionUpdates';

const question = (id: string, parent?: string): QuestionFormData => ({
  id,
  question_text: id,
  question_type: 'single_choice',
  options: ['A', 'B'],
  is_required: false,
  condition: parent ? { question_id: parent, operator: 'equals', values: ['A'] } : null,
});

const form: PollFormData = {
  title: 'Planning',
  description: '',
  roster_id: null,
  ends_at: null,
  is_anonymous: false,
  allow_multiple_responses: false,
  sections: [
    { title: 'One', description: '', questions: [question('original')] },
    { title: 'Two', description: '', questions: [question('second', 'section-0-q-0')] },
  ],
  questions: [question('third', 'original'), question('fourth', 'general-q-0')],
};

describe('poll condition updates after insertion', () => {
  it('resolves both editor references and original IDs in display order without changing the form', () => {
    const updates = getPollConditionUpdates(form, { 0: 'a', 1: 'b', 2: 'c', 3: 'd' });
    expect(updates).toEqual([
      { id: 'b', condition: { question_id: 'a', operator: 'equals', values: ['A'] } },
      { id: 'c', condition: { question_id: 'a', operator: 'equals', values: ['A'] } },
      { id: 'd', condition: { question_id: 'c', operator: 'equals', values: ['A'] } },
    ]);
    expect(form.questions[0].condition?.question_id).toBe('original');
  });

  it('does not apply conditions when a source or destination is missing', () => {
    expect(getPollConditionUpdates(form, { 1: 'b', 2: 'c' })).toEqual([]);
  });
});
