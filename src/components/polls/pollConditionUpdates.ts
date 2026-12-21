import type { PollFormData } from '@/types/poll';

// Each condition may refer to a temporary editor ID or the UUID of an existing question.
export const getPollConditionUpdates = (data: PollFormData, displayOrderToUuid: Record<number, string>) => {
  const questions = [
    ...data.sections.flatMap((section, sectionIndex) =>
      section.questions.map((question, index) => ({ question, editorId: `section-${sectionIndex}-q-${index}` })),
    ),
    ...data.questions.map((question, index) => ({ question, editorId: `general-q-${index}` })),
  ];
  const ids = new Map<string, string>();
  questions.forEach(({ question, editorId }, order) => {
    const id = displayOrderToUuid[order];
    if (!id) return;
    ids.set(editorId, id);
    if (question.id) ids.set(question.id, id);
  });

  return questions.flatMap(({ question, editorId }) => {
    if (!question.condition?.question_id) return [];
    const sourceId = ids.get(question.condition.question_id);
    const id = ids.get(editorId);
    if (!sourceId || !id) return [];
    return [{ id, condition: { ...question.condition, question_id: sourceId } }];
  });
};
