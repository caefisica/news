-- The last second a call accepts applications, in epoch seconds. NULL when the
-- source gives none.
ALTER TABLE articles ADD COLUMN deadline INTEGER;

CREATE INDEX idx_articles_deadline ON articles (deadline) WHERE deadline IS NOT NULL;

DROP VIEW visible_articles;

CREATE VIEW visible_articles AS
SELECT
  a.id, a.source_id, a.title, a.link, a.description, a.author, a.image, a.published_at, a.label,
  a.deadline,
  s.name AS source_name, s.category, s.language
FROM articles a
JOIN sources s ON a.source_id = s.id
WHERE s.enabled = 1 AND a.label IS NOT 'skip';

-- ICTP: categories 2l131 (activities in Trieste) and 2l132 (activities elsewhere).
-- SBF: categories 456 (admissions), 458, 459 and 461 (openings and announcements).
INSERT OR IGNORE INTO sources (name, url, kind, category, language) VALUES
  ('INSPIRE',    'https://inspirehep.net/api/jobs?rank=PHD', 'inspire', 'becas', 'en'),
  ('ICTP',       'https://indico.ictp.it/export/categ/2l131-2l132.json', 'indico', 'ciencia', 'en'),
  ('SBF Brasil', 'https://www.sbfisica.org.br/v1/sbf/wp-json/wp/v2/posts?categories=456,458,459,461', 'sbf', 'becas', 'pt');

-- Its feed mixes sponsored posts, quizzes and podcasts with the news.
UPDATE sources SET parser = 'physicsworld' WHERE url = 'https://physicsworld.com/feed/';

UPDATE articles SET label = 'skip'
WHERE source_id = (SELECT id FROM sources WHERE url = 'https://physicsworld.com/feed/')
  AND (title LIKE '%quiz%' OR title LIKE '%puzzle%' OR title LIKE '%podcast%');
