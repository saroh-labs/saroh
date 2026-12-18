-- Private files out of the public media buckets: data exports and Ask AI
-- images go to a bucket with no public domain. Existing rows keep the bucket
-- they were written to. No data moves.
ALTER TYPE "MediaBucket" ADD VALUE 'PRIVATE';
ALTER TYPE "MediaBucket" ADD VALUE 'GLOBAL_PRIVATE';
