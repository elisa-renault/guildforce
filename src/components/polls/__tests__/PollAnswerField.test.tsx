import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { GuildPollQuestion } from '@/types/poll';

import { PollAnswerField } from '@/components/polls/PollAnswerField';
import { PollQuestionFields } from '@/components/polls/PollQuestionFields';
import { translationsEn } from '@/i18n/translations.en';
import { OTHER_OPTION_VALUE } from '@/types/poll';

vi.mock('@/contexts/LanguageContext', () => ({
  useLanguage: () => ({ language: 'en', t: { ...translationsEn, lang: 'en' } }),
}));

afterEach(cleanup);

const question: GuildPollQuestion = {
  id: 'choice',
  poll_id: 'p',
  section_id: null,
  question_text: 'Which day?',
  question_type: 'single_choice',
  options: ['Monday', 'Tuesday'],
  allow_other: true,
  scale_config: null,
  condition: null,
  is_required: true,
  display_order: 0,
  created_at: '2026-03-01T10:00:00Z',
};

describe('shared poll fields', () => {
  it('keeps preview inputs distinct and submits the selected answer only to their own handler', () => {
    const onChange = vi.fn();
    const previewChange = vi.fn();
    render(
      <>
        <PollAnswerField question={question} onChange={onChange} onOtherChange={vi.fn()} />
        <PollAnswerField question={question} onChange={previewChange} onOtherChange={vi.fn()} preview />
      </>,
    );

    const [regular, preview] = screen.getAllByRole('radio', { name: 'Monday' });
    expect(regular.id).not.toEqual(preview.id);
    fireEvent.click(preview);
    expect(previewChange).toHaveBeenCalledWith({ type: 'single_choice', value: 'Monday' });
    expect(onChange).not.toHaveBeenCalled();
  });

  it('preserves multiple choices while editing an additional answer and blocks read-only changes', () => {
    const props = {
      question: { ...question, question_type: 'multiple_choice' as const },
      response: { type: 'multiple_choice' as const, values: ['Monday', OTHER_OPTION_VALUE] },
      onChange: vi.fn(),
      onOtherChange: vi.fn(),
    };
    const { rerender } = render(<PollAnswerField {...props} />);
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Wednesday' } });
    expect(props.onOtherChange).toHaveBeenCalledWith('Wednesday');
    fireEvent.click(screen.getByRole('checkbox', { name: 'Tuesday' }));
    expect(props.onChange).toHaveBeenCalledWith({
      type: 'multiple_choice', values: ['Monday', OTHER_OPTION_VALUE, 'Tuesday'],
    });

    rerender(<PollAnswerField {...props} readOnly otherText="Wednesday" />);
    expect(screen.getByRole('textbox')).toBeDisabled();
    expect(screen.getByRole('checkbox', { name: 'Monday' })).toBeDisabled();
  });

  it.each([true, false])('updates a scale without losing its labels (sortable %s)', (sortable) => {
    const onChange = vi.fn();
    const scale = {
      ...question,
      question_type: 'scale' as const,
      scale_config: { min: 2, max: 8, step: 0.5, min_label: 'Low', max_label: 'High' },
    };
    render(<PollQuestionFields question={scale} id="scale" onChange={onChange} sortable={sortable} />);
    fireEvent.change(screen.getByDisplayValue('0.5'), { target: { value: '1' } });
    expect(onChange).toHaveBeenCalledWith({ ...scale, scale_config: { ...scale.scale_config, step: 1 } });
  });
});
