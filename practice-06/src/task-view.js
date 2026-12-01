const PRIORITY_LABELS = Object.freeze({
  low: "Низкий",
  medium: "Средний",
  high: "Высокий",
});

export function createTaskElement(task, category) {
  const li = document.createElement("li");
  li.className = "task-card";
  li.dataset.taskId = task.id;

  // Название задачи
  const title = document.createElement("h3");
  title.className = "task-title";
  title.textContent = task.title;

  // Статус задачи
  const status = document.createElement("p");
  status.className = "task-status";
  status.textContent = task.completed
    ? "Выполнена"
    : "Не выполнена";

  // Приоритет
  const priority = document.createElement("p");
  priority.className = "task-priority";
  priority.textContent = PRIORITY_LABELS[task.priority] || "Не указан";

  // Категория
  const categoryElement = document.createElement("p");
  categoryElement.className = "task-category";
  categoryElement.textContent = category?.name || "Без категории";

  // Контейнер кнопок
  const actions = document.createElement("div");
  actions.className = "task-actions";

  // Кнопка изменения статуса
  const toggleButton = document.createElement("button");
  toggleButton.type = "button";
  toggleButton.dataset.action = "toggle";

  const toggleLabel = document.createElement("span");
  toggleLabel.className = "action-label";
  toggleLabel.textContent = task.completed ? "Вернуть в работу" : "Выполнить";

  toggleButton.append(toggleLabel);

  // Кнопка редактирования
  const editButton = document.createElement("button");
  editButton.type = "button";
  editButton.dataset.action = "edit";

  const editLabel = document.createElement("span");
  editLabel.className = "action-label";
  editLabel.textContent = "Изменить";

  editButton.append(editLabel);

  // Кнопка удаления
  const deleteButton = document.createElement("button");
  deleteButton.type = "button";
  deleteButton.dataset.action = "delete";

  const deleteLabel = document.createElement("span");
  deleteLabel.className = "action-label";
  deleteLabel.textContent = "Удалить";

  deleteButton.append(deleteLabel);

  actions.append(toggleButton, editButton, deleteButton);

  li.append(
    title,
    status,
    priority,
    categoryElement,
    actions
  );

  return li;
}

export function renderTaskList(list, tasks, categories) {
  const categoryMap = new Map(
    categories.map(category => [
      Number(category.id),
      category
    ])
  );

  const elements = tasks.map(task => {
    const category = categoryMap.get(Number(task.categoryId));

    return createTaskElement(task, category);
  });

  list.replaceChildren(...elements);
}