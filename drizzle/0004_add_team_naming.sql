-- Team naming policy: MyClub-style names without the "HNMKY" prefix, slug generated from the name.
-- teams.id is left untouched so old shared ?team=<id> links keep resolving.
ALTER TABLE "teams" ADD COLUMN IF NOT EXISTS "slug" text;
CREATE UNIQUE INDEX IF NOT EXISTS "teams_slug_idx" ON "teams" ("slug");

-- Rename the teams that existed in production before this change.
-- Safe to re-run; no-op where the ids do not exist.
UPDATE "teams" AS t SET "name" = v.name, "slug" = v.slug
FROM (VALUES
  ('hnmky-malmi-2014p',          'Pojat 2014 Malmi',          'pojat-2014-malmi'),
  ('hnmky-malmi-black-p2017',    'Pojat 2017 Malmi Black',    'pojat-2017-malmi-black'),
  ('hnmky-malmi-red-p2017-2018', 'Pojat 2017-2018 Malmi Red', 'pojat-2017-2018-malmi-red'),
  ('hnmky-malmi-white-p2017',    'Pojat 2017 Malmi White',    'pojat-2017-malmi-white'),
  ('hnmky-p15-pakila',           'Pojat 2015 Pakila',         'pojat-2015-pakila'),
  ('hnmky-p18-pakila',           'Pojat 2018 Pakila',         'pojat-2018-pakila'),
  ('hnmky-p2014-pakila',         'Pojat 2014 Pakila',         'pojat-2014-pakila'),
  ('hnmky-p2015-2016-malmi',     'Pojat 2015-2016 Malmi',     'pojat-2015-2016-malmi'),
  ('hnmky-p2018-malmi',          'Pojat 2018 Malmi',          'pojat-2018-malmi'),
  ('hnmky-pakila-t16',           'Tytöt 2016 Pakila',         'tytot-2016-pakila'),
  ('hnmky-pakila-t18',           'Tytöt 2018 Pakila',         'tytot-2018-pakila'),
  ('hnmky-stadi-2014-tytot',     'Tytöt 2014 Stadi',          'tytot-2014-stadi'),
  ('hnmky-stadi-p16',            'Pojat 2016 Stadi',          'pojat-2016-stadi'),
  ('hnmky-stadi-t16',            'Tytöt 2016 Stadi',          'tytot-2016-stadi'),
  ('hnmky-stadi-tytot-2017',     'Tytöt 2017 Stadi',          'tytot-2017-stadi')
) AS v(id, name, slug)
WHERE t."id" = v.id;
