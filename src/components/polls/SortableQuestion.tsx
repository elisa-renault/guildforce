import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { AlignLeft, Calendar, CalendarClock, CheckSquare, Clock, GripHorizontal, ListOrdered, SlidersHorizontal, Star, CircleDot, Trash2 } from 'lucide-react';
import { forwardRef, useCallback } from 'react';

import { PollQuestionFields } from './PollQuestionFields';
import { QuestionConditionEditor } from './QuestionConditionEditor';
import type { QuestionFormData, PollQuestionType, QuestionCondition } from '@/types/poll';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { useLanguage } from '@/contexts/LanguageContext';
import { resolveSemanticMessage } from '@/i18n/semantic';

interface SortableQuestionProps {
  question: QuestionFormData;
  index: number;
  onChange: (question: QuestionFormData) => void;
  onRemove: () => void;
  canRemove: boolean;
  compact?: boolean;
  id: string;
  previousQuestions?: { id: string; text: string; options: string[]; type: string; scaleConfig?: { min: number; max: number; step?: number } | null }[];
  isActive?: boolean;
  onActivate?: () => void;
}

const QuestionPreview = ({ question, typeLabel }: { question: QuestionFormData; typeLabel: string }) => {
  const { language, t } = useLanguage();
  const sm = (key: Parameters<typeof resolveSemanticMessage>[0]['key']) =>
    resolveSemanticMessage({ key, language, translations: t });
  const needsOptions = question.question_type === 'single_choice' ||
                       question.question_type === 'multiple_choice' ||
                       question.question_type === 'ranking';
  const optionPreview = question.options.filter((option) => option.trim()).slice(0, 3);
  const optionSummaryText = optionPreview.length > 0
    ? optionPreview.join(' / ')
    : sm('polls.sortable.answer_options_label');
  const scaleMin = question.scale_config?.min ?? 0;
  const scaleMax = question.scale_config?.max ?? 10;
  const previewText = needsOptions
    ? optionSummaryText
    : question.question_type === 'text'
      ? (t.polls?.textResponsePlaceholder ?? 'Your answer...')
      : question.question_type === 'scale'
        ? `${scaleMin} to ${scaleMax}`
        : question.question_type === 'rating'
          ? (t.polls?.scaleDisplayStars ?? 'Stars')
          : typeLabel;

  return (
    <div className="flex flex-wrap items-center gap-1.5 text-sm text-muted-foreground">
      <span className="truncate">{previewText}</span>
      {question.is_required && (
        <Badge variant="outline">
          {sm('polls.sortable.required_answer')}
        </Badge>
      )}
      {question.condition && (
        <Badge variant="outline">
          {t.polls?.conditionalBadge ?? 'Conditional'}
        </Badge>
      )}
    </div>
  );
};

export const SortableQuestion = forwardRef<HTMLDivElement, SortableQuestionProps>(({
  question,
  onChange,
  onRemove,
  canRemove,
  compact = false,
  id,
  previousQuestions = [],
  isActive = false,
  onActivate,
}, outerRef) => {
  const { language, t } = useLanguage();
  const sm = (key: Parameters<typeof resolveSemanticMessage>[0]['key']) =>
    resolveSemanticMessage({ key, language, translations: t });

  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id });

  const setRefs = useCallback((node: HTMLDivElement | null) => {
    setNodeRef(node);
    if (typeof outerRef === 'function') outerRef(node);
    else if (outerRef) outerRef.current = node;
  }, [setNodeRef, outerRef]);

  const style = {
    transform: CSS.Translate.toString(transform),
    transition,
    // Hide the original element while dragging (we render a DragOverlay)
    opacity: isDragging ? 0 : 1,
    zIndex: isDragging ? 50 : undefined,
  };

  const questionTypes: { value: PollQuestionType; label: string; Icon: typeof AlignLeft }[] = [
    { value: 'single_choice', label: sm('polls.sortable.type.single_choice'), Icon: CircleDot },
    { value: 'multiple_choice', label: sm('polls.sortable.type.multiple_choice'), Icon: CheckSquare },
    { value: 'text', label: sm('polls.sortable.type.text'), Icon: AlignLeft },
    { value: 'rating', label: sm('polls.sortable.type.rating'), Icon: Star },
    { value: 'scale', label: sm('polls.sortable.type.scale'), Icon: SlidersHorizontal },
    { value: 'ranking', label: sm('polls.sortable.type.ranking'), Icon: ListOrdered },
    { value: 'date', label: sm('polls.sortable.type.date'), Icon: Calendar },
    { value: 'time', label: sm('polls.sortable.type.time'), Icon: Clock },
    { value: 'datetime', label: sm('polls.sortable.type.datetime'), Icon: CalendarClock },
  ];

  const typeLabel = questionTypes.find((type) => type.value === question.question_type)?.label ?? question.question_type;

  const handleTypeChange = (value: PollQuestionType) => {
    const needsOpts = value === 'single_choice' || value === 'multiple_choice' || value === 'ranking';
    const needsScale = value === 'scale';
    const canOther = value === 'single_choice' || value === 'multiple_choice';

    onChange({
      ...question,
      question_type: value,
      options: needsOpts
        ? (question.options.length > 0 ? question.options : ['', ''])
        : [],
      scale_config: needsScale
        ? (question.scale_config || { min: 0, max: 10, step: 1, display: 'stars', min_label: '', max_label: '' })
        : null,
      // Reset allow_other if type doesn't support it
      allow_other: canOther ? question.allow_other : false,
    });
  };

  const handleConditionChange = (condition: QuestionCondition | null) => {
    onChange({
      ...question,
      condition,
    });
  };

  return (
    <div
      ref={setRefs}
      style={style}
      className={`border rounded-lg p-2 sm:p-4 transition-[transform,border-color,box-shadow] duration-150 ease-out ${
        compact ? 'bg-background/50' : 'bg-card/50'
      } ${isActive ? 'border-primary/40 shadow-sm' : 'border-border'} ${
        isDragging ? 'h-2 p-0 border-transparent bg-transparent overflow-hidden shadow-none' : ''
      }`}
      onClick={() => onActivate?.()}
      role={isActive ? undefined : 'button'}
      tabIndex={isActive ? -1 : 0}
      onKeyDown={(event) => {
        if (!isActive && (event.key === 'Enter' || event.key === ' ')) {
          event.preventDefault();
          onActivate?.();
        }
      }}
    >
      <div className="space-y-2 sm:space-y-3">
        <div
          className="flex justify-center text-muted-foreground cursor-grab active:cursor-grabbing"
          {...attributes}
          {...listeners}
        >
          <GripHorizontal className="h-5 w-5" />
        </div>

        <div className="space-y-2 sm:space-y-3">
          <div className="flex flex-col gap-2 sm:gap-3 sm:flex-row sm:items-start">
            <div className="flex-1">
              {isActive ? (
                <Textarea
                  value={question.question_text}
                  onChange={(e) => onChange({ ...question, question_text: e.target.value })}
                  placeholder={sm('polls.sortable.question_placeholder')}
                  autoResize
                  className="bg-background resize-y min-h-9 py-2"
                  rows={1}
                  onFocus={() => onActivate?.()}
                />
              ) : (
                <div className="min-h-[38px] rounded-md border border-transparent bg-background/50 px-3 py-2 text-sm text-foreground">
                  {question.question_text.trim() || sm('polls.sortable.question_placeholder')}
                </div>
              )}
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto justify-between sm:justify-start">
              {isActive ? (
                <Select
                  value={question.question_type}
                  onValueChange={handleTypeChange}
                >
                  <SelectTrigger className="w-full sm:w-[200px] bg-background">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {questionTypes.map((type) => (
                      <SelectItem key={type.value} value={type.value} className="pl-3 [&>span:first-child]:hidden">
                    <span className="flex items-center gap-2">
                      <type.Icon className="h-4 w-4 text-muted-foreground" />
                      {type.label}
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
              ) : (
                <Badge variant="secondary">{typeLabel}</Badge>
              )}

              {canRemove && isActive && (
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={onRemove}
                  className="text-destructive hover:text-destructive hover:bg-destructive/10 shrink-0"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              )}
            </div>
          </div>

          {isActive ? (
            <>
              <PollQuestionFields question={question} onChange={onChange} id={id} sortable />
              <div className="flex items-center gap-2">
                <Switch
                  id={`required-${id}`}
                  checked={question.is_required}
                  onCheckedChange={(checked) => onChange({ ...question, is_required: checked })}
                />
                <Label htmlFor={`required-${id}`} className="text-sm text-muted-foreground cursor-pointer">
                  {sm('polls.sortable.required_answer')}
                </Label>
              </div>

              {previousQuestions.length > 0 && (
                <QuestionConditionEditor
                  condition={question.condition}
                  onChange={handleConditionChange}
                  previousQuestions={previousQuestions}
                />
              )}
            </>
          ) : (
            <QuestionPreview question={question} typeLabel={typeLabel} />
          )}
        </div>
      </div>
    </div>
  );
});

SortableQuestion.displayName = 'SortableQuestion';
