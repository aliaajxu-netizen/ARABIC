(() => {
  'use strict';

  const lesson = window.MADRASATI_LESSON;
  if (!lesson || !Array.isArray(lesson.questions) || !lesson.questions.length) {
    document.body.innerHTML = '<p style="padding:20px;direction:rtl">تعذر تحميل بيانات التدريب.</p>';
    return;
  }

  const questions = lesson.questions;
  const STORAGE_KEY = lesson.storageKey;
  const MASTERY = {
    proficient: 'متمكن من السؤال',
    review: 'أحتاج إلى مراجعة الموضوع',
    notReady: 'غير متمكن'
  };

  const refs = {
    homeView: document.getElementById('home-view'),
    trainingView: document.getElementById('training-view'),
    resultView: document.getElementById('result-view'),
    questionTotal: document.getElementById('question-total'),
    startTraining: document.getElementById('start-training'),
    continueTraining: document.getElementById('continue-training'),
    newAttempt: document.getElementById('new-attempt'),
    questionsList: document.getElementById('questions-list'),
    questionNav: document.getElementById('question-nav'),
    progressLabel: document.getElementById('progress-label'),
    progressDetail: document.getElementById('progress-detail'),
    progressBar: document.getElementById('progress-bar'),
    previousQuestion: document.getElementById('previous-question'),
    nextQuestion: document.getElementById('next-question'),
    finishTraining: document.getElementById('finish-training'),
    themeToggle: document.getElementById('theme-toggle'),
    resultThemeToggle: document.getElementById('result-theme-toggle'),
    backHome: document.getElementById('back-home'),
    brandHome: document.getElementById('brand-home'),
    resultBrandHome: document.getElementById('result-brand-home'),
    resultHome: document.getElementById('result-home'),
    returnToTraining: document.getElementById('return-to-training'),
    resultNewAttempt: document.getElementById('result-new-attempt'),
    resultSummary: document.getElementById('result-summary'),
    masterySummary: document.getElementById('mastery-summary'),
    unevaluatedList: document.getElementById('unevaluated-list'),
    modal: document.getElementById('confirmation-modal'),
    confirmNewAttempt: document.getElementById('confirm-new-attempt'),
    cancelNewAttempt: document.getElementById('cancel-new-attempt')
  };

  let modalReturnFocus = null;
  let state = normalizeState(readState());

  function defaultState() {
    return {
      started: false,
      activeId: questions[0].id,
      openIds: { [questions[0].id]: true },
      responses: {},
      theme: 'light'
    };
  }

  function readState() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : defaultState();
    } catch (error) {
      return defaultState();
    }
  }

  function normalizeState(candidate) {
    const initial = defaultState();
    const data = candidate && typeof candidate === 'object' ? candidate : initial;
    const allowedIds = new Set(questions.map((question) => question.id));
    const responses = {};

    if (data.responses && typeof data.responses === 'object') {
      Object.entries(data.responses).forEach(([id, response]) => {
        if (!allowedIds.has(id) || !response || typeof response !== 'object') return;
        const score = [0, 5, 10].includes(response.score) ? response.score : null;
        const mastery = Object.prototype.hasOwnProperty.call(MASTERY, response.mastery) ? response.mastery : null;
        responses[id] = {
          answer: typeof response.answer === 'string' ? response.answer : '',
          modelShown: Boolean(response.modelShown),
          score,
          mastery
        };
      });
    }

    const openIds = {};
    if (data.openIds && typeof data.openIds === 'object') {
      Object.entries(data.openIds).forEach(([id, isOpen]) => {
        if (allowedIds.has(id) && isOpen) openIds[id] = true;
      });
    }

    const activeId = allowedIds.has(data.activeId) ? data.activeId : questions[0].id;
    if (!Object.keys(openIds).length) openIds[activeId] = true;

    return {
      started: Boolean(data.started),
      activeId,
      openIds,
      responses,
      theme: data.theme === 'dark' ? 'dark' : 'light'
    };
  }

  function saveState() {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (error) {
      // The interface remains usable even if browser storage is unavailable.
    }
  }

  function getResponse(id) {
    if (!state.responses[id]) {
      state.responses[id] = { answer: '', modelShown: false, score: null, mastery: null };
    }
    return state.responses[id];
  }

  function hasSavedProgress() {
    if (!state.started) return false;
    return true;
  }

  function arNumber(value) {
    return new Intl.NumberFormat('ar-IQ', { useGrouping: false }).format(value);
  }

  function escapeHtml(value) {
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  function activeIndex() {
    const index = questions.findIndex((question) => question.id === state.activeId);
    return index >= 0 ? index : 0;
  }

  function sourcePreview(question) {
    const text = question.question || question.context || question.quranVerse || '';
    return text.replace(/\s+/g, ' ').trim();
  }

  function statusLabel(response) {
    if (response.score !== null) return 'تم التقييم';
    if (response.modelShown) return 'تم عرض الجواب النموذجي';
    if (response.answer.trim()) return 'تمت الإجابة';
    return 'لم تتم الإجابة';
  }

  function masteryBadgeLabel(mastery) {
    if (mastery === 'proficient') return 'متمكن';
    if (mastery === 'review') return 'يحتاج مراجعة';
    if (mastery === 'notReady') return 'غير متمكن';
    return '';
  }

  function scoreLabel(score) {
    return score === 0 ? '0 درجة' : `${score} درجات`;
  }

  function setTheme(theme) {
    state.theme = theme === 'dark' ? 'dark' : 'light';
    document.documentElement.dataset.theme = state.theme;
    document.documentElement.style.colorScheme = state.theme;
    saveState();
    updateThemeLabels();
  }

  function updateThemeLabels() {
    const label = state.theme === 'light' ? 'الوضع الداكن' : 'الوضع الفاتح';
    refs.themeToggle.textContent = label;
    refs.resultThemeToggle.textContent = label;
  }

  function setView(view) {
    refs.homeView.hidden = view !== 'home';
    refs.trainingView.hidden = view !== 'training';
    refs.resultView.hidden = view !== 'result';

    if (view === 'home') renderHome();
    if (view === 'training') renderTraining();
    if (view === 'result') renderResult();

    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  function renderHome() {
    refs.questionTotal.textContent = `عدد الأسئلة: ${arNumber(questions.length)}`;
    const saved = hasSavedProgress();
    refs.continueTraining.hidden = !saved;
    refs.newAttempt.hidden = !saved;
    refs.startTraining.textContent = saved ? 'ابدأ التدريب' : 'ابدأ التدريب';
    updateThemeLabels();
  }

  function renderTraining(options = {}) {
    const index = activeIndex();
    const answered = questions.filter((question) => getResponse(question.id).answer.trim()).length;
    refs.progressLabel.textContent = `السؤال ${arNumber(index + 1)} من ${arNumber(questions.length)}`;
    refs.progressDetail.textContent = `تمت الإجابة عن ${arNumber(answered)} من ${arNumber(questions.length)}`;
    refs.progressBar.style.width = `${Math.round(((index + 1) / questions.length) * 100)}%`;

    refs.questionNav.innerHTML = questions.map((question, questionIndex) => {
      const response = getResponse(question.id);
      const classes = [
        'nav-button',
        question.id === state.activeId ? 'is-active' : '',
        response.answer.trim() || response.modelShown || response.score !== null || response.mastery ? 'is-complete' : ''
      ].filter(Boolean).join(' ');
      return `<button class="${classes}" type="button" data-nav-question="${question.id}" aria-label="السؤال ${arNumber(questionIndex + 1)}">${arNumber(questionIndex + 1)}</button>`;
    }).join('');

    refs.questionsList.innerHTML = questions.map((question, questionIndex) => renderQuestionCard(question, questionIndex)).join('');
    refs.previousQuestion.disabled = index === 0;
    refs.nextQuestion.disabled = index === questions.length - 1;
    updateThemeLabels();

    if (options.scrollToActive) {
      window.requestAnimationFrame(() => {
        const activeCard = refs.questionsList.querySelector(`[data-question-id="${state.activeId}"]`);
        if (activeCard) activeCard.scrollIntoView({ block: 'start', behavior: 'smooth' });
      });
    }
  }

  function renderQuestionCard(question, questionIndex) {
    const response = getResponse(question.id);
    const isOpen = Boolean(state.openIds[question.id]);
    const preview = escapeHtml(sourcePreview(question));
    const scoreSelected = response.score !== null;
    const status = statusLabel(response);
    const masteryBadge = masteryBadgeLabel(response.mastery);
    const headerStatus = [
      `<span class="status-badge">${escapeHtml(status)}</span>`,
      masteryBadge ? `<span class="mastery-badge">${escapeHtml(masteryBadge)}</span>` : ''
    ].join('');

    let body = '';
    if (isOpen) {
      const years = question.years ? `<span class="year-badge question-years">${escapeHtml(question.years)}</span>` : '';
      const context = question.context ? `<p class="source-context">${escapeHtml(question.context)}</p>` : '';
      const quranVerse = question.quranVerse ? `<p class="quran-verse">${escapeHtml(question.quranVerse)}</p>` : '';
      const questionPrompt = `<p class="question-prompt">${escapeHtml(question.question)}</p>`;
      const answerLocked = response.modelShown ? 'disabled' : '';
      const revealLabel = response.modelShown ? 'تم عرض الجواب النموذجي' : 'تمت الإجابة — أظهر الجواب النموذجي';
      const model = response.modelShown ? renderModelAnswer(question, response) : '';
      body = `
        <div class="card-content" id="${question.id}-content">
          <div class="card-content-inner">
            ${years}
            ${context}
            ${quranVerse}
            ${questionPrompt}
            <label class="answer-label" for="answer-${question.id}">جوابك</label>
            <textarea id="answer-${question.id}" class="student-answer" data-answer-input="${question.id}" rows="5" placeholder="اكتب جوابك هنا..." ${answerLocked}>${escapeHtml(response.answer)}</textarea>
            <div class="reveal-row">
              <button class="button button-primary" data-reveal-answer="${question.id}" type="button" ${response.answer.trim() && !response.modelShown ? '' : 'disabled'}>${revealLabel}</button>
            </div>
            ${model}
          </div>
        </div>`;
    }

    return `
      <article class="question-card ${isOpen ? 'is-open' : ''}" data-question-id="${question.id}">
        <button class="card-head" type="button" data-toggle-card="${question.id}" aria-expanded="${isOpen}" aria-controls="${question.id}-content">
          <span class="question-number">${arNumber(questionIndex + 1)}</span>
          <span class="card-head-copy">
            <span class="card-head-title"><strong>السؤال ${arNumber(questionIndex + 1)}</strong>${question.years ? `<span class="year-badge">${escapeHtml(question.years)}</span>` : ''}</span>
            <span class="card-preview">${preview}</span>
          </span>
          <span class="card-head-status">${headerStatus}<span class="card-chevron" aria-hidden="true">⌄</span></span>
        </button>
        ${body}
      </article>`;
  }

  function renderModelAnswer(question, response) {
    const scores = [0, 5, 10].map((score) => {
      const selected = response.score === score ? 'is-selected' : '';
      return `<button class="score-button ${selected}" data-score="${score}" data-question-score="${question.id}" type="button">${scoreLabel(score)}</button>`;
    }).join('');

    const mastery = Object.entries(MASTERY).map(([value, label]) => {
      const selected = response.mastery === value ? 'is-selected' : '';
      return `<button class="mastery-button ${selected}" data-mastery="${value}" data-question-mastery="${question.id}" type="button">${escapeHtml(label)}</button>`;
    }).join('');

    return `
      <section class="model-answer" aria-label="الجواب النموذجي">
        <h3>الجواب النموذجي من المصدر</h3>
        <p class="model-answer-text">${escapeHtml(question.modelAnswer)}</p>
      </section>
      <section class="self-assessment" aria-label="التقييم الذاتي">
        <h3>قيّم جوابك يا بطل</h3>
        <p class="assessment-copy">اختر الدرجة التي تراها مناسبة بعد مقارنة جوابك بالجواب النموذجي.</p>
        <div class="score-actions">${scores}</div>
      </section>
      <section class="mastery-selector" aria-label="مستوى التمكن">
        <h3>مستوى تمكنك من هذا السؤال</h3>
        <div class="mastery-actions">${mastery}</div>
      </section>`;
  }

  function calculateSummary() {
    let answered = 0;
    let modelShown = 0;
    let evaluated = 0;
    let totalScore = 0;
    let proficient = 0;
    let review = 0;
    let notReady = 0;
    const unevaluated = [];

    questions.forEach((question, index) => {
      const response = getResponse(question.id);
      if (response.answer.trim()) answered += 1;
      if (response.modelShown) modelShown += 1;
      if (response.score !== null) {
        evaluated += 1;
        totalScore += response.score;
      } else {
        unevaluated.push({ question, index });
      }
      if (response.mastery === 'proficient') proficient += 1;
      if (response.mastery === 'review') review += 1;
      if (response.mastery === 'notReady') notReady += 1;
    });

    const maxScore = questions.length * 10;
    const percentage = maxScore ? (totalScore / maxScore) * 100 : 0;
    return { answered, modelShown, evaluated, totalScore, maxScore, percentage, proficient, review, notReady, unevaluated };
  }

  function summaryItem(label, value) {
    return `<div class="summary-item"><span>${escapeHtml(label)}</span><strong>${escapeHtml(value)}</strong></div>`;
  }

  function renderResult() {
    const summary = calculateSummary();
    refs.resultSummary.innerHTML = [
      summaryItem('عدد الأسئلة الكلي', arNumber(questions.length)),
      summaryItem('عدد الأسئلة التي تمت الإجابة عنها', arNumber(summary.answered)),
      summaryItem('عدد الأسئلة التي ظهر جوابها النموذجي', arNumber(summary.modelShown)),
      summaryItem('عدد الأسئلة التي قيّمها الطالب', arNumber(summary.evaluated)),
      summaryItem('مجموع التقييم الذاتي', `${summary.totalScore} من ${summary.maxScore}`),
      summaryItem('الدرجة القصوى', String(summary.maxScore)),
      summaryItem('النسبة المئوية', `${summary.percentage.toFixed(1)}%`)
    ].join('');

    refs.masterySummary.innerHTML = [
      summaryItem('متمكن من السؤال', arNumber(summary.proficient)),
      summaryItem('أحتاج إلى مراجعة الموضوع', arNumber(summary.review)),
      summaryItem('غير متمكن', arNumber(summary.notReady))
    ].join('');

    refs.unevaluatedList.innerHTML = summary.unevaluated.length
      ? summary.unevaluated.map(({ question, index }) => `<button class="unevaluated-button" type="button" data-open-from-result="${question.id}">السؤال ${arNumber(index + 1)}</button>`).join('')
      : '<p class="unevaluated-empty">لا توجد أسئلة غير مقيمة.</p>';

    updateThemeLabels();
  }

  function openQuestion(questionId, scrollToActive) {
    if (!questions.some((question) => question.id === questionId)) return;
    state.activeId = questionId;
    state.openIds[questionId] = true;
    state.started = true;
    saveState();
    setView('training');
    if (scrollToActive) renderTraining({ scrollToActive: true });
  }

  function startTraining() {
    state.started = true;
    if (!state.activeId) state.activeId = questions[0].id;
    if (!Object.keys(state.openIds).length) state.openIds[state.activeId] = true;
    saveState();
    setView('training');
  }

  function goRelative(direction) {
    const nextIndex = Math.min(questions.length - 1, Math.max(0, activeIndex() + direction));
    const nextId = questions[nextIndex].id;
    if (nextId === state.activeId) return;
    state.activeId = nextId;
    state.openIds[nextId] = true;
    saveState();
    renderTraining({ scrollToActive: true });
  }

  function showNewAttemptModal(trigger) {
    modalReturnFocus = trigger || document.activeElement;
    refs.modal.hidden = false;
    refs.modal.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    window.requestAnimationFrame(() => refs.confirmNewAttempt.focus());
  }

  function hideNewAttemptModal() {
    refs.modal.hidden = true;
    refs.modal.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
    if (modalReturnFocus && typeof modalReturnFocus.focus === 'function') modalReturnFocus.focus();
    modalReturnFocus = null;
  }

  function beginNewAttempt() {
    const savedTheme = state.theme;
    state = {
      started: true,
      activeId: questions[0].id,
      openIds: { [questions[0].id]: true },
      responses: {},
      theme: savedTheme
    };
    saveState();
    hideNewAttemptModal();
    setView('training');
  }

  refs.startTraining.addEventListener('click', startTraining);
  refs.continueTraining.addEventListener('click', startTraining);
  refs.newAttempt.addEventListener('click', (event) => showNewAttemptModal(event.currentTarget));
  refs.resultNewAttempt.addEventListener('click', (event) => showNewAttemptModal(event.currentTarget));
  refs.confirmNewAttempt.addEventListener('click', beginNewAttempt);
  refs.cancelNewAttempt.addEventListener('click', hideNewAttemptModal);
  refs.modal.addEventListener('click', (event) => {
    if (event.target.matches('[data-close-modal]')) hideNewAttemptModal();
  });

  refs.themeToggle.addEventListener('click', () => setTheme(state.theme === 'light' ? 'dark' : 'light'));
  refs.resultThemeToggle.addEventListener('click', () => setTheme(state.theme === 'light' ? 'dark' : 'light'));

  [refs.backHome, refs.brandHome, refs.resultBrandHome, refs.resultHome].forEach((element) => {
    element.addEventListener('click', (event) => {
      event.preventDefault();
      setView('home');
    });
  });

  refs.previousQuestion.addEventListener('click', () => goRelative(-1));
  refs.nextQuestion.addEventListener('click', () => goRelative(1));
  refs.finishTraining.addEventListener('click', () => setView('result'));
  refs.returnToTraining.addEventListener('click', () => setView('training'));

  refs.questionNav.addEventListener('click', (event) => {
    const button = event.target.closest('[data-nav-question]');
    if (!button) return;
    openQuestion(button.dataset.navQuestion, true);
  });

  refs.questionsList.addEventListener('input', (event) => {
    const textarea = event.target.closest('[data-answer-input]');
    if (!textarea) return;
    const response = getResponse(textarea.dataset.answerInput);
    response.answer = textarea.value;
    state.started = true;
    saveState();
    const card = textarea.closest('.question-card');
    const revealButton = card ? card.querySelector('[data-reveal-answer]') : null;
    if (revealButton && !response.modelShown) revealButton.disabled = !textarea.value.trim();
  });

  refs.questionsList.addEventListener('click', (event) => {
    const cardToggle = event.target.closest('[data-toggle-card]');
    if (cardToggle) {
      const questionId = cardToggle.dataset.toggleCard;
      state.openIds[questionId] = !state.openIds[questionId];
      if (state.openIds[questionId]) state.activeId = questionId;
      saveState();
      renderTraining();
      return;
    }

    const revealButton = event.target.closest('[data-reveal-answer]');
    if (revealButton) {
      const questionId = revealButton.dataset.revealAnswer;
      const response = getResponse(questionId);
      if (!response.answer.trim() || response.modelShown) return;
      response.modelShown = true;
      state.activeId = questionId;
      state.openIds[questionId] = true;
      state.started = true;
      saveState();
      renderTraining();
      return;
    }

    const scoreButton = event.target.closest('[data-question-score]');
    if (scoreButton) {
      const questionId = scoreButton.dataset.questionScore;
      const response = getResponse(questionId);
      if (!response.modelShown) return;
      response.score = Number(scoreButton.dataset.score);
      saveState();
      renderTraining();
      return;
    }

    const masteryButton = event.target.closest('[data-question-mastery]');
    if (masteryButton) {
      const questionId = masteryButton.dataset.questionMastery;
      const response = getResponse(questionId);
      if (!response.modelShown) return;
      response.mastery = masteryButton.dataset.mastery;
      saveState();
      renderTraining();
    }
  });

  refs.unevaluatedList.addEventListener('click', (event) => {
    const button = event.target.closest('[data-open-from-result]');
    if (!button) return;
    openQuestion(button.dataset.openFromResult, true);
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !refs.modal.hidden) hideNewAttemptModal();
  });

  document.documentElement.dataset.theme = state.theme;
  document.documentElement.style.colorScheme = state.theme;
  renderHome();
})();
