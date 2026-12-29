import assert from 'node:assert/strict';
import test from 'node:test';
import { findLesson, getCourse, listLessons, publicLesson, validateCourse } from '../src/course.js';

test('содержание курса проходит валидацию', () => {
  assert.deepEqual(validateCourse(getCourse()), []);
});

test('listLessons отдаёт юниты с уроками', () => {
  const units = listLessons(getCourse());
  assert.equal(units.length, 2);
  const greetings = units[0].lessons.find((lesson) => lesson.id === 'greetings');
  assert.equal(greetings.exerciseCount, 5);
});

test('findLesson находит урок по id', () => {
  const found = findLesson(getCourse(), 'tobe');
  assert.equal(found.unit.id, 'basics');
  assert.equal(found.lesson.title, 'Глагол to be');
  assert.equal(findLesson(getCourse(), 'missing'), null);
});

test('publicLesson не отдаёт правильные ответы', () => {
  const { lesson } = findLesson(getCourse(), 'greetings');
  const pub = publicLesson(lesson);
  assert.equal(pub.exercises.length, lesson.exercises.length);
  for (const exercise of pub.exercises) {
    assert.equal('answer' in exercise, false);
    assert.equal('answers' in exercise, false);
  }
  const choice = pub.exercises.find((exercise) => exercise.type === 'choice');
  assert.ok(Array.isArray(choice.options));
});
