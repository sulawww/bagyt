-- seed.sql - invented example data (all colleges and students are made up).
-- Run after schema.sql: SQL Editor -> New query -> paste -> Run.

insert into colleges (name, country, city, majors, avg_gpa, sat_25, sat_75, ielts_min, acceptance_rate, tuition_usd) values
  ('Lakeshore Institute of Technology', 'USA', 'Chicago', array['Computer Science', 'Engineering', 'Business', 'Economics'], 3.85, 1450, 1550, 7.0, 9, 58000),
  ('Redwood State University', 'USA', 'Sacramento', array['Computer Science', 'Business', 'Engineering', 'Design', 'Economics'], 3.40, 1100, 1300, 6.0, 62, 28000),
  ('Riverbend College', 'USA', 'Albany', array['Business', 'Economics', 'International Relations', 'Law', 'Design'], 3.60, 1250, 1420, 6.5, 34, 41000),
  ('Thameside University', 'UK', 'London', array['Economics', 'Business', 'Law', 'International Relations'], 3.75, 1380, 1520, 7.0, 14, 36000),
  ('Northbridge University', 'UK', 'Manchester', array['Computer Science', 'Engineering', 'Medicine', 'Business'], 3.50, 1200, 1380, 6.5, 48, 27000),
  ('Caledon College of Art and Design', 'UK', 'Glasgow', array['Design', 'Business'], 3.30, 1050, 1250, 6.0, 55, 22000),
  ('Maple Ridge University', 'Canada', 'Toronto', array['Computer Science', 'Engineering', 'Business', 'Economics', 'Medicine'], 3.70, 1300, 1480, 6.5, 38, 32000),
  ('Prairie Polytechnic', 'Canada', 'Calgary', array['Engineering', 'Computer Science'], 3.30, 1100, 1300, 6.0, 70, 19000),
  ('St. Lawrence College of Arts', 'Canada', 'Montreal', array['Design', 'International Relations', 'Law'], 3.40, 1150, 1330, 6.5, 52, 21000),
  ('Rhine Valley Technical University', 'Germany', 'Cologne', array['Engineering', 'Computer Science', 'Economics'], 3.60, 1250, 1450, 6.5, 30, 3000),
  ('Elbe University of Applied Sciences', 'Germany', 'Hamburg', array['Business', 'Computer Science', 'Design'], 3.20, 1050, 1250, 6.0, 65, 1500),
  ('Bavarian School of Medicine', 'Germany', 'Munich', array['Medicine'], 3.80, 1400, 1550, 7.0, 12, 4000),
  ('Hangang Global University', 'South Korea', 'Seoul', array['Business', 'International Relations', 'Economics', 'Computer Science'], 3.60, 1250, 1450, 6.0, 28, 9000),
  ('Haeundae Institute of Science', 'South Korea', 'Busan', array['Engineering', 'Computer Science', 'Medicine'], 3.50, 1200, 1400, 5.5, 45, 7000),
  ('Jeju Academy of Design', 'South Korea', 'Jeju', array['Design'], 3.10, 1000, 1200, 5.5, 72, 6000),
  ('Golden Horn University', 'Turkey', 'Istanbul', array['Engineering', 'Computer Science', 'Business', 'International Relations'], 3.50, 1200, 1400, 6.0, 40, 12000),
  ('Anatolia Medical University', 'Turkey', 'Ankara', array['Medicine'], 3.70, 1300, 1480, 6.0, 22, 15000),
  ('Izmir Bay School of Economics', 'Turkey', 'Izmir', array['Economics', 'Business', 'Law'], 3.20, 1050, 1250, 5.5, 68, 6000),
  ('Steppe International University', 'Kazakhstan', 'Almaty', array['Business', 'Economics', 'Computer Science', 'International Relations', 'Law'], 3.30, 1100, 1300, 6.0, 55, 8000),
  ('Ishim River Institute of Engineering', 'Kazakhstan', 'Astana', array['Engineering', 'Computer Science'], 3.40, 1150, 1350, 5.5, 50, 7000),
  ('Golden Steppe Medical Academy', 'Kazakhstan', 'Shymkent', array['Medicine'], 3.60, 1200, 1400, 5.5, 30, 9000),
  ('Bishkek Valley University', 'Kyrgyzstan', 'Bishkek', array['Computer Science', 'Business', 'International Relations', 'Law', 'Economics'], 3.00, 950, 1150, 5.5, 75, 3500),
  ('Issyk-Kul Institute of Technology', 'Kyrgyzstan', 'Karakol', array['Engineering', 'Computer Science'], 2.90, 900, 1100, 5.0, 82, 2500),
  ('Kel-Too Medical College', 'Kyrgyzstan', 'Bishkek', array['Medicine'], 3.30, 1000, 1200, 5.5, 45, 4000);

insert into students (name, gpa, sat, ielts, activities, leadership, major, country, budget_usd) values
  ('Aruuke S.', 3.90, 1480, 7.5, 8, true, 'Computer Science', 'Any', 60000),
  ('Daniyar K.', 3.40, 1220, 6.5, 3, false, 'Engineering', 'Germany', 5000),
  ('Elina M.', 3.70, null, 7.0, 5, true, 'Economics', 'Any', 40000),
  ('Bekzat T.', 3.10, 1050, 5.5, 2, false, 'Business', 'Kazakhstan', 10000),
  ('Sofia R.', 3.60, 1350, 6.5, 6, true, 'Medicine', 'Any', 20000),
  ('Nurlan B.', 2.90, null, 5.0, 1, false, 'Computer Science', 'Kyrgyzstan', 3000);

insert into applications (student_id, college_id, category, status)
select s.id, c.id, v.category, v.status
from (values
  ('Aruuke S.', 'Lakeshore Institute of Technology', 'Reach', 'Applied'),
  ('Aruuke S.', 'Maple Ridge University', 'Safety', 'Accepted'),
  ('Aruuke S.', 'Hangang Global University', 'Target', 'Applied'),
  ('Aruuke S.', 'Redwood State University', 'Safety', 'Accepted'),
  ('Daniyar K.', 'Rhine Valley Technical University', 'Reach', 'Applied'),
  ('Daniyar K.', 'Issyk-Kul Institute of Technology', 'Safety', 'Planned'),
  ('Elina M.', 'Thameside University', 'Reach', 'Rejected'),
  ('Elina M.', 'Riverbend College', 'Target', 'Applied'),
  ('Elina M.', 'Hangang Global University', 'Target', 'Accepted'),
  ('Bekzat T.', 'Steppe International University', 'Reach', 'Planned'),
  ('Sofia R.', 'Anatolia Medical University', 'Target', 'Applied'),
  ('Sofia R.', 'Golden Steppe Medical Academy', 'Safety', 'Planned'),
  ('Sofia R.', 'Bavarian School of Medicine', 'Reach', 'Rejected')
) as v(student_name, college_name, category, status)
join students s on s.name = v.student_name
join colleges c on c.name = v.college_name;
