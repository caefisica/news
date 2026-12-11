INSERT OR IGNORE INTO sources (name, url, parser, category, language) VALUES
  ('ProCiencia',    'https://www.gob.pe/busquedas.rss?contenido[]=noticias&institucion[]=prociencia&sheet=1&sort_by=recent', 'gobpe',     'becas',   'es'),
  ('APS Physics',   'https://feeds.aps.org/rss/recent/physics.xml', 'aps',       'ciencia', 'en'),
  ('Physics World', 'https://physicsworld.com/feed/',               'wordpress', 'ciencia', 'en');
