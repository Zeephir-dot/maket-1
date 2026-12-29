import { enCourse } from './content/en.js';

export function getCourse() {
  return enCourse;
}

export function listLessons(course) {
  return course.units.map((unit) => ({
    id: unit.id,
    title: unit.title,
    lessons: unit.lessons.map((lesson) => ({
      id: lesson.id,
      title: lesson.title,
      exerciseCount: lesson.exercises.length,
    })),
  }));
}

export function findLesson(course, lessonId) {
  for (const unit of course.units) {
    const lesson = unit.lessons.find((item) => item.id === lessonId);
    if (lesson) return { unit, lesson };
  }
  return null;
}

export function publicLesson(lesson) {
  return {
    id: lesson.id,
    title: lesson.title,
    exercises: lesson.exercises.map((exercise) => {
      const { answer, answers, ...pub } = exercise;
      return pub;
    }),
  };
}

export function validateCourse(course) {
  const errors = [];
  const lessonIds = new Set();
  for (const unit of course.units) {
    if (!unit.id || !unit.title) errors.push('Unit must have id and title');
    for (const lesson of unit.lessons) {
      if (lessonIds.has(lesson.id)) errors.push(`Duplicate lesson id: ${lesson.id}`);
      lessonIds.add(lesson.id);
      if (!lesson.exercises.length) errors.push(`Lesson ${lesson.id} has no exercises`);
      const exerciseIds = new Set();
      for (const exercise of lesson.exercises) {
        if (exerciseIds.has(exercise.id)) {
          errors.push(`Duplicate exercise id ${exercise.id} in lesson ${lesson.id}`);
        }
        exerciseIds.add(exercise.id);
        if (exercise.type === 'choice') {
          if (!Array.isArray(exercise.options) || exercise.options.length < 2) {
            errors.push(`Exercise ${exercise.id}: choice needs at least 2 options`);
          }
          if (typeof exercise.answer !== 'number' || !exercise.options?.[exercise.answer]) {
            errors.push(`Exercise ${exercise.id}: answer must be a valid option index`);
          }
        } else if (exercise.type === 'translate') {
          if (!Array.isArray(exercise.answers) || !exercise.answers.length) {
            errors.push(`Exercise ${exercise.id}: translate needs answers`);
          }
        } else if (exercise.type === 'order') {
          if (!exercise.answer || !Array.isArray(exercise.words) || !exercise.words.length) {
            errors.push(`Exercise ${exercise.id}: order needs answer and words`);
          }
        } else {
          errors.push(`Exercise ${exercise.id}: unknown type ${exercise.type}`);
        }
      }
    }
  }
  return errors;
}
