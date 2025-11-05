-- migration: dev test for create_user_profile_from_auth trigger
-- purpose: insert a test user into auth.users, verify the trigger created
--          a corresponding row in public.user_profile, then clean up.
-- IMPORTANT: this migration is for local/development verification ONLY.
-- do NOT apply this in production. it inserts into auth.users and then
-- removes the test row. run with care and prefer to run in a disposable
-- development database.

set search_path = '';

begin;

do $$
declare
  test_id uuid := '00000000-0000-0000-0000-000000000001';
  cnt int;
begin
  -- insert a test auth user. adjust fields if your auth.users requires more.
  insert into auth.users (id, email, raw_user_meta_data, created_at)
  values (
    test_id,
    'dev+profile-test@example.com',
    jsonb_build_object('name','Dev Test','preferred_username','devtest','avatar_url','https://example.com/avatar.png'),
    now()
  );

  -- give triggers a moment (not usually necessary inside same transaction, but keep logic explicit)

  -- check whether the profile was created by the trigger
  select count(*) into cnt
  from public.user_profile
  where id = test_id;

  if cnt = 0 then
    -- fail the migration so CI/dev runs notice the problem
    raise exception 'user_profile trigger did not create a profile for test id %', test_id;
  else
    raise notice 'user_profile trigger successfully created profile for test id %', test_id;
  end if;

  -- cleanup dev artifacts
  delete from public.user_profile where id = test_id;
  delete from auth.users where id = test_id;
end;
$$;

commit;

-- end of dev test migration
