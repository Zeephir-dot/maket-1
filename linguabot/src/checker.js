export function normalizeText(value) {
  return String(value ?? '')
    .toLowerCase()
    .replace(/[.,!?;:…]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function checkExercise(exercise, response) {
  if (exercise.type === 'choice') {
    const correctAnswer = exercise.options[exercise.answer];
    const correct = typeof response === 'number'
      ? response === exercise.answer
      : normalizeText(response) === normalizeText(correctAnswer);
    return { correct, correctAnswer };
  }
  if (exercise.type === 'translate') {
    const given = normalizeText(response);
    const correct = exercise.answers.some((variant) => normalizeText(variant) === given);
    return { correct, correctAnswer: exercise.answers[0] };
  }
  if (exercise.type === 'order') {
    const correct = normalizeText(response) === normalizeText(exercise.answer);
    return { correct, correctAnswer: exercise.answer };
  }
  throw new Error(`Unknown exercise type: ${exercise.type}`);
}
