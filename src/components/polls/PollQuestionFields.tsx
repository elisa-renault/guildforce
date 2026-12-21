import { ArrowDown, ArrowUp, Plus, X } from 'lucide-react';

import type { QuestionFormData, ScaleConfig } from '@/types/poll';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { useLanguage } from '@/contexts/LanguageContext';
import { resolveSemanticMessage } from '@/i18n/semantic';
import { getScaleConfig } from '@/lib/pollScale';

interface PollQuestionFieldsProps {
  question: QuestionFormData;
  onChange: (question: QuestionFormData) => void;
  sortable?: boolean;
  id: string | number;
}

const ChoiceFields = ({ question, onChange, sortable, id }: PollQuestionFieldsProps) => {
  const { language, t } = useLanguage();
  const sm = (key: Parameters<typeof resolveSemanticMessage>[0]['key']) =>
    resolveSemanticMessage({ key, language, translations: t });
  const canHaveOther = question.question_type !== 'ranking';

  const handleAddOption = () => {
    onChange({
      ...question,
      options: [...question.options, ''],
    });
  };

  const handleRemoveOption = (optionIndex: number) => {
    onChange({
      ...question,
      options: question.options.filter((_, i) => i !== optionIndex),
    });
  };

  const handleOptionChange = (optionIndex: number, value: string) => {
    const newOptions = [...question.options];
    newOptions[optionIndex] = value;
    onChange({
      ...question,
      options: newOptions,
    });
  };

  const handleMoveOption = (fromIndex: number, toIndex: number) => {
    if (toIndex < 0 || toIndex >= question.options.length) return;
    const newOptions = [...question.options];
    const [moved] = newOptions.splice(fromIndex, 1);
    newOptions.splice(toIndex, 0, moved);
    onChange({
      ...question,
      options: newOptions,
    });
  };

  return (
    <div className={sortable ? "space-y-1.5 sm:space-y-2" : "space-y-2 pl-4"}>
      <Label className="text-xs text-muted-foreground">
        {question.question_type === 'ranking'
          ? (sm('polls.sortable.ranking_items_label'))
          : (sm('polls.sortable.answer_options_label'))}
      </Label>
      {question.options.map((option, optionIndex) => (
        <div key={optionIndex} className={sortable ? "flex flex-col gap-1.5 sm:flex-row sm:items-center" : "flex flex-col gap-2 sm:flex-row sm:items-center"}>
          <div className="flex items-center gap-2 sm:flex-1">
            <div className="w-5 h-5 rounded-full border border-primary/30 flex items-center justify-center text-xs text-muted-foreground">
              {String.fromCharCode(65 + optionIndex)}
            </div>
            <Input
              value={option}
              onChange={(e) => handleOptionChange(optionIndex, e.target.value)}
              placeholder={`${sm('polls.sortable.option_prefix')} ${optionIndex + 1} *`}
              className={`flex-1 min-w-0 bg-background ${!option.trim() ? 'border-destructive/50' : ''}`}
            />
          </div>
          <div className="flex items-center gap-1 justify-end">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => handleMoveOption(optionIndex, optionIndex - 1)}
              disabled={optionIndex === 0}
              className="h-8 w-8 text-muted-foreground hover:text-primary"
            >
              <ArrowUp className="h-4 w-4" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => handleMoveOption(optionIndex, optionIndex + 1)}
              disabled={optionIndex === question.options.length - 1}
              className="h-8 w-8 text-muted-foreground hover:text-primary"
            >
              <ArrowDown className="h-4 w-4" />
            </Button>
            {question.options.length > 2 && (
              <Button
                variant="ghost"
                size="icon"
                onClick={() => handleRemoveOption(optionIndex)}
                className="h-8 w-8 text-muted-foreground hover:text-destructive"
              >
                <X className="h-4 w-4" />
              </Button>
            )}
          </div>
        </div>
      ))}
      <Button
        variant="ghost"
        size="sm"
        onClick={handleAddOption}
        className="text-primary"
      >
        <Plus className="h-4 w-4 mr-1" />
        {sm('polls.sortable.add_option')}
      </Button>

      {/* Allow Other option toggle */}
      {canHaveOther && (
        <div className="flex items-center gap-2 pt-2 border-t border-border/50 mt-2">
          <Switch
            id={`allow-other-${id}`}
            checked={question.allow_other ?? false}
            onCheckedChange={(checked) => onChange({ ...question, allow_other: checked })}
          />
          <Label htmlFor={`allow-other-${id}`} className="text-sm text-muted-foreground cursor-pointer">
            {t.polls?.allowOther}
          </Label>
        </div>
      )}
    </div>
  );
};

const ScaleFields = ({ question, onChange, sortable }: PollQuestionFieldsProps) => {
  const { language, t } = useLanguage();
  const sm = (key: Parameters<typeof resolveSemanticMessage>[0]['key']) =>
    resolveSemanticMessage({ key, language, translations: t });
  const config = getScaleConfig(question.scale_config);

  const handleScaleConfigChange = (field: keyof ScaleConfig, value: string | number) => {
    const currentConfig = question.scale_config || { min: 0, max: 10, step: 1, display: 'stars' };
    onChange({
      ...question,
      scale_config: { ...currentConfig, [field]: value },
    });
  };

  return (
    <div className={sortable ? "space-y-2 sm:space-y-3" : "space-y-3 pl-4"}>
      <Label className="text-xs text-muted-foreground">
        {sm('polls.sortable.scale_settings')}
      </Label>
      <div className="space-y-1">
        <Label className="text-xs">{t.polls?.scaleDisplay}</Label>
        <Select
          value={config.display}
          onValueChange={(value) => handleScaleConfigChange('display', value)}
        >
          <SelectTrigger className="bg-background">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="stars">{t.polls?.scaleDisplayStars}</SelectItem>
            <SelectItem value="slider">{t.polls?.scaleDisplaySlider}</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <div className={sortable ? "grid grid-cols-3 gap-1.5 sm:gap-2" : "grid grid-cols-3 gap-2"}>
        <div className="space-y-1">
          <Label className="text-xs">{sm('polls.sortable.min_value_label')}</Label>
          <Input
            type="number"
            step="0.1"
            value={config.min}
            onChange={(e) => {
              const parsed = Number.parseFloat(e.target.value);
              handleScaleConfigChange('min', Number.isFinite(parsed) ? parsed : 0);
            }}
            className="bg-background"
          />
        </div>
        <div className="space-y-1">
          <Label className="text-xs">{sm('polls.sortable.max_value_label')}</Label>
          <Input
            type="number"
            step="0.1"
            value={config.max}
            onChange={(e) => {
              const parsed = Number.parseFloat(e.target.value);
              handleScaleConfigChange('max', Number.isFinite(parsed) ? parsed : 10);
            }}
            className="bg-background"
          />
        </div>
        <div className="space-y-1">
          <Label className="text-xs">{sm('polls.sortable.step_label')}</Label>
          <Input
            type="number"
            step="0.1"
            value={config.step}
            onChange={(e) => {
              const parsed = Number.parseFloat(e.target.value);
              handleScaleConfigChange('step', Number.isFinite(parsed) ? parsed : 1);
            }}
            className="bg-background"
          />
        </div>
      </div>
      <div className={sortable ? "grid grid-cols-2 gap-1.5 sm:gap-2" : "grid grid-cols-2 gap-2"}>
        <div className="space-y-1">
          <Label className="text-xs">{sm('polls.sortable.min_label_field')}</Label>
          <Input
            value={config.min_label}
            onChange={(e) => handleScaleConfigChange('min_label', e.target.value)}
            placeholder={sm('polls.sortable.min_label_placeholder')}
            className="bg-background"
          />
        </div>
        <div className="space-y-1">
          <Label className="text-xs">{sm('polls.sortable.max_label_field')}</Label>
          <Input
            value={config.max_label}
            onChange={(e) => handleScaleConfigChange('max_label', e.target.value)}
            placeholder={sm('polls.sortable.max_label_placeholder')}
            className="bg-background"
          />
        </div>
      </div>
    </div>
  );
};

export const PollQuestionFields = (props: PollQuestionFieldsProps) => {
  switch (props.question.question_type) {
    case 'scale':
      return <ScaleFields {...props} />;
    case 'ranking':
    case 'single_choice':
    case 'multiple_choice':
      return <ChoiceFields {...props} />;
    default:
      return null;
  }
};
