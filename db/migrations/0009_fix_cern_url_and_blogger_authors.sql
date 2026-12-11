-- CERN removed its RSS feed; the news Atom feed replaces it.
UPDATE sources SET url = 'https://home.cern/news/feed/atom/', last_error = NULL
WHERE url = 'https://home.cern/feed/';

-- Stored articles are never fetched again, so clean their authors here.
UPDATE articles SET author = substr(author, 22, length(author) - 22)
WHERE author LIKE 'noreply@blogger.com (%)';
