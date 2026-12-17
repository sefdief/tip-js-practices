SELECT t.id, t.title, c.name AS category_name
FROM public.tasks AS t
JOIN public.categories AS c ON c.id = t.category_id
WHERE t.title ILIKE '%API%'
ORDER BY t.id;
