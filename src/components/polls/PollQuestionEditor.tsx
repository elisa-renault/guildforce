import { GripVertical, Trash2 } from 'lucide-react';

import { PollQuestionFields } from './PollQuestionFields';
import { QuestionConditionEditor } from './QuestionConditionEditor';
import type { QuestionFormData, PollQuestionAnalysisIntent, PollQuestionType, QuestionCondition } from '@/types/poll';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { useLanguage } from '@/contexts/LanguageContext';
import { resolveSemanticMessage } from '@/i18n/semantic';

interface PollQuestionEditorProps {
  question: QuestionFormData;
  index: number;
  onChange: (question: QuestionFormData) => void;
  onRemove: () => void;
  canRemove: boolean;
  compact?: boolean;
  previousQuestions?: { id: string; text: string; options: string[]; type: string; scaleConfig?: { min: number; max: number; step?: number } | null }[];
}

export const PollQuestionEditor = ({
  question,
  index,
  onChange,
  onRemove,
  canRemove,
  compact = false,
  previousQuestions = [],
}: PollQuestionEditorProps) => {
  const { language, t } = useLanguage();
  const sm = (key: Parameters<typeof resolveSemanticMessage>[0]['key']) =>
    resolveSemanticMessage({ key, language, translations: t });

  const questionTypes: { value: PollQuestionType; label: string }[] = [
    { value: 'single_choice', label: sm('polls.sortable.type.single_choice') },
    { value: 'multiple_choice', label: sm('polls.sortable.type.multiple_choice') },
    { value: 'text', label: sm('polls.sortable.type.text') },
    { value: 'rating', label: sm('polls.sortable.type.rating') },
    { value: 'date', label: sm('polls.sortable.type.date') },
    { value: 'time', label: sm('polls.sortable.type.time') },
    { value: 'datetime', label: sm('polls.sortable.type.datetime') },
    { value: 'ranking', label: sm('polls.sortable.type.ranking') },
    { value: 'scale', label: sm('polls.sortable.type.scale') },
  ];

  const analysisIntentOptions: { value: PollQuestionAnalysisIntent; label: string }[] = [
    {
      value: 'decision',
      label: language === 'fr' ? 'Question de décision' : language === 'de' ? 'Entscheidungsfrage' : 'Decision question',
    },
    {
      value: 'informative',
      label: language === 'fr' ? 'Question informative' : language === 'de' ? 'Informationsfrage' : 'Informational question',
    },
  ];

  const analysisIntentLabel =
    language === 'fr'
      ? 'Signal dans les résultats'
      : language === 'de'
        ? 'Signal in den Ergebnissen'
        : 'Results signal';

  const analysisIntentHelp =
    language === 'fr'
      ? 'Une question informative reste visible dans les résultats, mais n’alimente pas les signaux de consensus ou de division.'
      : language === 'de'
        ? 'Eine Informationsfrage bleibt in den Ergebnissen sichtbar, speist aber keine Konsens- oder Konfliktsignale.'
        : 'An informational question stays visible in results, but does not feed consensus or divisive signals.';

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
    <div className={`border border-border rounded-lg p-4 ${compact ? 'bg-background/50' : 'bg-card/50'}`}>
      <div className="flex items-start gap-3">
        <div className="flex items-center gap-2 pt-2 text-muted-foreground">
          <GripVertical className="h-5 w-5 cursor-grab" />
          <span className="text-sm font-medium">{index + 1}.</span>
        </div>

        <div className="flex-1 space-y-4">
          <div className="flex items-start gap-3">
            <div className="flex-1">
              <Input
                value={question.question_text}
                onChange={(e) => onChange({ ...question, question_text: e.target.value })}
                placeholder={sm('polls.sortable.question_placeholder')}
                className="bg-background"
              />
            </div>

            <Select
              value={question.question_type}
              onValueChange={handleTypeChange}
            >
              <SelectTrigger className="w-[180px] bg-background">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {questionTypes.map((type) => (
                  <SelectItem key={type.value} value={type.value}>
                    {type.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {canRemove && (
              <Button
                variant="ghost"
                size="icon"
                onClick={onRemove}
                className="text-destructive hover:text-destructive hover:bg-destructive/10"
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            )}
          </div>

          <PollQuestionFields question={question} onChange={onChange} id={index} />

          <div className="space-y-2 pl-4">
            <Label className="text-xs text-muted-foreground">{analysisIntentLabel}</Label>
            <Select
              value={question.analysis_intent ?? 'decision'}
              onValueChange={(value) =>
                onChange({ ...question, analysis_intent: value as PollQuestionAnalysisIntent })
              }
            >
              <SelectTrigger className="bg-background">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {analysisIntentOptions.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">{analysisIntentHelp}</p>
          </div>

          <div className="flex items-center gap-2">
            <Switch
              id={`required-${index}`}
              checked={question.is_required}
              onCheckedChange={(checked) => onChange({ ...question, is_required: checked })}
            />
            <Label htmlFor={`required-${index}`} className="text-sm text-muted-foreground cursor-pointer">
              {sm('polls.sortable.required_answer')}
            </Label>
          </div>

          {/* Conditional question editor */}
          {previousQuestions.length > 0 && (
            <QuestionConditionEditor
              condition={question.condition}
              onChange={handleConditionChange}
              previousQuestions={previousQuestions}
            />
          )}
        </div>
      </div>
    </div>
  );
};
