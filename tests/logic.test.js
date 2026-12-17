// Run from the project folder: node tests/logic.test.js
const L = require("../js/logic.js");

let failed = 0;
function check(title, got, want) {
  const pass = JSON.stringify(got) === JSON.stringify(want);
  if (!pass) failed++;
  console.log((pass ? "PASS  " : "FAIL  ") + title + (pass ? "" : "  -> got " + JSON.stringify(got) + ", want " + JSON.stringify(want)));
}

const college = {
  id: 1, name: "Test University", country: "USA", city: "Boston",
  majors: ["Computer Science", "Business"], avg_gpa: 3.5, sat_25: 1200, sat_75: 1400,
  ielts_min: 6.5, acceptance_rate: 50, tuition_usd: 30000,
};
const student = {
  id: 1, name: "Demo", gpa: 3.5, sat: 1300, ielts: 7, activities: 0, leadership: false,
  major: "Computer Science", country: "Any", budget_usd: 40000,
};

// --- fit score ---
check("typical student = 50", L.fitScore(student, college), 50);
check("GPA +0.1 = +6", L.fitScore({ ...student, gpa: 3.6 }, college), 56);
check("SAT at 75th percentile = +20", L.fitScore({ ...student, sat: 1400 }, college), 70);
check("SAT at 25th percentile = -20", L.fitScore({ ...student, sat: 1200 }, college), 30);
check("no SAT: only GPA counts", L.fitScore({ ...student, sat: null }, college), 50);
check("activities max +10, leadership +5", L.fitScore({ ...student, activities: 15, leadership: true }, college), 65);
check("score never above 100", L.fitScore({ ...student, gpa: 4, sat: 1600, activities: 10, leadership: true }, college), 100);
check("score never below 0", L.fitScore({ ...student, gpa: 1, sat: 400 }, college), 0);

// --- category ---
check("score 39 = Reach", L.categoryFor(39, 50), "Reach");
check("score 40 = Target", L.categoryFor(40, 50), "Target");
check("score 70 = Safety", L.categoryFor(70, 50), "Safety");
check("acceptance under 15% is always Reach", L.categoryFor(95, 14), "Reach");
check("acceptance under 30% is never Safety", L.categoryFor(95, 25), "Target");
check("acceptance 30% can be Safety", L.categoryFor(95, 30), "Safety");

// --- match notes ---
const lowEnglish = L.matchCollege({ ...student, sat: 1400, ielts: 6 }, college);
check("IELTS too low: Safety becomes Target", lowEnglish.category, "Target");
check("IELTS too low: note", lowEnglish.notes[0], "Needs IELTS 6.5 (you have 6)");
check("no IELTS: note", L.matchCollege({ ...student, ielts: null }, college).notes[0], "Needs IELTS 6.5");
const poor = L.matchCollege({ ...student, budget_usd: 25000 }, college);
check("over budget flag", poor.budgetOk, false);
check("over budget note", poor.notes[0], "Over budget by $5,000");

// --- recommend ---
const colleges = [
  college,
  { ...college, id: 2, name: "Art School", majors: ["Design"] },
  { ...college, id: 3, name: "Expensive U", tuition_usd: 90000 },
  { ...college, id: 4, name: "Berlin Tech", country: "Germany" },
];
// same score -> sorted by name: Berlin Tech, Expensive U, Test University
check("only colleges with my major", L.recommend(student, colleges, { withinBudget: false }).map((m) => m.college.id), [4, 3, 1]);
check("within budget hides expensive", L.recommend(student, colleges).map((m) => m.college.id), [4, 1]);
check("preferred country filter", L.recommend({ ...student, country: "Germany" }, colleges).map((m) => m.college.id), [4]);

// --- balanced list ---
const fake = (category, score) => ({ category, score, college: { name: category + score } });
const matches = [fake("Safety", 90), fake("Safety", 85), fake("Safety", 80), fake("Target", 60), fake("Reach", 20), fake("Reach", 10), fake("Reach", 5)];
const list = L.balancedList(matches);
check("balanced list: 2 reach, 1 target, 2 safety", list.map((m) => m.category), ["Reach", "Reach", "Target", "Safety", "Safety"]);

// --- list advice ---
check("empty list advice", L.listAdvice([]).advice[0], "Your list is empty. Add colleges from the Matches page.");
check("no safety advice", L.listAdvice([{ category: "Reach" }, { category: "Target" }]).advice, ["Add at least one Safety college."]);
check("too many reach advice", L.listAdvice([{ category: "Reach" }, { category: "Reach" }, { category: "Safety" }, { category: "Target" }, { category: "Reach" }]).advice,
  ["More than half of your list is Reach. Add more Target colleges."]);

// --- validation ---
const good = { name: "Aruuke", gpa: "3.8", sat: "1450", ielts: "7.5", activities: "4", leadership: true, major: "Business", country: "Any", budget_usd: "20000" };
check("valid student", L.validateStudent(good).ok, true);
check("GPA above 4 = error", L.validateStudent({ ...good, gpa: "4.5" }).errors.gpa, "GPA must be a number from 0 to 4.");
check("empty GPA = error", L.validateStudent({ ...good, gpa: "" }).errors.gpa, "GPA is required.");
check("SAT 1455 = error (steps of 10)", Boolean(L.validateStudent({ ...good, sat: "1455" }).errors.sat), true);
check("empty SAT is fine", L.validateStudent({ ...good, sat: "" }).value.sat, null);
check("IELTS 7.3 = error", Boolean(L.validateStudent({ ...good, ielts: "7.3" }).errors.ielts), true);
check("negative budget = error", Boolean(L.validateStudent({ ...good, budget_usd: "-1" }).errors.budget_usd), true);
check("short name = error", Boolean(L.validateStudent({ ...good, name: " A " }).errors.name), true);
check("unknown major = error", Boolean(L.validateStudent({ ...good, major: "Magic" }).errors.major), true);

const goodCollege = { name: "New U", city: "Osh", country: "Kyrgyzstan", majors: ["Law"], avg_gpa: "3.2", sat_25: "1000", sat_75: "1200", ielts_min: "", acceptance_rate: "60", tuition_usd: "3000" };
check("valid college", L.validateCollege(goodCollege).ok, true);
check("SAT 75th must be higher than 25th", L.validateCollege({ ...goodCollege, sat_75: "900" }).errors.sat_75, "SAT 75th percentile must be higher than the 25th.");
check("no majors = error", L.validateCollege({ ...goodCollege, majors: [] }).errors.majors, "Tick at least one major.");
check("acceptance 0 = error", Boolean(L.validateCollege({ ...goodCollege, acceptance_rate: "0" }).errors.acceptance_rate), true);

// --- summary ---
const students = [
  { id: 1, name: "A", gpa: 3.0, sat: 1200, major: "Law" },
  { id: 2, name: "B", gpa: 4.0, sat: null, major: "Law" },
  { id: 3, name: "C", gpa: 3.5, sat: 1400, major: "Design" },
];
const apps = [
  { student_id: 1, college_id: 1, category: "Safety", status: "Accepted" },
  { student_id: 1, college_id: 2, category: "Reach", status: "Rejected" },
  { student_id: 2, college_id: 1, category: "Target", status: "Accepted" },
  { student_id: 2, college_id: 1, category: "Reach", status: "Planned" },
];
const sum = L.summarize(students, [{ id: 1, name: "One" }, { id: 2, name: "Two" }], apps);
check("summary average GPA", sum.avgGpa, 3.5);
check("summary average SAT (only students with SAT)", sum.avgSat, 1300);
check("summary acceptance rate = accepted / decided", sum.acceptanceRate, 67);
check("summary by status", sum.byStatus, { Planned: 1, Applied: 0, Accepted: 2, Rejected: 1 });
check("summary top college", sum.topColleges[0], { name: "One", count: 3 });
check("students with no applications", sum.noApplications, ["C"]);
check("students without a safety college", sum.noSafety, ["B"]);
check("popular majors", sum.popularMajors[0], { name: "Law", count: 2 });

console.log(failed === 0 ? "\nAll tests passed" : "\n" + failed + " test(s) failed");
process.exit(failed === 0 ? 0 : 1);
