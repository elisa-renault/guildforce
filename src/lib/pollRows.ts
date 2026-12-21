import type { Tables } from '@/integrations/supabase/types';
import type {
  ConditionOperator,
  GuildPollQuestion,
  GuildPollResponse,
  QuestionCondition,
  ResponseValue,
  ScaleConfig,
} from '@/types/poll';

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isStringList = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((item) => typeof item === 'string');

const operators: ReadonlySet<string> = new Set<ConditionOperator>([
  'equals', 'not_equals', 'contains', 'not_contains',
  'greater_than', 'less_than', 'greater_equals', 'less_equals',
]);

const isCondition = (value: unknown): value is QuestionCondition =>
  isRecord(value) && typeof value.question_id === 'string' &&
  typeof value.operator === 'string' && operators.has(value.operator) && isStringList(value.values);

const isScale = (value: unknown): value is ScaleConfig =>
  isRecord(value) && typeof value.min === 'number' && typeof value.max === 'number' &&
  typeof value.step === 'number' &&
  (value.display === undefined || value.display === 'stars' || value.display === 'slider') &&
  (value.min_label === undefined || typeof value.min_label === 'string') &&
  (value.max_label === undefined || typeof value.max_label === 'string');

// Invalid settings must not be silently erased when a poll is reopened for editing.
const readSetting = <T>(value: unknown, check: (input: unknown) => input is T, field: string): T | null => {
  if (value == null) return null;
  if (!check(value)) throw new Error(`Invalid poll question ${field}.`);
  return value;
};

export const readPollQuestion = (row: Tables<'guild_poll_questions'>): GuildPollQuestion => ({
  ...row,
  options: readSetting(row.options, isStringList, 'options') ?? [],
  condition: readSetting(row.condition, isCondition, 'condition'),
  scale_config: readSetting(row.scale_config, isScale, 'scale'),
  allow_other: row.allow_other ?? false,
});

const isResponseValue = (answer: unknown): answer is ResponseValue => {
  if (!isRecord(answer)) return false;
  switch (answer.type) {
    case 'single_choice':
      return typeof answer.value === 'string' && (answer.other_text === undefined || typeof answer.other_text === 'string');
    case 'multiple_choice':
      return isStringList(answer.values) && (answer.other_text === undefined || typeof answer.other_text === 'string');
    case 'ranking':
      return isStringList(answer.values);
    case 'rating':
    case 'scale':
      return typeof answer.value === 'number';
    case 'text':
    case 'date':
    case 'time':
    case 'datetime':
      return typeof answer.value === 'string';
    default:
      return false;
  }
};

export const readPollResponses = (rows: Tables<'guild_poll_responses'>[]): GuildPollResponse[] =>
  rows.filter((row): row is GuildPollResponse => isResponseValue(row.response_value));
