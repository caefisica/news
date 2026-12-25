-- The schools of ICTP's institute in São Paulo, the physics events of UNI, and
-- three groups of physics and astronomy students in Lima.
INSERT OR IGNORE INTO sources (name, url, kind, parser, category, language) VALUES
  ('ICTP-SAIFR',       'https://www.ictp-saifr.org/wp-json/wp/v2/pages',       'saifr',     NULL, 'ciencia',       'en'),
  ('UNI Eventos',      'https://indico.uni.edu.pe/export/categ/26-33-37.json', 'indico',    NULL, 'ciencia',       'es'),
  ('@derivate.pe',     'https://www.instagram.com/derivate.pe/',               'instagram', NULL, 'institucional', 'es'),
  ('@grupoastronomia', 'https://www.instagram.com/grupoastronomia/',           'instagram', NULL, 'institucional', 'es'),
  ('@space.unmsm',     'https://www.instagram.com/space.unmsm/',               'instagram', NULL, 'institucional', 'es');
