
import { ApiError } from "./api-client.js";

const ALLOWED_PRIORITIES = new Set(["low", "medium", "high"]);
const ALLOWED_FILTERS = new Set(["completed", "priority", "categoryId", "q"]);

function invalidResponse(message) {
  return new ApiError(message, { kind: "invalid-response" });
}

function isPositiveSafeInteger(value) {
  return Number.isSafeInteger(value) && value > 0;
}

export function isTask(value) {
  return Boolean(
    value
    && typeof value === "object"
    && isPositiveSafeInteger(value.id)
    && typeof value.title === "string"
    && value.title.trim().length >= 1
    && value.title.trim().length <= 100
    && typeof value.completed === "boolean"
    && ALLOWED_PRIORITIES.has(value.priority)
    && isPositiveSafeInteger(value.categoryId)
  );
}

export function isCategory(value) {
  return Boolean(
    value
    && typeof value === "object"
    && isPositiveSafeInteger(value.id)
    && typeof value.name === "string"
    && value.name.trim().length >= 1
    && value.name.trim().length <= 100
  );
}

function validateTaskResponse(payload) {
  if (!payload || !isTask(payload.data)) {
    throw invalidResponse("Некорректный ответ API: задача.");
  }

  return payload.data;
}

function validateTasksResponse(payload) {
  if (
    !payload
    || typeof payload !== "object"
    || !Array.isArray(payload.data)
    || !payload.data.every(isTask)
  ) {
    throw invalidResponse("Некорректный ответ API: список задач.");
  }

  if (
    !payload.meta
    || typeof payload.meta !== "object"
    || !Number.isSafeInteger(payload.meta.total)
    || payload.meta.total < 0
  ) {
    throw invalidResponse("Некорректные метаданные задач.");
  }

  return {
    tasks: payload.data,
    meta: payload.meta
  };
}

function validateCategoriesResponse(payload) {
  if (
    !payload
    || !Array.isArray(payload.data)
    || !payload.data.every(isCategory)
  ) {
    throw invalidResponse("Некорректный ответ API: список категорий.");
  }

  return payload.data;
}

function normalizeFilters(filters = {}) {
  if (
    !filters
    || typeof filters !== "object"
    || Array.isArray(filters)
  ) {
    throw new TypeError("Фильтры должны быть объектом.");
  }

  const query = {};

  for (const [key, value] of Object.entries(filters)) {
    if (!ALLOWED_FILTERS.has(key)) {
      throw new TypeError(`Неизвестный фильтр: ${key}`);
    }

    if (value === undefined || value === null || value === "") {
      continue;
    }

    if (key === "completed" && typeof value !== "boolean") {
      throw new TypeError("completed должен быть boolean.");
    }

    if (key === "priority" && !ALLOWED_PRIORITIES.has(value)) {
      throw new TypeError("Некорректный приоритет.");
    }

    if (key === "categoryId" && !isPositiveSafeInteger(value)) {
      throw new TypeError("categoryId должен быть положительным целым числом.");
    }

    if (key === "q") {
      if (typeof value !== "string") {
        throw new TypeError("q должен быть строкой.");
      }

      const normalized = value.trim();

      if (normalized.length > 100) {
        throw new TypeError("Поисковый запрос не должен превышать 100 символов.");
      }

      if (normalized) {
        query.q = normalized;
      }

      continue;
    }

    query[key] = value;
  }

  return query;
}

function validateId(id) {
  if (!isPositiveSafeInteger(id)) {
    throw new TypeError("id должен быть положительным целым числом.");
  }
}

function validateDraft(draft) {
  if (!draft || typeof draft !== "object" || Array.isArray(draft)) {
    throw new TypeError("Данные задачи должны быть объектом.");
  }

  if (
    typeof draft.title !== "string"
    || draft.title.trim().length < 1
    || draft.title.trim().length > 100
  ) {
    throw new TypeError("Название задачи должно содержать от 1 до 100 символов.");
  }

  if (!ALLOWED_PRIORITIES.has(draft.priority)) {
    throw new TypeError("Некорректный приоритет задачи.");
  }

  if (!isPositiveSafeInteger(draft.categoryId)) {
    throw new TypeError("categoryId должен быть положительным целым числом.");
  }

  return {
    title: draft.title.trim(),
    priority: draft.priority,
    categoryId: draft.categoryId
  };
}

export function createTaskApi(client) {
  if (!client || typeof client.requestJson !== "function") {
    throw new TypeError("client должен предоставлять requestJson.");
  }

  async function getTasks(filters = {}, { signal } = {}) {
    const query = normalizeFilters(filters);

    const payload = await client.requestJson("/tasks", {
      query,
      signal
    });

    return validateTasksResponse(payload);
  }

  async function getCategories({ signal } = {}) {
    const payload = await client.requestJson("/categories", {
      signal
    });

    return validateCategoriesResponse(payload);
  }

  async function loadInitialData(filters = {}, { signal } = {}) {
    const [tasksResult, categories] = await Promise.all([
      getTasks(filters, { signal }),
      getCategories({ signal })
    ]);

    return {
      tasks: tasksResult.tasks,
      categories,
      meta: tasksResult.meta
    };
  }

  async function getTaskById(id, { signal } = {}) {
    validateId(id);

    const payload = await client.requestJson(`/tasks/${id}`, {
      signal
    });

    const task = validateTaskResponse(payload);

    if (task.id !== id) {
      throw invalidResponse("ID задачи в ответе не совпадает с запрошенным.");
    }

    return task;
  }

  async function createTask(draft, { signal } = {}) {
    if (!draft || typeof draft !== "object" || Array.isArray(draft)) {
      throw new TypeError("Данные задачи должны быть объектом.");
    }

    const payload = await client.requestJson("/tasks", {
      method: "POST",
      body: draft,
      signal
    });

    return validateTaskResponse(payload);
  }

  async function updateTask(id, changes, { signal } = {}) {
    validateId(id);

    if (!changes || typeof changes !== "object" || Array.isArray(changes)) {
      throw new TypeError("Изменения должны быть объектом.");
    }

    const allowedFields = ["title", "completed", "priority", "categoryId"];
    const body = {};

    for (const [key, value] of Object.entries(changes)) {
      if (!allowedFields.includes(key)) {
        throw new TypeError(`Недопустимое поле: ${key}`);
      }

      body[key] = value;
    }

    if (Object.keys(body).length === 0) {
      throw new TypeError("Необходимо указать хотя бы одно изменение.");
    }

    if ("title" in body) {
      if (
        typeof body.title !== "string"
        || body.title.trim().length < 1
        || body.title.trim().length > 100
      ) {
        throw new TypeError("Некорректное название задачи.");
      }

      body.title = body.title.trim();
    }

    if ("completed" in body && typeof body.completed !== "boolean") {
      throw new TypeError("completed должен быть boolean.");
    }

    if ("priority" in body && !ALLOWED_PRIORITIES.has(body.priority)) {
      throw new TypeError("Некорректный приоритет.");
    }

    if ("categoryId" in body && !isPositiveSafeInteger(body.categoryId)) {
      throw new TypeError("Некорректный categoryId.");
    }

    const payload = await client.requestJson(`/tasks/${id}`, {
      method: "PATCH",
      body,
      signal
    });

    const task = validateTaskResponse(payload);

    if (task.id !== id) {
      throw invalidResponse("ID задачи в ответе не совпадает с запрошенным.");
    }

    return task;
  }

  async function setTaskCompleted(id, value, { signal } = {}) {
    validateId(id);

    if (typeof value !== "boolean") {
      throw new TypeError("value должен быть boolean.");
    }

    return updateTask(id, { completed: value }, { signal });
  }

  async function deleteTask(id, { signal } = {}) {
    validateId(id);

    const payload = await client.requestJson(`/tasks/${id}`, {
      method: "DELETE",
      signal
    });

    if (payload !== null) {
      throw invalidResponse("Ожидался пустой ответ (null) после удаления задачи.");
    }

    return null;
  }

  async function resetDemoData({ signal } = {}) {
    const payload = await client.requestJson("/debug/reset", {
      method: "POST",
      signal
    });

    if (
      !payload
      || typeof payload !== "object"
      || payload.data?.reset !== true
      || payload.data?.total !== 12
    ) {
      throw invalidResponse("Некорректный ответ при сбросе демо-данных.");
    }

    return payload.data;
  }

  return {
    getTasks,
    getTaskById,
    getCategories,
    loadInitialData,
    createTask,
    updateTask,
    setTaskCompleted,
    deleteTask,
    resetDemoData
  };
}
