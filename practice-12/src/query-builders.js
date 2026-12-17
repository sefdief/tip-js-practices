export const taskColumns = 'id, title, completed, priority, category_id AS "categoryId"';

const updateColumns = new Map([
  ['title', 'title'],
  ['completed', 'completed'],
  ['priority', 'priority'],
  ['categoryId', 'category_id'],
]);

export function escapeLikePattern(value) {
  return value.replace(/[\\%_]/g, '\\$&');
}

export function buildListTasksQuery({
  completed = null, priority = null, categoryId = null, q = '',
} = {}) {
  const conditions = [];
  const values = [];

  for (const [column, value] of [
    ['completed', completed],
    ['priority', priority],
    ['category_id', categoryId],
  ]) {
    if (value === null) continue;
    values.push(value);
    conditions.push(`${column} = $${values.length}`);
  }
  if (q) {
    values.push(`%${escapeLikePattern(q)}%`);
    conditions.push(`title ILIKE $${values.length} ESCAPE '\\'`);
  }

  const where = conditions.length ? ` WHERE ${conditions.join(' AND ')}` : '';
  return { text: `SELECT ${taskColumns} FROM public.tasks${where} ORDER BY id`, values };
}

export function buildUpdateTaskQuery(id, changes) {
  const fields = Object.keys(changes);
  if (!fields.length || fields.some(field => !updateColumns.has(field))) {
    throw new TypeError('Нужны разрешённые поля для изменения задачи.');
  }

  const assignments = [];
  const values = [];
  for (const [field, column] of updateColumns) {
    if (!Object.hasOwn(changes, field)) continue;
    values.push(changes[field]);
    assignments.push(`${column} = $${values.length}`);
  }
  values.push(id);
  return {
    text: `UPDATE public.tasks SET ${assignments.join(', ')} WHERE id = $${values.length} RETURNING ${taskColumns}`,
    values,
  };
}
