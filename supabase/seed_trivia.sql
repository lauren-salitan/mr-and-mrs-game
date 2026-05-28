-- Adds trivia questions to the default pool. Safe to run once.
-- (If you run it twice, you'll get duplicate defaults — just `delete from questions where is_default = true and type like 'trivia_%';` to undo.)

insert into questions (text, type, options, is_default) values
  -- Trivia · one-sided
  ('Did your partner have braces growing up?', 'trivia_one_sided',
   '["Yes","No"]'::jsonb, true),
  ('Did your partner play a team sport growing up?', 'trivia_one_sided',
   '["Yes","No"]'::jsonb, true),
  ('Has your partner ever been skydiving or bungee jumping?', 'trivia_one_sided',
   '["Yes","No"]'::jsonb, true),
  ('Can your partner roll their tongue?', 'trivia_one_sided',
   '["Yes","No"]'::jsonb, true),
  ('Can your partner whistle?', 'trivia_one_sided',
   '["Yes","No"]'::jsonb, true),
  ('Has your partner ever been on a horse?', 'trivia_one_sided',
   '["Yes","No"]'::jsonb, true),
  ('Did your partner take piano lessons as a kid?', 'trivia_one_sided',
   '["Yes","No"]'::jsonb, true),
  ('Has your partner ever fainted?', 'trivia_one_sided',
   '["Yes","No"]'::jsonb, true),
  ('Has your partner ever sung karaoke in public?', 'trivia_one_sided',
   '["Yes","No"]'::jsonb, true),
  ('Did your partner go to summer camp as a kid?', 'trivia_one_sided',
   '["Yes","No"]'::jsonb, true),
  ('Has your partner ever sleepwalked?', 'trivia_one_sided',
   '["Yes","No"]'::jsonb, true),
  ('What''s your partner''s favorite season?', 'trivia_one_sided',
   '["Spring","Summer","Fall","Winter"]'::jsonb, true),
  ('What''s your partner''s go-to comfort food?', 'trivia_one_sided',
   '["Pizza","Pasta","Mac & cheese","Ramen","Ice cream","Other"]'::jsonb, true),
  ('What''s your partner''s preferred ice cream vessel?', 'trivia_one_sided',
   '["Cup","Sugar cone","Waffle cone","Cake cone"]'::jsonb, true),
  ('What''s your partner''s go-to bar order?', 'trivia_one_sided',
   '["Beer","Wine","Cocktail","Shot","Something non-alcoholic"]'::jsonb, true),

  -- Trivia · both ways
  ('Coffee or tea?', 'trivia_both_ways',
   '["Coffee","Tea","Both","Neither"]'::jsonb, true),
  ('Salty snack or sweet snack?', 'trivia_both_ways',
   '["Salty","Sweet"]'::jsonb, true),
  ('Early bird or night owl?', 'trivia_both_ways',
   '["Early bird","Night owl"]'::jsonb, true),
  ('City or countryside?', 'trivia_both_ways',
   '["City","Countryside"]'::jsonb, true),
  ('Hot weather or cold weather?', 'trivia_both_ways',
   '["Hot","Cold"]'::jsonb, true),
  ('Plan everything or wing it?', 'trivia_both_ways',
   '["Plan it","Wing it"]'::jsonb, true),
  ('Phone call or text?', 'trivia_both_ways',
   '["Call","Text"]'::jsonb, true),
  ('Books or movies?', 'trivia_both_ways',
   '["Books","Movies","Both","Neither"]'::jsonb, true),
  ('Long shower or quick shower?', 'trivia_both_ways',
   '["Long","Quick"]'::jsonb, true),
  ('Cardio or weights?', 'trivia_both_ways',
   '["Cardio","Weights","Both","Neither"]'::jsonb, true),
  ('Christmas tree: real or fake?', 'trivia_both_ways',
   '["Real","Fake","No tree"]'::jsonb, true),
  ('Apple or Android?', 'trivia_both_ways',
   '["Apple","Android"]'::jsonb, true),
  ('Toilet paper: over or under?', 'trivia_both_ways',
   '["Over","Under","Don''t care"]'::jsonb, true),
  ('Make the bed every day?', 'trivia_both_ways',
   '["Every day","Sometimes","Never"]'::jsonb, true),
  ('Karaoke: love it or hate it?', 'trivia_both_ways',
   '["Love it","Hate it","Neutral"]'::jsonb, true);

-- Refresh PostgREST schema cache (not strictly required for inserts, but cheap insurance).
notify pgrst, 'reload schema';

-- Sanity check — should show counts per type.
select type, count(*) from questions where is_default = true group by type order by type;
