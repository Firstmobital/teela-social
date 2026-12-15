-- teela social · 4 · own email + password login, independent of Supabase Auth.
--
-- Why: the resort staff app treats ANY Supabase Auth user as staff (role
-- defaults to STAFF), so social logins must not be Supabase Auth users.
-- Social members now carry their own password hash, and the app signs its
-- own session cookie. Nothing here touches the public or auth schemas;
-- it only removes social's foreign keys that pointed at auth.users.
-- No data is lost: members, plan_items.created_by and ai_runs.created_by
-- are all empty/null at this point.

-- members get their own id and password
alter table social.members add column id uuid not null default gen_random_uuid();
alter table social.members add constraint members_id_key unique (id);
alter table social.members add column password_hash text;
alter table social.members add column last_login_at timestamptz;

-- point "who did this" columns at social.members instead of auth.users
alter table social.members    drop constraint members_invited_by_fkey;
alter table social.plan_items drop constraint plan_items_created_by_fkey;
alter table social.ai_runs    drop constraint ai_runs_created_by_fkey;
alter table social.members    add constraint members_invited_by_fkey   foreign key (invited_by) references social.members(id) on delete set null;
alter table social.plan_items add constraint plan_items_created_by_fkey foreign key (created_by) references social.members(id) on delete set null;
alter table social.ai_runs    add constraint ai_runs_created_by_fkey    foreign key (created_by) references social.members(id) on delete set null;

-- the auth.users link is no longer used
alter table social.members drop column user_id;

-- secret that signs session cookies: generated in the database, read only by the server
alter table social.settings add column session_secret text not null default encode(extensions.gen_random_bytes(32), 'hex');
