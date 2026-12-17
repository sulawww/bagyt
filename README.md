# Bagyt - find colleges that fit you

**Live app:** https://sulawww.github.io/bagyt/

**Repository:** https://github.com/sulawww/bagyt

*Bagyt* means "direction" in Kyrgyz. The app helps a student choose where to apply.

## Plan

**What problem does the app solve?**
Students in Kyrgyzstan often apply to colleges at random: only famous ones (and get rejected everywhere) or only easy ones (and miss better chances). They do not know which colleges are a *Reach*, a *Target* or a *Safety* for them.

**Who will use it?**
- **Students** - enter their GPA, SAT, IELTS, activities and wishes (major, country, budget) and get a list of colleges.
- **A school counselor** - sees all students on the Summary page and finds who needs help first.

**What are the 4 main features?**
1. Student profile: add, edit and delete a student with checked input.
2. Matching: the app calculates a fit score for every college and sorts them into Reach / Target / Safety, filtered by major, country and budget.
3. Application list: add colleges to "My list", change the status (Planned, Applied, Accepted, Rejected) and remove them.
4. College catalog: search and filter colleges, add a new college and edit one.
5. Summary page for the counselor: numbers and charts, plus a "Needs attention" list.

**What data will you save?**
Students, colleges and applications (which student chose which college, its category and status) in a Supabase (PostgreSQL) database.

## Database (3 connected tables)

```
students (1) ----< applications >---- (1) colleges
```

| Table | Columns |
|---|---|
| `students` | id, name, gpa, sat, ielts, activities, leadership, major, country, budget_usd, created_at |
| `colleges` | id, name, country, city, majors (array), avg_gpa, sat_25, sat_75, ielts_min, acceptance_rate, tuition_usd, created_at |
| `applications` | id, **student_id -> students.id**, **college_id -> colleges.id**, category, status, created_at |

- `applications` connects students and colleges (many-to-many). One college only once per student (`unique (student_id, college_id)`).
- Deleting a student also deletes their applications (`on delete cascade`).
- The database also checks values (GPA 0-4, SAT 400-1600, status only Planned/Applied/Accepted/Rejected...), so bad data cannot get in even without the website.
- Row Level Security is on, and the `anon` role only has the rights the site needs. Visitors can read and add data, change only the status of an application, and cannot delete colleges.

Files: `sql/schema.sql` (tables and security) and `sql/seed.sql` (example data).

## How matching works (the business rules)

1. **Fit score 0-100.** 50 means "like a typical admitted student".
2. **GPA:** every 0.1 above the college's average GPA = +6 points (below = minus).
3. **SAT** (if the student has one): at the college's 25th percentile = -20, at the 75th percentile = +20.
4. **Activities:** +1 point each (maximum 10) and +5 for a leadership role.
5. **Category:** under 40 = **Reach**, 40-69 = **Target**, 70 or more = **Safety**.
6. A college that accepts under 15% is always **Reach**. Under 30% is never **Safety**.
7. If the student's IELTS is below the college's minimum, the app shows a note and a Safety becomes Target.
8. Matches only show colleges that teach the student's major and are in the preferred country ("Any" = all). "Only within my budget" hides colleges that cost more than the budget.
9. **Suggested list:** the best 2 Reach, 3 Target and 2 Safety colleges.
10. **List advice:** warns when there is no Safety, no Target, or more than half are Reach.

All rules are pure functions in `js/logic.js` and are tested in `tests/logic.test.js`.

## Error handling

- Every form field is checked before saving. Wrong or empty values show a red message under the field and nothing is saved (example: GPA 5, SAT 1455, SAT 75th lower than 25th, no major ticked).
- Database errors are shown as short messages (duplicate college, no internet, not allowed) and the page does not break. A "Try again" button appears if loading fails.
- Loading, empty ("No colleges in your list yet"), error and success states are shown on every page.

## Files

```
index.html          page structure (5 views: Profile, Matches, My list, Colleges, Summary)
css/style.css       design (phone first, works from 320px)
js/config.js        Supabase URL and PUBLISHABLE key
js/logic.js         rules: validation, fit score, categories, summary numbers (no page code)
js/db.js            all database calls
js/app.js           page code: draws views and handles clicks
sql/schema.sql      tables, checks, Row Level Security
sql/seed.sql        invented example data
tests/logic.test.js tests for the rules
```

## How to run

1. Create a free project on [supabase.com](https://supabase.com).
2. In **SQL Editor** run `sql/schema.sql`, then `sql/seed.sql`.
3. In **Project Settings > API Keys** copy the Project URL and the **publishable** key into `js/config.js`.
   The publishable key is made to be public (the data is protected by Row Level Security). Never put the secret key in the code.
4. Open `index.html` with any static server, for example `python -m http.server`, or publish with GitHub Pages (Settings > Pages > branch `main`, folder `/root`).
5. Run the rule tests: `node tests/logic.test.js`.

## Example data

All 24 colleges and 6 students are **invented** (no real people, no real university data). Use the Colleges page to add real colleges.

## AI tools used

- **Claude (Anthropic)** - helped to plan the features and tables, write the code, the SQL and the tests, and find bugs.
- Mistakes the AI made that we fixed while testing:
  - the `[hidden]` attribute did not hide the message banner because the CSS gave it `display: flex`, so an empty banner stayed on the screen;
  - one test expected the wrong order of colleges with the same score (they are sorted by name);
  - on a phone the category badge and the Remove button were stretched across the whole row;
  - the first `schema.sql` only used `grant`, but Supabase already gives the `anon` role all rights on new tables. We found it when deleting a college gave no error, and added `revoke all` before the grants. Now deleting a college or changing an application's category returns "permission denied".

## What I would improve

- Real college data from an official source, updated every year.
- Log in for students, so each student sees only their own profile.
- Deadlines for each application with reminders.
