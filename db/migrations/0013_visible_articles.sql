-- Only feeds have a parser. Instagram and OpenAlex sources build their articles directly.
UPDATE sources SET parser = NULL WHERE kind != 'feed';

-- What a reader sees: articles of enabled sources that the classifier did not hide.
-- The web app reads articles only through this view.
CREATE VIEW visible_articles AS
SELECT
  a.id, a.source_id, a.title, a.link, a.description, a.author, a.image, a.published_at,
  s.name AS source_name, s.category, s.language
FROM articles a
JOIN sources s ON a.source_id = s.id
WHERE s.enabled = 1 AND a.label IS NOT 'skip';
