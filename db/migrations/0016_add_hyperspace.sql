-- Hyperspace, the announcements of the gravity community: positions for students,
-- and the schools among its meetings.
INSERT OR IGNORE INTO sources (name, url, parser, category, language) VALUES
  ('Hyperspace',          'https://hyperspace.uni-frankfurt.de/tag/phd,msc,master,master-program/feed/', 'hyperspace', 'becas', 'en'),
  ('Hyperspace Escuelas', 'https://hyperspace.uni-frankfurt.de/category/conferences/feed/?s=school', 'hyperspace', 'ciencia', 'en');
