// logic.js - Bagyt rules: validation, matching and summary numbers.
// Only pure functions: no page code and no database code, so it is easy to test.

const MAJORS = [
  "Business", "Computer Science", "Design", "Economics",
  "Engineering", "International Relations", "Law", "Medicine",
];
const COUNTRIES = [
  "Canada", "Germany", "Kazakhstan", "Kyrgyzstan",
  "South Korea", "Turkey", "UK", "USA",
];
const STATUSES = ["Planned", "Applied", "Accepted", "Rejected"];
const CATEGORIES = ["Reach", "Target", "Safety"];

// ---------- helpers ----------

// "" / null / undefined -> null, "3.5" -> 3.5, "abc" -> NaN
function toNumber(value) {
  if (value === "" || value === null || value === undefined) return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : NaN;
}

function clamp(n, min, max) {
  return Math.max(min, Math.min(max, n));
}

function isHalfStep(n) {
  return Number.isInteger(n * 2);
}

// ---------- validation ----------

// Checks the student form. Returns { ok, errors: { field: message }, value }
function validateStudent(raw) {
  const errors = {};

  const name = String(raw.name || "").trim();
  if (name.length < 2 || name.length > 60) errors.name = "Name must be 2 to 60 characters.";

  const gpa = toNumber(raw.gpa);
  if (gpa === null) errors.gpa = "GPA is required.";
  else if (Number.isNaN(gpa) || gpa < 0 || gpa > 4) errors.gpa = "GPA must be a number from 0 to 4.";

  const sat = toNumber(raw.sat);
  if (sat !== null && (Number.isNaN(sat) || !Number.isInteger(sat) || sat < 400 || sat > 1600 || sat % 10 !== 0)) {
    errors.sat = "SAT must be 400 to 1600 in steps of 10, or leave it empty.";
  }

  const ielts = toNumber(raw.ielts);
  if (ielts !== null && (Number.isNaN(ielts) || ielts < 0 || ielts > 9 || !isHalfStep(ielts))) {
    errors.ielts = "IELTS must be 0 to 9 in steps of 0.5, or leave it empty.";
  }

  const activitiesRaw = toNumber(raw.activities);
  const activities = activitiesRaw === null ? 0 : activitiesRaw;
  if (Number.isNaN(activities) || !Number.isInteger(activities) || activities < 0 || activities > 20) {
    errors.activities = "Activities must be a whole number from 0 to 20.";
  }

  if (!MAJORS.includes(raw.major)) errors.major = "Choose a major from the list.";
  if (raw.country !== "Any" && !COUNTRIES.includes(raw.country)) errors.country = "Choose a country or Any.";

  const budget = toNumber(raw.budget_usd);
  if (budget === null) errors.budget_usd = "Budget is required (write 0 if you need full funding).";
  else if (Number.isNaN(budget) || budget < 0 || budget > 200000) errors.budget_usd = "Budget must be 0 to 200 000 USD per year.";

  const ok = Object.keys(errors).length === 0;
  return {
    ok,
    errors,
    value: ok ? {
      name,
      gpa: Math.round(gpa * 100) / 100,
      sat,
      ielts,
      activities,
      leadership: Boolean(raw.leadership),
      major: raw.major,
      country: raw.country,
      budget_usd: Math.round(budget),
    } : null,
  };
}

// Checks the college form. Returns { ok, errors, value }
function validateCollege(raw) {
  const errors = {};

  const name = String(raw.name || "").trim();
  if (name.length < 2 || name.length > 80) errors.name = "Name must be 2 to 80 characters.";

  const city = String(raw.city || "").trim();
  if (city.length < 2 || city.length > 60) errors.city = "City must be 2 to 60 characters.";

  if (!COUNTRIES.includes(raw.country)) errors.country = "Choose a country.";

  const majors = Array.isArray(raw.majors) ? raw.majors.filter((m) => MAJORS.includes(m)) : [];
  if (majors.length === 0) errors.majors = "Tick at least one major.";

  const avgGpa = toNumber(raw.avg_gpa);
  if (avgGpa === null || Number.isNaN(avgGpa) || avgGpa < 0 || avgGpa > 4) errors.avg_gpa = "Average GPA must be from 0 to 4.";

  const sat25 = toNumber(raw.sat_25);
  const sat75 = toNumber(raw.sat_75);
  const satOk = (n) => n !== null && Number.isInteger(n) && n >= 400 && n <= 1600;
  if (!satOk(sat25)) errors.sat_25 = "SAT 25th percentile must be a whole number from 400 to 1600.";
  if (!satOk(sat75)) errors.sat_75 = "SAT 75th percentile must be a whole number from 400 to 1600.";
  else if (satOk(sat25) && sat75 <= sat25) errors.sat_75 = "SAT 75th percentile must be higher than the 25th.";

  const ieltsMin = toNumber(raw.ielts_min);
  if (ieltsMin !== null && (Number.isNaN(ieltsMin) || ieltsMin < 0 || ieltsMin > 9 || !isHalfStep(ieltsMin))) {
    errors.ielts_min = "Minimum IELTS must be 0 to 9 in steps of 0.5, or leave it empty.";
  }

  const rate = toNumber(raw.acceptance_rate);
  if (rate === null || Number.isNaN(rate) || rate <= 0 || rate > 100) errors.acceptance_rate = "Acceptance rate must be more than 0 and at most 100 (%).";

  const tuition = toNumber(raw.tuition_usd);
  if (tuition === null || Number.isNaN(tuition) || tuition < 0 || tuition > 200000) errors.tuition_usd = "Tuition must be 0 to 200 000 USD per year.";

  const ok = Object.keys(errors).length === 0;
  return {
    ok,
    errors,
    value: ok ? {
      name,
      city,
      country: raw.country,
      majors,
      avg_gpa: Math.round(avgGpa * 100) / 100,
      sat_25: sat25,
      sat_75: sat75,
      ielts_min: ieltsMin,
      acceptance_rate: Math.round(rate * 10) / 10,
      tuition_usd: Math.round(tuition),
    } : null,
  };
}

// ---------- matching ----------

// Fit score 0-100: how strong the student is compared with the college.
// 50 = like a typical admitted student.
function fitScore(student, college) {
  // GPA: every 0.1 above the college average = +6 points
  let score = 50 + (student.gpa - college.avg_gpa) * 60;

  // SAT (only if the student has one): 25th percentile = -20, 75th percentile = +20
  if (student.sat !== null && student.sat !== undefined) {
    const position = (student.sat - college.sat_25) / (college.sat_75 - college.sat_25);
    score += (clamp(position, -1, 2) - 0.5) * 40;
  }

  // Extracurricular activities: +1 per activity (max 10), +5 for leadership
  score += Math.min(student.activities || 0, 10) + (student.leadership ? 5 : 0);

  return Math.round(clamp(score, 0, 100));
}

// Reach / Target / Safety from the fit score and how selective the college is
function categoryFor(score, acceptanceRate) {
  let category = score >= 70 ? "Safety" : score >= 40 ? "Target" : "Reach";
  if (acceptanceRate < 15) return "Reach"; // very selective: a reach for everyone
  if (acceptanceRate < 30 && category === "Safety") category = "Target"; // selective: never a safety
  return category;
}

// Full result for one student and one college
function matchCollege(student, college) {
  const score = fitScore(student, college);
  let category = categoryFor(score, college.acceptance_rate);

  const majorOk = college.majors.includes(student.major);
  const countryOk = student.country === "Any" || college.country === student.country;
  const budgetOk = college.tuition_usd <= student.budget_usd;
  const englishOk = college.ielts_min === null || college.ielts_min === undefined ||
    (student.ielts !== null && student.ielts !== undefined && student.ielts >= college.ielts_min);

  const notes = [];
  if (!englishOk) {
    notes.push(student.ielts === null || student.ielts === undefined
      ? "Needs IELTS " + college.ielts_min
      : "Needs IELTS " + college.ielts_min + " (you have " + student.ielts + ")");
    if (category === "Safety") category = "Target"; // not safe until English is done
  }
  if (!budgetOk) notes.push("Over budget by $" + (college.tuition_usd - student.budget_usd).toLocaleString("en-US"));

  return { college, score, category, majorOk, countryOk, budgetOk, englishOk, notes };
}

// Colleges that teach the major, in the preferred country, best fit first
function recommend(student, colleges, options) {
  const withinBudget = !options || options.withinBudget !== false;
  return colleges
    .map((c) => matchCollege(student, c))
    .filter((m) => m.majorOk && m.countryOk && (!withinBudget || m.budgetOk))
    .sort((a, b) => b.score - a.score || a.college.name.localeCompare(b.college.name));
}

// Suggested balanced list: 2 Reach, 3 Target, 2 Safety (the best of each)
function balancedList(matches) {
  const take = (category, n) => matches.filter((m) => m.category === category).slice(0, n);
  return [...take("Reach", 2), ...take("Target", 3), ...take("Safety", 2)];
}

// Advice about one student's application list
function listAdvice(applications) {
  const count = { Reach: 0, Target: 0, Safety: 0 };
  applications.forEach((a) => { count[a.category] += 1; });
  const total = applications.length;
  const advice = [];
  if (total === 0) advice.push("Your list is empty. Add colleges from the Matches page.");
  else {
    if (count.Safety === 0) advice.push("Add at least one Safety college.");
    if (count.Target === 0) advice.push("Add at least one Target college.");
    if (count.Reach > total / 2) advice.push("More than half of your list is Reach. Add more Target colleges.");
    if (total > 12) advice.push("More than 12 colleges is a lot of work. Keep the best ones.");
  }
  return { count, total, advice };
}

// ---------- summary for the counselor ----------

function countBy(items, key, keys) {
  const result = {};
  keys.forEach((k) => { result[k] = 0; });
  items.forEach((item) => { result[item[key]] = (result[item[key]] || 0) + 1; });
  return result;
}

function average(numbers) {
  if (numbers.length === 0) return null;
  return numbers.reduce((a, b) => a + b, 0) / numbers.length;
}

function summarize(students, colleges, applications) {
  const byStatus = countBy(applications, "status", STATUSES);
  const byCategory = countBy(applications, "category", CATEGORIES);
  const decided = byStatus.Accepted + byStatus.Rejected;

  const collegeName = {};
  colleges.forEach((c) => { collegeName[c.id] = c.name; });
  const perCollege = countBy(applications, "college_id", []);
  const topColleges = Object.keys(perCollege)
    .map((id) => ({ name: collegeName[id] || "Unknown college", count: perCollege[id] }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
    .slice(0, 5);

  const noApplications = [];
  const noSafety = [];
  students.forEach((s) => {
    const mine = applications.filter((a) => a.student_id === s.id);
    if (mine.length === 0) noApplications.push(s.name);
    else if (!mine.some((a) => a.category === "Safety")) noSafety.push(s.name);
  });

  const majors = countBy(students, "major", []);
  const popularMajors = Object.keys(majors)
    .map((m) => ({ name: m, count: majors[m] }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));

  const avgGpa = average(students.map((s) => s.gpa));
  const avgSat = average(students.filter((s) => s.sat !== null && s.sat !== undefined).map((s) => s.sat));

  return {
    students: students.length,
    colleges: colleges.length,
    applications: applications.length,
    avgGpa: avgGpa === null ? null : Math.round(avgGpa * 100) / 100,
    avgSat: avgSat === null ? null : Math.round(avgSat),
    acceptanceRate: decided === 0 ? null : Math.round((byStatus.Accepted / decided) * 100),
    byStatus,
    byCategory,
    topColleges,
    noApplications,
    noSafety,
    popularMajors,
  };
}

if (typeof module !== "undefined") {
  module.exports = {
    MAJORS, COUNTRIES, STATUSES, CATEGORIES,
    toNumber, validateStudent, validateCollege,
    fitScore, categoryFor, matchCollege, recommend, balancedList, listAdvice, summarize,
  };
}
