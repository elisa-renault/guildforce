import { Send, Loader2, CheckCircle, Lock, GitBranch } from 'lucide-react';
import { useCallback, useMemo, useState } from 'react';

import { PollAnswerField } from './PollAnswerField';
import type { GuildPollQuestion, QuestionCondition, ResponseValue } from '@/types/poll';

import { GlowCard } from '@/components/GlowCard';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useLanguage } from '@/contexts/LanguageContext';
import { OTHER_OPTION_VALUE } from '@/types/poll';


interface PollResponseProps {
  questions: GuildPollQuestion[];
  isAnonymous: boolean;
  onSubmit: (responses: { questionId: string; value: ResponseValue }[]) => Promise<void>;
  saving?: boolean;
  alreadyResponded?: boolean;
  readOnly?: boolean;
}

// Evaluate if a condition is met based on current responses
const evaluateCondition = (
  condition: QuestionCondition,
  responses: Record<string, ResponseValue>,
  touched: Record<string, boolean>
): boolean => {
  const sourceResponse = responses[condition.question_id];
  if (!sourceResponse) return false;

  // Handle numeric types (scale/rating)
  if (sourceResponse.type === 'scale' || sourceResponse.type === 'rating') {
    if (!touched[condition.question_id]) return false;
    const numericValue = sourceResponse.value;
    const threshold = parseFloat(condition.values[0]);
    
    if (isNaN(threshold)) return false;

    switch (condition.operator) {
      case 'equals':
        return numericValue === threshold;
      case 'not_equals':
        return numericValue !== threshold;
      case 'greater_than':
        return numericValue > threshold;
      case 'less_than':
        return numericValue < threshold;
      case 'greater_equals':
        return numericValue >= threshold;
      case 'less_equals':
        return numericValue <= threshold;
      default:
        return false;
    }
  }

  // Handle choice types
  let selectedValues: string[] = [];
  
  if (sourceResponse.type === 'single_choice') {
    // Handle "Other" option
    selectedValues = sourceResponse.value === OTHER_OPTION_VALUE 
      ? [OTHER_OPTION_VALUE] 
      : [sourceResponse.value];
  } else if (sourceResponse.type === 'multiple_choice') {
    selectedValues = [...sourceResponse.values];
  } else {
    // Non-supported types
    return false;
  }

  if (selectedValues.length === 0) return false;

  switch (condition.operator) {
    case 'equals':
      // At least one of the condition values matches a selected value
      return condition.values.some(v => selectedValues.includes(v));
    case 'not_equals':
      // None of the condition values match selected values
      return !condition.values.some(v => selectedValues.includes(v));
    case 'contains':
      // All condition values are in selected values
      return condition.values.every(v => selectedValues.includes(v));
    case 'not_contains':
      // None of the condition values are in selected values
      return !condition.values.some(v => selectedValues.includes(v));
    default:
      return false;
  }
};

export const PollResponse = ({
  questions,
  isAnonymous,
  onSubmit,
  saving = false,
  alreadyResponded = false,
  readOnly = false,
}: PollResponseProps) => {
  const { t } = useLanguage();
  const [responses, setResponses] = useState<Record<string, ResponseValue>>(() => {
    const initial: Record<string, ResponseValue> = {};
    questions.forEach((q) => {
      if (q.my_response) {
        initial[q.id] = q.my_response.response_value;
      } else {
        switch (q.question_type) {
          case 'single_choice':
            initial[q.id] = { type: 'single_choice', value: '', other_text: '' };
            break;
          case 'multiple_choice':
            initial[q.id] = { type: 'multiple_choice', values: [], other_text: '' };
            break;
          case 'text':
            initial[q.id] = { type: 'text', value: '' };
            break;
          case 'rating':
            initial[q.id] = { type: 'rating', value: 0 };
            break;
          case 'date':
            initial[q.id] = { type: 'date', value: '' };
            break;
          case 'time':
            initial[q.id] = { type: 'time', value: '' };
            break;
          case 'datetime':
            initial[q.id] = { type: 'datetime', value: '' };
            break;
          case 'ranking':
            initial[q.id] = { type: 'ranking', values: [...q.options] };
            break;
          case 'scale':
            initial[q.id] = { type: 'scale', value: q.scale_config?.min ?? 0 };
            break;
        }
      }
    });
    return initial;
  });
  const [touchedQuestions, setTouchedQuestions] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    questions.forEach((q) => {
      if (q.my_response) {
        initial[q.id] = true;
      }
    });
    return initial;
  });

  // Track which questions have "Other" selected
  const [otherTexts, setOtherTexts] = useState<Record<string, string>>(() => {
    const initial: Record<string, string> = {};
    questions.forEach((q) => {
      if (q.my_response) {
        const resp = q.my_response.response_value as ResponseValue & { other_text?: string };
        if (resp.other_text) {
          initial[q.id] = resp.other_text;
        }
      }
    });
    return initial;
  });

  // Compute visible questions based on conditions
  const visibleQuestions = useMemo(() => {
    return questions.filter((q) => {
      if (!q.condition) return true; // No condition = always visible
      return evaluateCondition(q.condition, responses, touchedQuestions);
    });
  }, [questions, responses, touchedQuestions]);

  const updateResponse = useCallback((questionId: string, value: ResponseValue) => {
    setResponses((prev) => ({ ...prev, [questionId]: value }));
    setTouchedQuestions((prev) => ({ ...prev, [questionId]: true }));
  }, []);

  const updateOtherText = useCallback((questionId: string, text: string) => {
    setOtherTexts((prev) => ({ ...prev, [questionId]: text }));
  }, []);

  const handleSubmit = async () => {
    // Only submit responses for visible questions
    const responsesToSubmit = visibleQuestions.map((q) => {
      const response = responses[q.id];
      // Attach other_text if applicable
      if (q.allow_other && otherTexts[q.id]) {
        if (response.type === 'single_choice' && response.value === OTHER_OPTION_VALUE) {
          return { questionId: q.id, value: { ...response, other_text: otherTexts[q.id] } };
        }
        if (response.type === 'multiple_choice' && response.values.includes(OTHER_OPTION_VALUE)) {
          return { questionId: q.id, value: { ...response, other_text: otherTexts[q.id] } };
        }
      }
      return { questionId: q.id, value: response };
    });
    await onSubmit(responsesToSubmit);
  };

  // Check if all visible required questions are answered
  const isComplete = visibleQuestions.every((q) => {
    if (!q.is_required) return true;
    const response = responses[q.id];
    if (!response) return false;
    
    switch (response.type) {
      case 'single_choice':
        // If "Other" is selected, check that other_text is filled
        if (response.value === OTHER_OPTION_VALUE) {
          return !!(otherTexts[q.id]?.trim());
        }
        return !!response.value;
      case 'multiple_choice':
        // If "Other" is in values, check that other_text is filled
        if (response.values.includes(OTHER_OPTION_VALUE)) {
          return response.values.length > 0 && !!(otherTexts[q.id]?.trim());
        }
        return response.values.length > 0;
      case 'text':
        return !!response.value.trim();
      case 'rating':
      case 'scale':
        return !!touchedQuestions[q.id];
      case 'date':
      case 'time':
      case 'datetime':
        return !!response.value;
      case 'ranking':
        return response.values.length > 0;
      default:
        return false;
    }
  });

  // Get index in full question list for display
  const getQuestionDisplayIndex = (questionId: string) => {
    return questions.findIndex(q => q.id === questionId) + 1;
  };

  return (
    <div className="space-y-4">
      {isAnonymous && (
        <div className="inline-flex max-w-full items-center gap-2 rounded border border-primary/20 bg-primary/5 px-3 py-2 text-sm text-primary">
          <Lock className="h-4 w-4 shrink-0" />
          {t.polls?.anonymousDesc}
        </div>
      )}

      {visibleQuestions.map((question) => {
        const hasCondition = !!question.condition;
        
        return (
          <GlowCard key={question.id} surface="section" hoverable={false} className="p-3 md:p-3">
            <div className="space-y-3">
              <div className="flex items-start gap-2">
                <span className="text-primary font-medium">{getQuestionDisplayIndex(question.id)}.</span>
                <div className="flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="font-medium leading-5 text-foreground">
                      {question.question_text}
                      {question.is_required && <span className="text-destructive ml-1">*</span>}
                    </p>
                    {hasCondition && (
                      <Badge variant="outline" className="text-xs bg-primary/10 text-primary border-primary/30">
                        <GitBranch className="h-3 w-3 mr-1" />
                        {t.polls?.conditionalBadge}
                      </Badge>
                    )}
                  </div>
                </div>
              </div>

              <PollAnswerField
                question={question}
                response={responses[question.id]}
                otherText={otherTexts[question.id]}
                onChange={(value) => updateResponse(question.id, value)}
                onOtherChange={(text) => updateOtherText(question.id, text)}
                readOnly={readOnly}
              />
            </div>
          </GlowCard>
        );
      })}

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-end gap-3">
        {(alreadyResponded || readOnly) && (
          <div className="flex items-center gap-2 text-healer text-sm sm:mr-auto">
            <CheckCircle className="h-4 w-4 shrink-0" />
            <span>{t.polls?.alreadyResponded}</span>
          </div>
        )}

        {!readOnly && (
          <Button
            onClick={handleSubmit}
            disabled={!isComplete || saving}
            size="lg"
            className="w-full sm:w-auto"
          >
            {saving ? (
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            ) : (
              <Send className="h-4 w-4 mr-2" />
            )}
            {alreadyResponded ? t.polls?.updateResponses : t.polls?.submitResponses}
          </Button>
        )}
      </div>
    </div>
  );
};

