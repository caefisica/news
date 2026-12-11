-- paper, call, policy, news or skip. NULL until the ingest worker classifies it.
ALTER TABLE articles ADD COLUMN label TEXT;
