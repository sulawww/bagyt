-- schema.sql - Bagyt database (Supabase / PostgreSQL)
-- Run in Supabase: SQL Editor -> New query -> paste -> Run. Then run seed.sql for example data.

-- 1. Colleges (the catalog)
create table colleges (
  id bigint generated always as identity primary key,
  name text not null unique check (char_length(trim(name)) between 2 and 80),
  country text not null,
  city text not null check (char_length(trim(city)) between 2 and 60),
  majors text[] not null check (cardinality(majors) > 0),
  avg_gpa numeric(3,2) not null check (avg_gpa between 0 and 4),
  sat_25 integer not null check (sat_25 between 400 and 1600),
  sat_75 integer not null check (sat_75 between 400 and 1600),
  ielts_min numeric(2,1) check (ielts_min between 0 and 9),
  acceptance_rate numeric(4,1) not null check (acceptance_rate > 0 and acceptance_rate <= 100),
  tuition_usd integer not null check (tuition_usd between 0 and 200000),
  created_at timestamptz not null default now(),
  check (sat_75 > sat_25)
);

-- 2. Students (stats and preferences)
create table students (
  id bigint generated always as identity primary key,
  name text not null check (char_length(trim(name)) between 2 and 60),
  gpa numeric(3,2) not null check (gpa between 0 and 4),
  sat integer check (sat between 400 and 1600),
  ielts numeric(2,1) check (ielts between 0 and 9),
  activities integer not null default 0 check (activities between 0 and 20),
  leadership boolean not null default false,
  major text not null,
  country text not null default 'Any',
  budget_usd integer not null check (budget_usd between 0 and 200000),
  created_at timestamptz not null default now()
);

-- 3. Applications: connects a student with a college (many-to-many)
create table applications (
  id bigint generated always as identity primary key,
  student_id bigint not null references students(id) on delete cascade,
  college_id bigint not null references colleges(id) on delete cascade,
  category text not null check (category in ('Reach', 'Target', 'Safety')),
  status text not null default 'Planned' check (status in ('Planned', 'Applied', 'Accepted', 'Rejected')),
  created_at timestamptz not null default now(),
  unique (student_id, college_id) -- the same college only once per student
);

-- Row Level Security stays ON. The website uses only the public publishable key.
alter table colleges enable row level security;
alter table students enable row level security;
alter table applications enable row level security;

create policy "read colleges" on colleges for select to anon using (true);
create policy "add colleges" on colleges for insert to anon with check (true);
create policy "edit colleges" on colleges for update to anon using (true) with check (true);

create policy "read students" on students for select to anon using (true);
create policy "add students" on students for insert to anon with check (true);
create policy "edit students" on students for update to anon using (true) with check (true);
create policy "delete students" on students for delete to anon using (true);

create policy "read applications" on applications for select to anon using (true);
create policy "add applications" on applications for insert to anon with check (status = 'Planned');
create policy "change application status" on applications for update to anon using (true) with check (true);
create policy "remove applications" on applications for delete to anon using (true);

-- Table rights for the anon role (needed in addition to the policies).
-- Supabase gives anon ALL rights on new tables by default, so first take them back,
-- then give only what the website needs.
-- Colleges cannot be deleted from the website; applications can only change their status.
revoke all on colleges, students, applications from anon;
grant select, insert, update on colleges to anon;
grant select, insert, update, delete on students to anon;
grant select, insert, delete on applications to anon;
grant update (status) on applications to anon;
