import assert from 'node:assert/strict';
import test from 'node:test';
import { checkExercise, normalizeText } from '../src/checker.js';

const choice = { type: 'choice', options: ['Hello', 'Goodbye'], answer: 0 };
const translate = { type: 'translate', answers: ['I am a student', "I'm a student"] };
const order = { type: 'order', words: ['is', 'She', 'a', 'teacher'], answer: 'She is a teacher' };

test('normalizeText приводит регистр, пробелы и пунктуацию', () => {
  assert.equal(normalizeText('  Tea, please! '), 'tea please');
  assert.equal(normalizeText('Hello   how\nare you'), 'hello how are you');
});

test('choice проверяет индекс варианта', () => {
  assert.deepEqual(checkExercise(choice, 0), { correct: true, correctAnswer: 'Hello' });
  assert.deepEqual(checkExercise(choice, 1), { correct: false, correctAnswer: 'Hello' });
});

test('choice принимает текст варианта', () => {
  assert.equal(checkExercise(choice, 'hello').correct, true);
  assert.equal(checkExercise(choice, 'Goodbye').correct, false);
});

test('translate принимает все варианты ответов и любой регистр', () => {
  assert.equal(checkExercise(translate, 'I am a student').correct, true);
  assert.equal(checkExercise(translate, "i'm a student").correct, true);
  assert.equal(checkExercise(translate, 'You are a student').correct, false);
});

test('order игнорирует регистр и точку в конце', () => {
  assert.equal(checkExercise(order, 'she is a teacher.').correct, true);
  assert.equal(checkExercise(order, 'She a is teacher').correct, false);
});

test('неизвестный тип упражнения бросает ошибку', () => {
  assert.throws(() => checkExercise({ type: 'quiz' }, 'x'), /Unknown exercise type/);
});
