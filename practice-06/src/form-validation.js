const ALLOWED_PRIORITIES = new Set(["low", "medium", "high"]);

// Возвращает { valid, value, errors }.
export function validateTaskDraft(draft, categories) {
  const errors = {};

  const title = typeof draft.title === "string"
    ? draft.title.trim()
    : "";

  const priority = draft.priority;
  const categoryId = Number(draft.categoryId);

  // Проверка названия
  if (title.length < 1 || title.length > 100) {
    errors.title = "Название должно содержать от 1 до 100 символов";
  }

  // Проверка приоритета
  if (!ALLOWED_PRIORITIES.has(priority)) {
    errors.priority = "Некорректный приоритет";
  }

  // Проверка категории
  const categoryExists =
    Number.isSafeInteger(categoryId) &&
    categoryId > 0 &&
    Array.isArray(categories) &&
    categories.some(category => Number(category.id) === categoryId);

  if (!categoryExists) {
    errors.categoryId = "Выберите существующую категорию";
  }

  return {
    valid: Object.keys(errors).length === 0,
    value: {
      title,
      priority,
      categoryId
    },
    errors
  };
}