
import { ApiError } from "./api-client.js";
import { validateTaskDraft } from "./form-validation.js";

export function messageForError(error) {
  if (!(error instanceof ApiError)) {
    return "Не удалось выполнить операцию.";
  }

  if (error.kind === "timeout") {
    return "Сервер не ответил вовремя. Попробуйте ещё раз.";
  }

  if (error.kind === "network") {
    return "Нет соединения с учебным API. Проверьте, запущен ли npm start.";
  }

  if (error.kind === "invalid-response") {
    return "Сервер вернул ответ неожиданного формата.";
  }

  if (error.kind === "http" && error.status === 404) {
    return "Запись уже отсутствует на сервере. Обновите список.";
  }

  if (error.kind === "http") {
    return error.message || `Сервер вернул ошибку ${error.status}.`;
  }

  return "Не удалось выполнить операцию.";
}

export function createAppController({
  api,
  view,
  validateDraft = validateTaskDraft
} = {}) {
  const apiMethods = [
    "loadInitialData",
    "getTasks",
    "createTask",
    "updateTask",
    "setTaskCompleted",
    "deleteTask",
    "resetDemoData"
  ];

  const viewMethods = [
    "setListState",
    "setTasks",
    "setCategories",
    "setTotal",
    "setFormTask",
    "showFormErrors",
    "setMutationPending",
    "notify"
  ];

  if (
    !api
    || apiMethods.some(method => typeof api[method] !== "function")
  ) {
    throw new TypeError("Передан некорректный API.");
  }

  if (
    !view
    || viewMethods.some(method => typeof view[method] !== "function")
  ) {
    throw new TypeError("Передан некорректный адаптер представления.");
  }

  if (typeof validateDraft !== "function") {
    throw new TypeError("validateDraft должен быть функцией.");
  }

  let tasks = [];
  let categories = null;
  let filters = {};
  let editingId = null;

  let activeController = null;
  let loadNumber = 0;

  function isAborted(error, controller) {
    return (
      controller.signal.aborted
      || error?.name === "AbortError"
      || error?.kind === "aborted"
    );
  }

  async function loadCurrentTasks() {
    if (activeController) {
      activeController.abort();
    }

    const controller = new AbortController();
    activeController = controller;

    const currentLoad = ++loadNumber;

    view.setListState("loading");

    try {
      let result;

      if (categories === null) {
        result = await api.loadInitialData(filters, {
          signal: controller.signal
        });

        if (controller.signal.aborted || currentLoad !== loadNumber) {
          return;
        }

        categories = result.categories;
        view.setCategories(categories);
      } else {
        result = await api.getTasks(filters, {
          signal: controller.signal
        });

        if (controller.signal.aborted || currentLoad !== loadNumber) {
          return;
        }
      }

      tasks = result.tasks;

      view.setTasks(tasks, categories);
      view.setTotal(result.meta?.total ?? tasks.length);

      view.setListState(
        tasks.length === 0 ? "empty" : "ready"
      );
    } catch (error) {
      if (isAborted(error, controller) || currentLoad !== loadNumber) {
        return;
      }

      view.setListState("error", messageForError(error));
      view.notify(messageForError(error), "error");
    } finally {
      if (currentLoad === loadNumber) {
        activeController = null;
      }
    }
  }

  async function performMutation(operation, successMessage) {
    view.setMutationPending(true);

    try {
      await operation();

      view.notify(successMessage, "success");

      await loadCurrentTasks();

      return true;
    } catch (error) {
      view.notify(messageForError(error), "error");
      return false;
    } finally {
      view.setMutationPending(false);
    }
  }

  async function start(initialFilters = {}) {
    filters = { ...initialFilters };
    await loadCurrentTasks();
  }

  async function applyFilters(newFilters = {}) {
    filters = { ...newFilters };
    await loadCurrentTasks();
  }

  async function refresh() {
    await loadCurrentTasks();
  }

  async function submit(draft) {
    const result = validateDraft(draft, categories ?? []);

    view.showFormErrors(result.errors ?? {});

  if (
    !result.valid
    || Object.keys(result.errors ?? {}).length > 0
  ) {
    return;
  }

    const value = result.value;

    if (editingId !== null) {
      const id = editingId;

      const success = await performMutation(
        () => api.updateTask(id, value),
        "Изменения задачи сохранены."
      );

      if (success) {
        cancelEdit();
      }
    } else {
      const success = await performMutation(
        () => api.createTask(value),
        "Задача успешно создана."
      );

      if (success) {
        view.setFormTask(null);
        view.showFormErrors({});
      }
    }
  }

  function beginEdit(id) {
    const task = tasks.find(
      item => String(item.id) === String(id)
    );

    if (!task) {
      view.notify("Задача не найдена.", "error");
      return;
    }

    editingId = task.id;

    view.setFormTask(task);
    view.showFormErrors({});
  }

  function cancelEdit() {
    editingId = null;

    view.setFormTask(null);
    view.showFormErrors({});
  }

  async function toggleTask(id) {
    const task = tasks.find(
      item => String(item.id) === String(id)
    );

    if (!task) {
      view.notify("Задача не найдена.", "error");
      return;
    }

    await performMutation(
      () => api.setTaskCompleted(id, !task.completed),
      task.completed
        ? "Задача возвращена в работу."
        : "Задача отмечена как выполненная."
    );
  }

  async function deleteTask(id) {
    const success = await performMutation(
      () => api.deleteTask(id),
      "Задача успешно удалена."
    );

    if (success && String(editingId) === String(id)) {
      cancelEdit();
    }
  }

  async function resetData() {
    await performMutation(
      async () => {
        await api.resetDemoData();
        cancelEdit();
      },
      "Исходные данные успешно восстановлены."
    );
  }

  function destroy() {
    if (activeController) {
      activeController.abort();
      activeController = null;
    }

    loadNumber++;
  }

  return {
    start,
    applyFilters,
    refresh,
    submit,
    beginEdit,
    cancelEdit,
    toggleTask,
    deleteTask,
    resetData,
    destroy
  };
}
