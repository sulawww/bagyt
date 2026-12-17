// db.js - every database call is here. The rest of the app never talks to Supabase directly.

const DB_READY = SUPABASE_URL.startsWith("https://") && !SUPABASE_KEY.startsWith("PASTE_");
const client = DB_READY && window.supabase ? window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY) : null;

// Turns a Supabase error into a short message a user can understand
function friendlyError(error) {
  const code = error && error.code;
  if (code === "23505") return "This already exists (duplicate).";
  if (code === "23503") return "This record is linked to something that does not exist any more.";
  if (code === "23514") return "A value is outside the allowed range.";
  if (code === "42501") return "The database did not allow this action.";
  if (code === "PGRST116") return "The record was not found. Reload the page.";
  const text = (error && error.message) || String(error);
  if (/Failed to fetch|NetworkError|network/i.test(text)) return "No connection to the database. Check your internet.";
  return text;
}

async function run(query) {
  if (!client) throw new Error("The database is not set up yet: paste the Supabase URL and key into js/config.js.");
  const { data, error } = await query;
  if (error) throw new Error(friendlyError(error));
  return data;
}

// Numbers come back from PostgreSQL "numeric" columns; make sure they are JS numbers
function numOrNull(v) {
  return v === null || v === undefined ? null : Number(v);
}

function cleanCollege(c) {
  return {
    ...c,
    avg_gpa: Number(c.avg_gpa),
    sat_25: Number(c.sat_25),
    sat_75: Number(c.sat_75),
    ielts_min: numOrNull(c.ielts_min),
    acceptance_rate: Number(c.acceptance_rate),
    tuition_usd: Number(c.tuition_usd),
    majors: c.majors || [],
  };
}

function cleanStudent(s) {
  return {
    ...s,
    gpa: Number(s.gpa),
    sat: numOrNull(s.sat),
    ielts: numOrNull(s.ielts),
    activities: Number(s.activities),
    budget_usd: Number(s.budget_usd),
  };
}

const DB = {
  // colleges
  async listColleges() {
    return (await run(client.from("colleges").select("*").order("name"))).map(cleanCollege);
  },
  async addCollege(college) {
    return cleanCollege(await run(client.from("colleges").insert(college).select().single()));
  },
  async updateCollege(id, college) {
    return cleanCollege(await run(client.from("colleges").update(college).eq("id", id).select().single()));
  },

  // students
  async listStudents() {
    return (await run(client.from("students").select("*").order("name"))).map(cleanStudent);
  },
  async addStudent(student) {
    return cleanStudent(await run(client.from("students").insert(student).select().single()));
  },
  async updateStudent(id, student) {
    return cleanStudent(await run(client.from("students").update(student).eq("id", id).select().single()));
  },
  async deleteStudent(id) {
    await run(client.from("students").delete().eq("id", id)); // their applications are deleted too (on delete cascade)
  },

  // applications (student <-> college)
  async listApplications() {
    return run(client.from("applications").select("*").order("created_at", { ascending: true }));
  },
  async addApplication(studentId, collegeId, category) {
    return run(client.from("applications")
      .insert({ student_id: studentId, college_id: collegeId, category: category, status: "Planned" })
      .select().single());
  },
  async setApplicationStatus(id, status) {
    return run(client.from("applications").update({ status: status }).eq("id", id).select().single());
  },
  async deleteApplication(id) {
    await run(client.from("applications").delete().eq("id", id));
  },
};
