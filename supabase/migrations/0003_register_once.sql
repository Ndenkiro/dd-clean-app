-- Verhindert doppelte Firmen bei Doppelklick: hat der Benutzer schon eine Firma, wird diese zurückgegeben.
create or replace function register_company(company_name text, owner_name text) returns uuid
language plpgsql security definer set search_path = public as $$
declare c uuid; mail text;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  perform pg_advisory_xact_lock(hashtext(auth.uid()::text));
  select company_id into c from members where user_id = auth.uid() and role = 'owner' order by created_at limit 1;
  if c is not null then return c; end if;
  select email into mail from auth.users where id = auth.uid();
  insert into companies(name, inbox_slug)
    values (company_name, lower(regexp_replace(company_name,'[^a-zA-Z0-9]+','','g')) || '-' || substr(gen_random_uuid()::text,1,4))
    returning id into c;
  insert into members(company_id,user_id,role,display_name,email) values (c, auth.uid(), 'owner', owner_name, mail);
  return c;
end $$;
