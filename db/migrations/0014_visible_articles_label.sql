-- The reader sees each article's label, so a call or a policy stands out from its source's category.
DROP VIEW visible_articles;

CREATE VIEW visible_articles AS
SELECT
  a.id, a.source_id, a.title, a.link, a.description, a.author, a.image, a.published_at, a.label,
  s.name AS source_name, s.category, s.language
FROM articles a
JOIN sources s ON a.source_id = s.id
WHERE s.enabled = 1 AND a.label IS NOT 'skip';
