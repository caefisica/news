-- The yearly programmes abroad, whose list is in this repository, and the
-- quantum physics positions of Quantiki.
INSERT OR IGNORE INTO sources (name, url, kind, parser, category, language) VALUES
  ('Programas anuales', 'https://github.com/caefisica/news/blob/master/packages/feeds/src/kinds/programs/list.ts', 'programs', NULL, 'becas', 'es'),
  ('Quantiki',          'https://www.quantiki.org/rss.xml', 'feed', 'quantiki', 'ciencia', 'en');
