import { AlertTriangle, Lock, GitBranch, X } from 'lucide-react';
import { useState, useMemo, useCallback } from 'react';

import { PollAnswerField } from './PollAnswerField';
import type { PollFormData, GuildPollQuestion, ResponseValue, QuestionCondition } from '@/types/poll';

import { GlowCard } from '@/components/GlowCard';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { useLanguage } from '@/contexts/LanguageContext';
import { OTHER_OPTION_VALUE } from '@/types/poll';



interface PollPreviewDialogProps {
  open: boolean;
  onClose: () => void;
  formData: PollFormData;
}

// Transform form data to GuildPollQuestion format with preview IDs
const formDataToQuestions = (formData: PollFormData): GuildPollQuestion[] => {
  const questions: GuildPollQuestion[] = [];
  let displayOrder = 0;

  // Build a mapping from form indices to preview IDs
  const idMapping: Record<string, string> = {};
  
  // First pass: create IDs mapping from editor format to preview format
  // Editor uses: "general-q-0", "section-0-q-1"
  // Preview uses: "preview-general-0", "preview-section-0-1"
  formData.questions.forEach((_, i) => {
    idMapping[`general-q-${i}`] = `preview-general-${i}`;
  });
  formData.sections.forEach((section, si) => {
    section.questions.forEach((_, qi) => {
      idMapping[`section-${si}-q-${qi}`] = `preview-section-${si}-${qi}`;
    });
  });

  // Helper to transform condition - map question IDs from editor to preview format
  const transformCondition = (condition?: QuestionCondition | null): QuestionCondition | null => {
    if (!condition) return null;
    
    // Map the question_id from editor format to preview format
    const mappedId = idMapping[condition.question_id];
    if (!mappedId) {
      console.warn('Could not map condition question_id:', condition.question_id);
      return null;
    }
    
    return {
      ...condition,
      question_id: mappedId,
    };
  };

  // General questions
  formData.questions.forEach((q, i) => {
    questions.push({
      id: `preview-general-${i}`,
      poll_id: 'preview',
      section_id: null,
      question_text: q.question_text,
      question_type: q.question_type,
      is_required: q.is_required,
      display_order: displayOrder++,
      options: q.options || [],
      scale_config: q.scale_config || null,
      allow_other: q.allow_other || false,
      condition: transformCondition(q.condition),
      created_at: new Date().toISOString(),
    });
  });

  // Section questions
  formData.sections.forEach((section, si) => {
    section.questions.forEach((q, qi) => {
      questions.push({
        id: `preview-section-${si}-${qi}`,
        poll_id: 'preview',
        section_id: `preview-section-${si}`,
        question_text: q.question_text,
        question_type: q.question_type,
        is_required: q.is_required,
        display_order: displayOrder++,
        options: q.options || [],
        scale_config: q.scale_config || null,
        allow_other: q.allow_other || false,
        condition: transformCondition(q.condition),
        created_at: new Date().toISOString(),
      });
    });
  });

  return questions;
};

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
    selectedValues = sourceResponse.value === OTHER_OPTION_VALUE 
      ? [OTHER_OPTION_VALUE] 
      : [sourceResponse.value];
  } else if (sourceResponse.type === 'multiple_choice') {
    selectedValues = [...sourceResponse.values];
  } else {
    return false;
  }

  if (selectedValues.length === 0) return false;

  switch (condition.operator) {
    case 'equals':
      return condition.values.some(v => selectedValues.includes(v));
    case 'not_equals':
      return !condition.values.some(v => selectedValues.includes(v));
    case 'contains':
      return condition.values.every(v => selectedValues.includes(v));
    case 'not_contains':
      return !condition.values.some(v => selectedValues.includes(v));
    default:
      return false;
  }
};

export const PollPreviewDialog = ({
  open,
  onClose,
  formData,
}: PollPreviewDialogProps) => {
  const { t } = useLanguage();
  
  // Transform form data to questions
  const questions = useMemo(() => formDataToQuestions(formData), [formData]);
  
  // Initialize responses state
  const [responses, setResponses] = useState<Record<string, ResponseValue>>(() => {
    const initial: Record<string, ResponseValue> = {};
    questions.forEach((q) => {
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
    });
    return initial;
  });
  const [touchedQuestions, setTouchedQuestions] = useState<Record<string, boolean>>({});

  const [otherTexts, setOtherTexts] = useState<Record<string, string>>({});

  // Reset responses when dialog opens with new data
  useMemo(() => {
    if (open) {
      const initial: Record<string, ResponseValue> = {};
      questions.forEach((q) => {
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
      });
      setResponses(initial);
      setOtherTexts({});
      setTouchedQuestions({});
    }
  }, [open, questions]);

  // Compute visible questions based on conditions
  const visibleQuestions = useMemo(() => {
    return questions.filter((q) => {
      if (!q.condition) return true;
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

  // Get index in full question list for display
  const getQuestionDisplayIndex = (questionId: string) => {
    return questions.findIndex(q => q.id === questionId) + 1;
  };

  // Group questions by section for rendering
  const groupedQuestions = useMemo(() => {
    const groups: { sectionId: string | null; sectionTitle?: string; sectionDescription?: string; questions: GuildPollQuestion[] }[] = [];
    
    // General questions
    const generalQuestions = visibleQuestions.filter(q => q.section_id === null);
    if (generalQuestions.length > 0) {
      groups.push({ sectionId: null, questions: generalQuestions });
    }
    
    // Section questions
    formData.sections.forEach((section, si) => {
      const sectionId = `preview-section-${si}`;
      const sectionQuestions = visibleQuestions.filter(q => q.section_id === sectionId);
      if (sectionQuestions.length > 0 || section.title) {
        groups.push({
          sectionId,
          sectionTitle: section.title,
          sectionDescription: section.description,
          questions: sectionQuestions,
        });
      }
    });
    
    return groups;
  }, [visibleQuestions, formData.sections]);

  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            {t.polls.preview}
          </DialogTitle>
          <DialogDescription>
            <div className="flex items-center gap-2 p-3 mt-2 rounded-lg bg-warning/10 border border-warning/30 text-warning text-sm">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              {t.polls.previewNote}
            </div>
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6 mt-4">
          {/* Poll header */}
          <div className="space-y-2">
            <h2 className="text-xl font-semibold text-foreground">
              {formData.title || t.polls.sectionTitle}
            </h2>
            {formData.description && (
              <p className="text-muted-foreground">{formData.description}</p>
            )}
          </div>

          {/* Anonymous badge */}
          {formData.is_anonymous && (
            <div className="flex items-center gap-2 p-3 rounded-lg bg-primary/10 border border-primary/30 text-primary text-sm">
              <Lock className="h-4 w-4" />
              {t.polls?.anonymousDesc}
            </div>
          )}

          {/* Questions */}
          {groupedQuestions.map((group) => (
            <div key={group.sectionId || 'general'} className="space-y-4">
              {/* Section header */}
              {group.sectionTitle && (
                <div className="pt-4 border-t border-border/50">
                  <h3 className="text-lg font-semibold text-primary">{group.sectionTitle}</h3>
                  {group.sectionDescription && (
                    <p className="text-sm text-muted-foreground mt-1">{group.sectionDescription}</p>
                  )}
                </div>
              )}

              {group.questions.map((question) => {
                const hasCondition = !!question.condition;
                
                return (
                  <GlowCard key={question.id} surface="section">
                    <div className="space-y-4">
                      <div className="flex items-start gap-2">
                        <span className="text-primary font-semibold">{getQuestionDisplayIndex(question.id)}.</span>
                        <div className="flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <p className="font-medium text-foreground">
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
                        preview
                      />
                    </div>
                  </GlowCard>
                );
              })}
            </div>
          ))}

          {/* Close button */}
          <div className="flex justify-center pt-4">
            <Button onClick={onClose} variant="outline" className="min-w-[200px]">
              <X className="h-4 w-4 mr-2" />
              {t.polls.closePreview}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};
