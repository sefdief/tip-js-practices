import { readFileSync } from 'node:fs';
import { buildListTasksQuery, buildUpdateTaskQuery, taskColumns } from './query-builders.js';

const seedStatements = readFileSync(new URL('../sql/02_seed.sql', import.meta.url), 'utf8')
  .split(/;\s*(?:\n|$)/)
  .map(statement => statement.trim())
  .filter(Boolean);

export function createPostgresStore(pool) {
  if (!pool || typeof pool.query !== 'function') throw new TypeError('Требуется пул PostgreSQL.');

  return {
    async ping() {
      const result = await pool.query('SELECT 1 AS ok');
      return result.rows[0]?.ok === 1;
    },

    async listCategories() {
      const result = await pool.query('SELECT id, name FROM public.categories ORDER BY id');
      return result.rows;
    },

    async listTasks(filters) {
      const result = await pool.query(buildListTasksQuery(filters));
      return result.rows;
    },

    async getTask(id) {
      const sql = `SELECT ${taskColumns} FROM public.tasks WHERE id = $1`;
      const { rows } = await pool.query(sql, [id]);
      return rows[0] ?? null;
    },

    async createTask({ title, priority, categoryId }) {
      const sql = `INSERT INTO public.tasks (title, priority, category_id)
        VALUES ($1, $2, $3) RETURNING ${taskColumns}`;
      const { rows } = await pool.query(sql, [title, priority, categoryId]);
      return rows[0];
    },

    async updateTask(id, changes) {
      const { rows } = await pool.query(buildUpdateTaskQuery(id, changes));
      return rows[0] ?? null;
    },

    async deleteTask(id) {
      const result = await pool.query('DELETE FROM public.tasks WHERE id = $1', [id]);
      return result.rowCount === 1;
    },

    async reset() {
      const client = await pool.connect();
      let connectionError;
      try {
        await client.query('BEGIN');
        await client.query('LOCK TABLE public.tasks, public.categories IN SHARE ROW EXCLUSIVE MODE');
        await client.query('DELETE FROM public.tasks');
        await client.query('DELETE FROM public.categories');
        for (const sql of seedStatements) await client.query(sql);
        await client.query('COMMIT');
        return { reset: true, total: 12 };
      } catch (error) {
        try {
          await client.query('ROLLBACK');
        } catch (rollbackError) {
          connectionError = rollbackError;
        }
        throw error;
      } finally {
        client.release(connectionError);
      }
    },
  };
}
