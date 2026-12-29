const tg = window.Telegram?.WebApp;
if (tg) {
  tg.ready();
  tg.expand();
}
const initData = tg?.initData ?? '';
const tgUser = tg?.initDataUnsafe?.user;
const userId = tgUser?.id ?? 'dev-user';

const state = {
  course: null,
  progress: null,
  session: null,
};

async function api(path, { method = 'GET', body } = {}) {
  const response = await fetch(path, {
    method,
    headers: {
      'content-type': 'application/json',
      'x-telegram-init-data': initData,
      'x-user-id': String(userId),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!response.ok) throw new Error(`API error: ${response.status}`);
  return response.json();
}

function showScreen(name) {
  for (const screen of ['home', 'lesson', 'progress']) {
    document.getElementById(`screen-${screen}`).classList.toggle('hidden', screen !== name);
  }
  document.getElementById('tab-home').classList.toggle('active', name !== 'progress');
  document.getElementById('tab-progress').classList.toggle('active', name === 'progress');
}

async function loadHome() {
  const [course, me] = await Promise.all([api('/api/course'), api('/api/me')]);
  state.course = course;
  state.progress = me;
  renderCourse();
  showScreen('home');
}

function renderCourse() {
  const container = document.getElementById('course');
  container.replaceChildren();
  const title = document.createElement('h2');
  title.textContent = 'Английский с нуля';
  container.append(title);
  for (const unit of state.course.units) {
    const unitTitle = document.createElement('h3');
    unitTitle.textContent = unit.title;
    container.append(unitTitle);
    const list = document.createElement('div');
    list.className = 'lesson-list';
    for (const lesson of unit.lessons) {
      const result = state.progress.lessons[lesson.id];
      const button = document.createElement('button');
      button.type = 'button';
      button.className = `lesson-item${result?.completed ? ' completed' : ''}`;
      const name = document.createElement('span');
      name.textContent = lesson.title;
      const status = document.createElement('span');
      status.className = 'lesson-status';
      status.textContent = result?.completed
        ? `✓ ${result.bestScore}/${result.total}`
        : `${lesson.exerciseCount} упражнений`;
      button.append(name, status);
      button.addEventListener('click', () => openLesson(lesson.id));
      list.append(button);
    }
    container.append(list);
  }
}

async function openLesson(lessonId) {
  const lesson = await api(`/api/lesson/${lessonId}`);
  state.session = { lesson, index: 0, score: 0, answered: false, picked: [] };
  showScreen('lesson');
  renderExercise();
}

function renderExercise() {
  const { lesson, index } = state.session;
  const exercise = lesson.exercises[index];
  const container = document.getElementById('lesson');
  container.replaceChildren();

  const counter = document.createElement('div');
  counter.className = 'exercise-counter';
  counter.textContent = `Упражнение ${index + 1} из ${lesson.exercises.length}`;
  container.append(counter);

  const progressBar = document.createElement('div');
  progressBar.className = 'progress-bar';
  const progressFill = document.createElement('div');
  progressFill.className = 'progress-fill';
  progressFill.style.width = `${(index / lesson.exercises.length) * 100}%`;
  progressBar.append(progressFill);
  container.append(progressBar);

  const prompt = document.createElement('p');
  prompt.className = 'prompt';
  prompt.textContent = exercise.prompt;
  container.append(prompt);

  if (exercise.type === 'choice') renderChoice(container, exercise);
  if (exercise.type === 'translate') renderTranslate(container);
  if (exercise.type === 'order') renderOrder(container, exercise);
}

function renderChoice(container, exercise) {
  const list = document.createElement('div');
  list.className = 'options';
  exercise.options.forEach((option, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'option';
    button.textContent = option;
    button.addEventListener('click', () => submitAnswer(index));
    list.append(button);
  });
  container.append(list);
}

function renderTranslate(container) {
  const input = document.createElement('input');
  input.type = 'text';
  input.className = 'answer-input';
  input.placeholder = 'Введите перевод…';
  input.autocomplete = 'off';
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'primary';
  button.textContent = 'Проверить';
  button.addEventListener('click', () => submitAnswer(input.value));
  input.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') submitAnswer(input.value);
  });
  container.append(input, button);
  input.focus();
}

function renderOrder(container, exercise) {
  const session = state.session;
  const answerBox = document.createElement('div');
  answerBox.className = 'answer-box';
  if (!session.picked.length) {
    const hint = document.createElement('span');
    hint.className = 'hint';
    hint.textContent = 'Соберите фразу из слов ниже';
    answerBox.append(hint);
  }
  session.picked.forEach((wordIndex, position) => {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'chip picked';
    chip.textContent = exercise.words[wordIndex];
    chip.addEventListener('click', () => {
      session.picked.splice(position, 1);
      renderExercise();
    });
    answerBox.append(chip);
  });
  container.append(answerBox);

  const pool = document.createElement('div');
  pool.className = 'words-pool';
  exercise.words.forEach((word, wordIndex) => {
    if (session.picked.includes(wordIndex)) return;
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'chip';
    chip.textContent = word;
    chip.addEventListener('click', () => {
      session.picked.push(wordIndex);
      renderExercise();
    });
    pool.append(chip);
  });
  container.append(pool);

  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'primary';
  button.textContent = 'Проверить';
  button.disabled = session.picked.length !== exercise.words.length;
  button.addEventListener('click', () => {
    const text = session.picked.map((index) => exercise.words[index]).join(' ');
    submitAnswer(text);
  });
  container.append(button);
}

async function submitAnswer(response) {
  const session = state.session;
  if (session.answered) return;
  session.answered = true;
  const exercise = session.lesson.exercises[session.index];
  try {
    const result = await api('/api/answer', {
      method: 'POST',
      body: { lessonId: session.lesson.id, exerciseId: exercise.id, response },
    });
    if (result.correct) session.score += 1;
    showFeedback(result);
  } catch (error) {
    session.answered = false;
    alert(error.message);
  }
}

function showFeedback(result) {
  const container = document.getElementById('lesson');
  const feedback = document.createElement('div');
  feedback.className = `feedback ${result.correct ? 'correct' : 'wrong'}`;
  const text = document.createElement('div');
  text.textContent = result.correct ? 'Верно! ✓' : `Правильный ответ: ${result.correctAnswer}`;
  feedback.append(text);
  const next = document.createElement('button');
  next.type = 'button';
  next.className = 'primary';
  next.textContent = 'Дальше';
  next.addEventListener('click', nextExercise);
  feedback.append(next);
  container.append(feedback);
}

function nextExercise() {
  const session = state.session;
  session.index += 1;
  session.answered = false;
  session.picked = [];
  if (session.index >= session.lesson.exercises.length) finishLesson();
  else renderExercise();
}

async function finishLesson() {
  const session = state.session;
  const total = session.lesson.exercises.length;
  const score = session.score;
  try {
    await api(`/api/lesson/${session.lesson.id}/complete`, { method: 'POST', body: { score } });
  } catch {
  }
  const passed = score / total >= (state.course?.passRatio ?? 0.6);
  const container = document.getElementById('lesson');
  container.replaceChildren();
  const card = document.createElement('div');
  card.className = 'result-card';
  const title = document.createElement('h2');
  title.textContent = passed ? 'Урок завершён! 🎉' : 'Почти получилось!';
  const info = document.createElement('p');
  info.textContent = `Правильных ответов: ${score} из ${total}`;
  card.append(title, info);
  const retry = document.createElement('button');
  retry.type = 'button';
  retry.className = 'primary';
  retry.textContent = 'Пройти заново';
  retry.addEventListener('click', () => openLesson(session.lesson.id));
  const home = document.createElement('button');
  home.type = 'button';
  home.textContent = 'К урокам';
  home.addEventListener('click', loadHome);
  card.append(retry, home);
  container.append(card);
}

async function showProgress() {
  const [me, course] = await Promise.all([api('/api/me'), api('/api/course')]);
  state.progress = me;
  state.course = course;
  const container = document.getElementById('progress');
  container.replaceChildren();
  const totalLessons = course.units.reduce((sum, unit) => sum + unit.lessons.length, 0);
  const completed = Object.values(me.lessons).filter((item) => item.completed).length;
  const title = document.createElement('h2');
  title.textContent = `Завершено уроков: ${completed} из ${totalLessons}`;
  container.append(title);
  const list = document.createElement('div');
  list.className = 'lesson-list';
  for (const unit of course.units) {
    for (const lesson of unit.lessons) {
      const result = me.lessons[lesson.id];
      const row = document.createElement('div');
      row.className = 'progress-row';
      const name = document.createElement('span');
      name.textContent = lesson.title;
      const status = document.createElement('span');
      status.className = 'lesson-status';
      status.textContent = result ? `${result.completed ? '✓ ' : ''}${result.bestScore}/${result.total}` : '—';
      row.append(name, status);
      list.append(row);
    }
  }
  container.append(list);
  showScreen('progress');
}

document.getElementById('tab-home').addEventListener('click', () => loadHome().catch(showLoadError));
document.getElementById('tab-progress').addEventListener('click', () => showProgress().catch(showLoadError));
if (tgUser?.first_name) {
  document.getElementById('user-name').textContent = tgUser.first_name;
}
loadHome().catch(showLoadError);

function showLoadError(error) {
  document.getElementById('course').textContent = `Ошибка загрузки: ${error.message}`;
  showScreen('home');
}
