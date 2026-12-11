-- Physics papers (OpenAlex field 31) with an author at an institution in Peru.
INSERT OR IGNORE INTO sources (name, url, kind, parser, category, language) VALUES
  ('Física desde Perú', 'https://api.openalex.org/works?filter=institutions.country_code:pe,primary_topic.field.id:31,type:article|preprint', 'openalex', 'identity', 'ciencia', 'en');
