-- Q1
SELECT t.id, t.title, t.completed, t.priority, t.category_id, c.name AS category_name
FROM public.tasks AS t
JOIN public.categories AS c ON c.id = t.category_id
ORDER BY t.id;

-- Q2
SELECT id, title, completed, priority, category_id
FROM public.tasks
WHERE NOT completed AND priority = 'high' AND category_id = 2
ORDER BY id;

-- Q3
SELECT id, title
FROM public.tasks
WHERE title ILIKE '%ПРОВЕР%'
ORDER BY id;

-- Q4
SELECT c.id, c.name, count(t.id) AS total
FROM public.categories AS c
LEFT JOIN public.tasks AS t ON t.category_id = c.id
GROUP BY c.id, c.name
ORDER BY c.id;

-- Q5
SELECT c.id, c.name,
       count(t.id) FILTER (WHERE t.completed) AS completed,
       count(t.id) FILTER (WHERE NOT t.completed) AS pending
FROM public.categories AS c
LEFT JOIN public.tasks AS t ON t.category_id = c.id
GROUP BY c.id, c.name
ORDER BY c.id;

-- Q6
SELECT c.id, c.name, count(t.id) AS total
FROM public.categories AS c
JOIN public.tasks AS t ON t.category_id = c.id
GROUP BY c.id, c.name
HAVING count(t.id) >= 4
ORDER BY c.id;

-- Q7
SELECT id, title, completed, priority, category_id AS "categoryId"
FROM public.tasks
WHERE id = 4;

-- КР4, задание 2
SELECT id, title, completed, priority, created_at
FROM public.tasks
WHERE NOT completed AND priority = 'high'
ORDER BY created_at DESC, id;
