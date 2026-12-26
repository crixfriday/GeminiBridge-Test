(() => {
  'use strict';
  const STORAGE_KEY = 'focus_board_tasks_v1';
  const elements = {
    form: document.getElementById('task-form'),
    inputGroup: document.getElementById('input-group'),
    input: document.getElementById('task-input'),
    feedback: document.getElementById('input-feedback'),
    filterButtons: Array.from(document.querySelectorAll('.filter-btn')),
    countAll: document.getElementById('count-all'),
    countActive: document.getElementById('count-active'),
    countCompleted: document.getElementById('count-completed'),
    taskList: document.getElementById('task-list'),
    emptyState: document.getElementById('empty-state'),
    emptyTitle: document.getElementById('empty-title'),
    emptyDescription: document.getElementById('empty-description'),
    footerSummary: document.getElementById('footer-summary'),
    clearCompletedBtn: document.getElementById('clear-completed-btn'),
    srStatus: document.getElementById('sr-status')
  };
  let tasks = loadTasks();
  let currentFilter = 'all';
  let recentlyAddedId = null;

  function generateId() {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
    return 'task-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 9);
  }

  function loadTasks() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed
        .filter((item) => item && typeof item.title === 'string' && item.title.trim().length > 0)
        .map((item) => ({
          id: typeof item.id === 'string' && item.id ? item.id : generateId(),
          title: item.title.trim(),
          completed: Boolean(item.completed),
          createdAt: typeof item.createdAt === 'number' ? item.createdAt : Date.now()
        }));
    } catch {
      return [];
    }
  }

  function saveTasks() {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
    } catch {
      showFeedback('Could not save tasks. Check your browser storage settings.');
    }
  }

  function announce(message) {
    elements.srStatus.textContent = '';
    window.requestAnimationFrame(() => { elements.srStatus.textContent = message; });
  }

  function showFeedback(message) {
    elements.feedback.textContent = message;
    elements.inputGroup.classList.remove('has-error');
    void elements.inputGroup.offsetWidth;
    elements.inputGroup.classList.add('has-error');
  }

  function clearFeedback() {
    if (elements.feedback.textContent) elements.feedback.textContent = '';
    elements.inputGroup.classList.remove('has-error');
  }

  function getFilteredTasks() {
    if (currentFilter === 'active') return tasks.filter((task) => !task.completed);
    if (currentFilter === 'completed') return tasks.filter((task) => task.completed);
    return tasks;
  }

  function createTaskElement(task) {
    const item = document.createElement('li');
    item.className = 'task-item';
    item.dataset.id = task.id;
    if (task.completed) item.classList.add('is-completed');
    if (task.id === recentlyAddedId) item.classList.add('is-entering');

    const label = document.createElement('label');
    label.className = 'task-label';
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.className = 'task-checkbox';
    checkbox.checked = task.completed;
    checkbox.setAttribute('aria-label', task.completed ? 'Mark "' + task.title + '" as active' : 'Mark "' + task.title + '" as completed');

    const checkboxUi = document.createElement('span');
    checkboxUi.className = 'checkbox-ui';
    checkboxUi.setAttribute('aria-hidden', 'true');
    checkboxUi.innerHTML = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M3.2 8.4l3 3.1 6.6-6.8"></path></svg>';

    const text = document.createElement('span');
    text.className = 'task-text';
    text.textContent = task.title;
    label.append(checkbox, checkboxUi, text);

    const deleteBtn = document.createElement('button');
    deleteBtn.type = 'button';
    deleteBtn.className = 'delete-btn';
    deleteBtn.setAttribute('aria-label', 'Delete "' + task.title + '"');
    deleteBtn.innerHTML = '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5.5 5.5l9 9M14.5 5.5l-9 9"></path></svg>';
    item.append(label, deleteBtn);
    return item;
  }

  function updateEmptyState(filteredCount, totalCount) {
    if (filteredCount > 0) {
      elements.emptyState.hidden = true;
      return;
    }
    elements.emptyState.hidden = false;
    if (totalCount === 0) {
      elements.emptyTitle.textContent = 'Your board is clear';
      elements.emptyDescription.textContent = 'Add a task above to start focusing on what matters.';
    } else if (currentFilter === 'active') {
      elements.emptyTitle.textContent = 'All caught up';
      elements.emptyDescription.textContent = 'Every task on your board is completed. Nice work.';
    } else if (currentFilter === 'completed') {
      elements.emptyTitle.textContent = 'No completed tasks yet';
      elements.emptyDescription.textContent = 'Check off a task when you finish it and it will appear here.';
    }
  }

  function updateCountsAndFooter() {
    const totalCount = tasks.length;
    const completedCount = tasks.filter((task) => task.completed).length;
    const activeCount = totalCount - completedCount;
    elements.countAll.textContent = String(totalCount);
    elements.countActive.textContent = String(activeCount);
    elements.countCompleted.textContent = String(completedCount);
    if (totalCount === 0) elements.footerSummary.textContent = 'No tasks yet';
    else if (activeCount === 0) elements.footerSummary.textContent = 'All tasks completed';
    else elements.footerSummary.textContent = activeCount + ' active ' + (activeCount === 1 ? 'task' : 'tasks') + ' left';
    elements.clearCompletedBtn.disabled = completedCount === 0;
  }

  function updateFilterButtons() {
    elements.filterButtons.forEach((button) => {
      const selected = button.dataset.filter === currentFilter;
      button.classList.toggle('is-active', selected);
      button.setAttribute('aria-pressed', String(selected));
    });
  }

  function render() {
    const filteredTasks = getFilteredTasks();
    const fragment = document.createDocumentFragment();
    filteredTasks.forEach((task) => fragment.appendChild(createTaskElement(task)));
    elements.taskList.replaceChildren(fragment);
    updateEmptyState(filteredTasks.length, tasks.length);
    updateCountsAndFooter();
    updateFilterButtons();
    recentlyAddedId = null;
  }

  function addTask(rawTitle) {
    const title = rawTitle.trim();
    if (!title) {
      showFeedback('Please enter a task before adding.');
      elements.input.focus();
      return;
    }
    clearFeedback();
    const newTask = { id: generateId(), title, completed: false, createdAt: Date.now() };
    tasks.unshift(newTask);
    recentlyAddedId = newTask.id;
    if (currentFilter === 'completed') currentFilter = 'all';
    saveTasks();
    render();
    elements.input.value = '';
    elements.input.focus();
    announce('Added task: ' + newTask.title);
  }

  function toggleTask(taskId) {
    const task = tasks.find((item) => item.id === taskId);
    if (!task) return;
    task.completed = !task.completed;
    saveTasks();
    render();
    announce(task.completed ? 'Marked "' + task.title + '" as completed.' : 'Marked "' + task.title + '" as active.');
  }

  function deleteTask(taskId, itemElement) {
    const taskIndex = tasks.findIndex((item) => item.id === taskId);
    if (taskIndex === -1) return;
    const removed = tasks.splice(taskIndex, 1)[0];
    saveTasks();
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (itemElement && !reduceMotion) {
      itemElement.classList.add('is-removing');
      window.setTimeout(render, 170);
    } else render();
    announce('Deleted task: ' + removed.title);
  }

  function clearCompletedTasks() {
    const completedCount = tasks.filter((task) => task.completed).length;
    if (completedCount === 0) return;
    tasks = tasks.filter((task) => !task.completed);
    saveTasks();
    render();
    announce('Cleared ' + completedCount + ' completed ' + (completedCount === 1 ? 'task.' : 'tasks.'));
  }

  elements.form.addEventListener('submit', (event) => {
    event.preventDefault();
    addTask(elements.input.value);
  });
  elements.input.addEventListener('input', clearFeedback);
  elements.filterButtons.forEach((button) => {
    button.addEventListener('click', () => {
      const nextFilter = button.dataset.filter;
      if (!nextFilter || nextFilter === currentFilter) return;
      currentFilter = nextFilter;
      render();
    });
  });
  elements.taskList.addEventListener('change', (event) => {
    const checkbox = event.target.closest('.task-checkbox');
    if (!checkbox) return;
    const item = checkbox.closest('.task-item');
    if (item && item.dataset.id) toggleTask(item.dataset.id);
  });
  elements.taskList.addEventListener('click', (event) => {
    const deleteBtn = event.target.closest('.delete-btn');
    if (!deleteBtn) return;
    const item = deleteBtn.closest('.task-item');
    if (item && item.dataset.id && !item.classList.contains('is-removing')) deleteTask(item.dataset.id, item);
  });
  elements.clearCompletedBtn.addEventListener('click', clearCompletedTasks);
  window.addEventListener('storage', (event) => {
    if (event.key === STORAGE_KEY) {
      tasks = loadTasks();
      render();
    }
  });
  render();
})();