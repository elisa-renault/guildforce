import { RankingInput } from './RankingInput';
import type { GuildPollQuestion, ResponseValue } from '@/types/poll';


import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Slider } from '@/components/ui/slider';
import { StarRating } from '@/components/ui/star-rating';
import { Textarea } from '@/components/ui/textarea';
import { useLanguage } from '@/contexts/LanguageContext';
import { clampScaleValue, formatScaleValue, getScaleConfig, roundToStep } from '@/lib/pollScale';
import { OTHER_OPTION_VALUE } from '@/types/poll';

interface PollAnswerFieldProps {
  question: GuildPollQuestion;
  response?: ResponseValue;
  otherText?: string;
  onChange: (value: ResponseValue) => void;
  onOtherChange: (text: string) => void;
  readOnly?: boolean;
  preview?: boolean;
}

const SingleChoiceField = ({
  question, response, otherText = '', onChange, onOtherChange, readOnly, preview,
}: PollAnswerFieldProps) => {
  const { t } = useLanguage();
  const selected = response?.type === 'single_choice' ? response.value : '';
  const fieldId = preview ? 'preview-' + question.id : question.id;
  const labelClass = preview ? 'cursor-pointer text-foreground' : 'cursor-pointer text-sm text-foreground';

  return (
    <div className="space-y-2 pl-5">
      <RadioGroup
        value={selected}
        onValueChange={(value) => onChange({ type: 'single_choice', value })}
        disabled={readOnly}
        className="space-y-2"
      >
        {question.options.map((option, optionIndex) => (
          <div key={optionIndex} className="flex items-center gap-3">
            <RadioGroupItem
              value={option}
              id={`${fieldId}-${optionIndex}`}
              className="border-primary/50"
            />
            <Label
              htmlFor={`${fieldId}-${optionIndex}`}
              className={labelClass}
            >
              {option}
            </Label>
          </div>
        ))}
        {/* "Other" option */}
        {question.allow_other && (
          <div className="space-y-2">
            <div className="flex items-center gap-3">
              <RadioGroupItem
                value={OTHER_OPTION_VALUE}
                id={`${fieldId}-other`}
                className="border-primary/50"
              />
              <Label
                htmlFor={`${fieldId}-other`}
                className={labelClass}
              >
                {t.polls?.otherSpecify}
              </Label>
            </div>
            {selected === OTHER_OPTION_VALUE && (
              <Input
                value={otherText}
                onChange={(e) => onOtherChange(e.target.value)}
                placeholder={t.polls?.otherPlaceholder}
                className="ml-7 max-w-sm bg-background"
                maxLength={100}
                disabled={readOnly}
              />
            )}
          </div>
        )}
      </RadioGroup>
    </div>
  );
};

const MultipleChoiceField = ({
  question, response, otherText = '', onChange, onOtherChange, readOnly, preview,
}: PollAnswerFieldProps) => {
  const { t } = useLanguage();
  const currentValues = response?.type === 'multiple_choice' ? response.values : [];
  const fieldId = preview ? 'preview-' + question.id : question.id;
  const labelClass = preview ? 'cursor-pointer text-foreground' : 'cursor-pointer text-sm text-foreground';

  return (
    <div className="space-y-2 pl-5">
      {question.options.map((option, optionIndex) => {
        return (
          <div key={optionIndex} className="flex items-center gap-3">
            <Checkbox
              id={`${fieldId}-${optionIndex}`}
              checked={currentValues.includes(option)}
              disabled={readOnly}
              onCheckedChange={(checked) => {
                const newValues = checked
                  ? [...currentValues, option]
                  : currentValues.filter((v) => v !== option);
                onChange({ type: 'multiple_choice', values: newValues });
              }}
            />
            <Label
              htmlFor={`${fieldId}-${optionIndex}`}
              className={labelClass}
            >
              {option}
            </Label>
          </div>
        );
      })}
      {/* "Other" option */}
      {question.allow_other && (
        <div className="space-y-2">
          <div className="flex items-center gap-3">
            <Checkbox
              id={`${fieldId}-other`}
              checked={currentValues.includes(OTHER_OPTION_VALUE)}
              disabled={readOnly}
              onCheckedChange={(checked) => {
                const newValues = checked
                  ? [...currentValues, OTHER_OPTION_VALUE]
                  : currentValues.filter((v) => v !== OTHER_OPTION_VALUE);
                onChange({ type: 'multiple_choice', values: newValues });
              }}
            />
            <Label
              htmlFor={`${fieldId}-other`}
              className={labelClass}
            >
              {t.polls?.otherSpecify}
            </Label>
          </div>
          {currentValues.includes(OTHER_OPTION_VALUE) && (
            <Input
              value={otherText}
              onChange={(e) => onOtherChange(e.target.value)}
              placeholder={t.polls?.otherPlaceholder}
              className="ml-7 max-w-sm bg-background"
              maxLength={100}
              disabled={readOnly}
            />
          )}
        </div>
      )}
    </div>
  );
};

const ScaleField = ({ question, response, onChange, readOnly, preview }: PollAnswerFieldProps) => {
  const numberClass = preview ? 'text-lg font-semibold text-primary' : 'text-base font-medium text-primary';
  const scaleConfig = getScaleConfig(question.scale_config);
  const responseValue = response?.type === 'scale' ? response.value : scaleConfig.min;
  const clampedValue = clampScaleValue(responseValue, scaleConfig.min, scaleConfig.max);
  const roundedValue = roundToStep(clampedValue, scaleConfig.step, scaleConfig.min);
  const formattedValue = formatScaleValue(roundedValue, scaleConfig.step);
  const formattedMax = formatScaleValue(scaleConfig.max, scaleConfig.step);
  const maxStars = Math.max(1, Math.round(scaleConfig.max - scaleConfig.min));
  const starValue = clampScaleValue(roundedValue - scaleConfig.min, 0, maxStars);
  const allowHalf = scaleConfig.step <= 0.5;

  return (
    <div className={preview ? "pl-5 space-y-3" : "space-y-2 pl-5"}>
      {scaleConfig.min_label || scaleConfig.max_label ? (
        <div className="flex items-center justify-center gap-4 text-sm text-muted-foreground">
          {scaleConfig.min_label && <span>{scaleConfig.min_label}</span>}
          <span>-</span>
          {scaleConfig.max_label && <span>{scaleConfig.max_label}</span>}
        </div>
      ) : null}
      <div className="flex flex-col items-center gap-2">
        {scaleConfig.display === 'stars' ? (
          <StarRating
            value={starValue}
            onChange={(value) => {
              const next = clampScaleValue(
                roundToStep(scaleConfig.min + value, scaleConfig.step, scaleConfig.min),
                scaleConfig.min,
                scaleConfig.max
              );
              onChange({ type: 'scale', value: next });
            }}
            max={maxStars}
            allowHalf={allowHalf}
            size={preview ? "md" : "lg"}
            disabled={readOnly}
          />
        ) : (
          <div className="w-full max-w-md">
            <Slider
              min={scaleConfig.min}
              max={scaleConfig.max}
              step={scaleConfig.step}
              value={[roundedValue]}
              disabled={readOnly}
              onValueChange={([value]) => {
                const next = clampScaleValue(
                  roundToStep(value, scaleConfig.step, scaleConfig.min),
                  scaleConfig.min,
                  scaleConfig.max
                );
                onChange({ type: 'scale', value: next });
              }}
            />
          </div>
        )}
        <div className="text-center">
          <span className={numberClass}>
            {formattedValue}
          </span>
          <span className="text-muted-foreground"> / {formattedMax}</span>
        </div>
      </div>
    </div>
  );
};

const RatingField = ({ response, onChange, readOnly, preview }: PollAnswerFieldProps) => {
  const rating = response?.type === 'rating' ? response.value : 0;
  const numberClass = preview ? 'text-lg font-semibold text-primary' : 'text-base font-medium text-primary';
  return (
    <div className={preview ? "pl-5 space-y-3" : "space-y-2 pl-5"}>
      <div className="flex flex-col items-center gap-2">
        <StarRating
          value={rating}
          onChange={(value) => onChange({ type: 'rating', value })}
          max={5}
          allowHalf={true}
          size="lg"
          disabled={readOnly}
        />
        <div className="text-center">
          <span className={numberClass}>
            {rating}
          </span>
          <span className="text-muted-foreground"> / 5</span>
        </div>
      </div>
    </div>
  );
};

const RankingField = ({ question, response, onChange, readOnly, preview }: PollAnswerFieldProps) => {
  const { t } = useLanguage();
  return (
    <div className="pl-5">
      {preview && <p className="text-sm text-muted-foreground mb-2">{t.polls?.dragToRank}</p>}
      <RankingInput
        items={response?.type === 'ranking' ? response.values : (preview ? [] : question.options)}
        onChange={(values) => onChange({ type: 'ranking', values })}
        readOnly={readOnly}
      />
    </div>
  );
};

export const PollAnswerField = (props: PollAnswerFieldProps) => {
  const { t } = useLanguage();
  const { question, response, onChange, readOnly } = props;
  const type = question.question_type;
  switch (type) {
    case 'single_choice':
      return <SingleChoiceField {...props} />;
    case 'multiple_choice':
      return <MultipleChoiceField {...props} />;
    case 'scale':
      return <ScaleField {...props} />;
    case 'text':
      return (
        <Textarea
          value={response?.type === 'text' ? response.value : ''}
          onChange={(e) => onChange({ type: 'text', value: e.target.value })}
          placeholder={t.polls?.textResponsePlaceholder}
          className="bg-background resize-none"
          rows={3}
          disabled={readOnly}
        />
      );
    case 'rating':
      return <RatingField {...props} />;
    case 'date':
    case 'time':
    case 'datetime':
      return (
        <Input
          type={type === 'datetime' ? 'datetime-local' : type}
          value={response?.type === type ? response.value : ''}
          onChange={(e) => onChange({ type, value: e.target.value })}
          className="bg-background max-w-xs"
          disabled={readOnly}
        />
      );
    case 'ranking':
      return <RankingField {...props} />;
  }
};
