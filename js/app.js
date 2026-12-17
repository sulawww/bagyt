// app.js - page code: draws the pages and handles clicks.
// Rules are in logic.js, database calls are in db.js.

const state = {
  students: [],
  colleges: [],
  applications: [],
  currentId: null,        // the student we are working with
  editingCollegeId: null, // college being edited (null = adding a new one)
  loaded: false,
};

const VIEWS = ["profile", "matches", "list", "colleges", "summary"];
const $ = (id) => document.getElementById(id);

// ---------- small helpers ----------

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = text; // textContent: user text can't inject HTML
  return node;
}

function money(n) {
  return "$" + Number(n).toLocaleString("en-US");
}

function remember(key, value) {
  try { localStorage.setItem(key, value); } catch (e) { /* storage blocked: ignore */ }
}

function recall(key) {
  try { return localStorage.getItem(key); } catch (e) { return null; }
}

function currentStudent() {
  return state.students.find((s) => s.id === state.currentId) || null;
}

function collegeById(id) {
  return state.colleges.find((c) => c.id === id) || null;
}

function myApplications() {
  return state.applications.filter((a) => a.student_id === state.currentId);
}

function fillSelect(select, values, firstOption) {
  select.replaceChildren();
  if (firstOption) select.append(new Option(firstOption.label, firstOption.value));
  values.forEach((v) => select.append(new Option(v, v)));
}

// ---------- messages and states ----------

function showMsg(id, text, type) {
  const m = $(id);
  m.textContent = text;
  m.className = "msg " + (type || "");
}

let bannerTimer = null;

function banner(text, type, retry) {
  const b = $("globalStatus");
  clearTimeout(bannerTimer);
  if (!text) { b.hidden = true; return; }
  if (type === "ok") bannerTimer = setTimeout(() => { b.hidden = true; }, 5000); // success hides itself
  b.hidden = false;
  b.className = "banner " + (type || "");
  b.replaceChildren(el("span", "", text));
  if (retry) {
    const btn = el("button", "btn small", "Try again");
    btn.type = "button";
    btn.addEventListener("click", loadAll);
    b.append(btn);
  }
}

function stateBox(container, text, type, action) {
  const box = el("div", "state " + (type || ""));
  box.append(el("p", "", text));
  if (action) {
    const btn = el("button", "btn", action.label);
    btn.type = "button";
    btn.addEventListener("click", action.onClick);
    box.append(btn);
  }
  container.replaceChildren(box);
}

function showFieldErrors(form, errors) {
  form.querySelectorAll(".error").forEach((p) => { p.textContent = errors[p.dataset.for] || ""; });
  form.querySelectorAll("[name]").forEach((input) => {
    if (errors[input.name]) input.setAttribute("aria-invalid", "true");
    else input.removeAttribute("aria-invalid");
  });
}

function setBusy(button, busy, busyText) {
  if (busy) {
    button.dataset.label = button.textContent;
    button.textContent = busyText;
    button.disabled = true;
  } else {
    button.textContent = button.dataset.label || button.textContent;
    button.disabled = false;
  }
}

function badge(category) {
  return el("span", "badge " + category.toLowerCase(), category);
}

// ---------- navigation ----------

function currentView() {
  const name = location.hash.replace("#", "");
  return VIEWS.includes(name) ? name : "profile";
}

function showView() {
  const view = currentView();
  VIEWS.forEach((v) => { $("view-" + v).hidden = v !== view; });
  document.querySelectorAll(".tab").forEach((t) => {
    if (t.dataset.view === view) t.setAttribute("aria-current", "page");
    else t.removeAttribute("aria-current");
  });
  render();
}

function goTo(view) {
  if (location.hash === "#" + view) showView();
  else location.hash = view;
}

function render() {
  renderStudentPicker();
  const view = currentView();
  if (view === "profile") renderProfile();
  if (view === "matches") renderMatches();
  if (view === "list") renderList();
  if (view === "colleges") renderColleges();
  if (view === "summary") renderSummary();
}

// ---------- student picker (top right) ----------

function renderStudentPicker() {
  const select = $("currentStudent");
  fillSelect(select, [], { label: "+ New student", value: "" });
  state.students.forEach((s) => select.append(new Option(s.name, String(s.id))));
  select.value = state.currentId ? String(state.currentId) : "";
}

function chooseStudent(id) {
  state.currentId = id;
  remember("bagyt_student", id ? String(id) : "");
  render();
}

// ---------- PROFILE ----------

function renderProfile() {
  const form = $("studentForm");
  const s = currentStudent();
  $("profileTitle").textContent = s ? "Profile: " + s.name : "New student";
  form.elements.name.value = s ? s.name : "";
  form.elements.gpa.value = s ? s.gpa : "";
  form.elements.sat.value = s && s.sat !== null ? s.sat : "";
  form.elements.ielts.value = s && s.ielts !== null ? s.ielts : "";
  form.elements.activities.value = s ? s.activities : "";
  form.elements.leadership.checked = s ? s.leadership : false;
  form.elements.major.value = s ? s.major : MAJORS[0];
  form.elements.country.value = s ? s.country : "Any";
  form.elements.budget_usd.value = s ? s.budget_usd : "";
  $("deleteStudent").hidden = !s;
  showFieldErrors(form, {});
}

async function saveStudent(event) {
  event.preventDefault();
  const form = $("studentForm");
  const raw = {
    name: form.elements.name.value,
    gpa: form.elements.gpa.value,
    sat: form.elements.sat.value,
    ielts: form.elements.ielts.value,
    activities: form.elements.activities.value,
    leadership: form.elements.leadership.checked,
    major: form.elements.major.value,
    country: form.elements.country.value,
    budget_usd: form.elements.budget_usd.value,
  };
  const check = validateStudent(raw);
  showFieldErrors(form, check.errors);
  if (!check.ok) {
    showMsg("profileMsg", "Please fix the fields marked in red. Nothing was saved.", "bad");
    return;
  }

  const button = $("saveStudent");
  setBusy(button, true, "Saving...");
  try {
    if (state.currentId) {
      const updated = await DB.updateStudent(state.currentId, check.value);
      state.students = state.students.map((s) => (s.id === updated.id ? updated : s));
      showMsg("profileMsg", "Profile updated. Open Matches to see your colleges.", "ok");
    } else {
      const created = await DB.addStudent(check.value);
      state.students.push(created);
      state.students.sort((a, b) => a.name.localeCompare(b.name));
      state.currentId = created.id;
      remember("bagyt_student", String(created.id));
      showMsg("profileMsg", "Profile saved. Open Matches to see your colleges.", "ok");
    }
    renderStudentPicker();
    $("profileTitle").textContent = "Profile: " + check.value.name;
    $("deleteStudent").hidden = false;
  } catch (err) {
    showMsg("profileMsg", "Could not save: " + err.message, "bad");
  } finally {
    setBusy(button, false);
  }
}

async function deleteStudent() {
  const s = currentStudent();
  if (!s) return;
  if (!confirm("Delete " + s.name + " and their application list?")) return;
  const button = $("deleteStudent");
  setBusy(button, true, "Deleting...");
  try {
    await DB.deleteStudent(s.id);
    state.students = state.students.filter((x) => x.id !== s.id);
    state.applications = state.applications.filter((a) => a.student_id !== s.id);
    chooseStudent(null);
    showMsg("profileMsg", s.name + " was deleted.", "ok");
  } catch (err) {
    showMsg("profileMsg", "Could not delete: " + err.message, "bad");
  } finally {
    setBusy(button, false);
  }
}

// ---------- MATCHES ----------

function needStudent(container) {
  stateBox(container, "Choose a student at the top, or create a profile first.", "", {
    label: "Create a profile",
    onClick: () => { chooseStudent(null); goTo("profile"); },
  });
}

function renderMatches() {
  const groups = $("matchGroups");
  const s = currentStudent();
  $("suggested").replaceChildren();
  if (!state.loaded) { $("matchesInfo").textContent = ""; stateBox(groups, "Loading colleges..."); return; }
  if (!s) { $("matchesInfo").textContent = ""; needStudent(groups); return; }

  const withinBudget = $("withinBudget").checked;
  const matches = recommend(s, state.colleges, { withinBudget: withinBudget });
  $("matchesInfo").textContent = matches.length + " colleges teach " + s.major +
    (s.country === "Any" ? "" : " in " + s.country) +
    (withinBudget ? " and cost up to " + money(s.budget_usd) + " a year." : ".");

  if (matches.length === 0) {
    stateBox(groups, "No colleges match yet. Try turning off \"Only within my budget\" or choose Any country in your profile.", "", {
      label: "Edit profile",
      onClick: () => goTo("profile"),
    });
    return;
  }

  const listed = new Set(myApplications().map((a) => a.college_id));

  // suggested balanced list
  const picks = balancedList(matches);
  if (picks.length > 0) {
    const box = el("div", "card suggested");
    box.append(el("h2", "", "Suggested list"));
    box.append(el("p", "muted", "A balanced start: up to 2 Reach, 3 Target and 2 Safety colleges."));
    const ul = el("ul", "pick-list");
    picks.forEach((m) => {
      const li = el("li");
      li.append(badge(m.category), el("span", "pick-name", m.college.name), el("span", "muted", "fit " + m.score));
      ul.append(li);
    });
    box.append(ul);
    $("suggested").append(box);
  }

  // three columns
  const columns = CATEGORIES.map((category) => {
    const col = el("div", "group");
    const items = matches.filter((m) => m.category === category);
    const head = el("h2", "group-title");
    head.append(badge(category), el("span", "muted", " " + items.length));
    col.append(head);
    if (items.length === 0) col.append(el("p", "muted small", "No " + category + " colleges."));
    items.forEach((m) => col.append(matchCard(m, listed.has(m.college.id))));
    return col;
  });
  groups.replaceChildren(...columns);
}

function matchCard(m, inList) {
  const c = m.college;
  const card = el("article", "match");
  card.append(el("h3", "", c.name), el("p", "muted small", c.city + ", " + c.country));

  const bar = el("div", "fit");
  const fill = el("span", "fit-fill " + m.category.toLowerCase());
  fill.style.width = m.score + "%";
  bar.append(fill);
  card.append(el("p", "small", "Fit score " + m.score + " / 100"), bar);

  const facts = el("ul", "facts");
  facts.append(
    el("li", "", "Accepts " + c.acceptance_rate + "%"),
    el("li", "", money(c.tuition_usd) + " / year"),
    el("li", "", "Avg GPA " + c.avg_gpa.toFixed(2)),
    el("li", "", "SAT " + c.sat_25 + "-" + c.sat_75)
  );
  card.append(facts);
  m.notes.forEach((n) => card.append(el("p", "note", n)));

  const btn = el("button", "btn small " + (inList ? "" : "primary"), inList ? "In your list" : "Add to my list");
  btn.type = "button";
  btn.disabled = inList;
  btn.addEventListener("click", () => addToList(m, btn));
  card.append(btn);
  return card;
}

async function addToList(m, button) {
  setBusy(button, true, "Adding...");
  try {
    const app = await DB.addApplication(state.currentId, m.college.id, m.category);
    state.applications.push(app);
    banner(m.college.name + " was added to your list as " + m.category + ".", "ok");
    renderMatches();
  } catch (err) {
    banner("Could not add " + m.college.name + ": " + err.message, "bad");
    setBusy(button, false);
  }
}

// ---------- MY LIST ----------

function renderList() {
  const area = $("listArea");
  const s = currentStudent();
  $("listAdvice").replaceChildren();
  if (!state.loaded) { stateBox(area, "Loading your list..."); return; }
  if (!s) { needStudent(area); return; }

  const apps = myApplications();
  const info = listAdvice(apps);

  const adviceBox = el("div", "card soft");
  const counts = el("p", "counts");
  CATEGORIES.forEach((c) => counts.append(badge(c), el("span", "count", " " + info.count[c] + "  ")));
  adviceBox.append(counts);
  info.advice.forEach((a) => adviceBox.append(el("p", "note", a)));
  if (info.advice.length === 0) adviceBox.append(el("p", "ok-text", "Good balance of Reach, Target and Safety colleges."));
  $("listAdvice").append(adviceBox);

  if (apps.length === 0) {
    stateBox(area, "No colleges in your list yet.", "", { label: "See my matches", onClick: () => goTo("matches") });
    return;
  }

  const table = el("div", "rows");
  apps.forEach((a) => {
    const c = collegeById(a.college_id);
    const row = el("div", "row");
    const name = el("div", "row-main");
    name.append(el("strong", "", c ? c.name : "Unknown college"), el("span", "muted small", c ? c.city + ", " + c.country : ""));

    const statusLabel = el("label", "row-status");
    statusLabel.append(el("span", "sr-only", "Status for " + (c ? c.name : "college")));
    const select = el("select", "status-select status-" + a.status.toLowerCase());
    STATUSES.forEach((st) => select.append(new Option(st, st)));
    select.value = a.status;
    select.addEventListener("change", () => changeStatus(a, select));
    statusLabel.append(select);

    const remove = el("button", "btn small danger", "Remove");
    remove.type = "button";
    remove.addEventListener("click", () => removeApplication(a, remove));

    row.append(name, badge(a.category), statusLabel, remove);
    table.append(row);
  });
  area.replaceChildren(table);
}

async function changeStatus(app, select) {
  const old = app.status;
  select.disabled = true;
  try {
    const updated = await DB.setApplicationStatus(app.id, select.value);
    state.applications = state.applications.map((a) => (a.id === updated.id ? updated : a));
    showMsg("listMsg", "Status changed to " + updated.status + ".", "ok");
    renderList();
  } catch (err) {
    select.value = old;
    showMsg("listMsg", "Could not change status: " + err.message, "bad");
  } finally {
    select.disabled = false;
  }
}

async function removeApplication(app, button) {
  setBusy(button, true, "Removing...");
  try {
    await DB.deleteApplication(app.id);
    state.applications = state.applications.filter((a) => a.id !== app.id);
    const c = collegeById(app.college_id);
    showMsg("listMsg", (c ? c.name : "College") + " was removed from your list.", "ok");
    renderList();
  } catch (err) {
    showMsg("listMsg", "Could not remove: " + err.message, "bad");
    setBusy(button, false);
  }
}

// ---------- COLLEGES ----------

function renderColleges() {
  const list = $("collegeList");
  if (!state.loaded) { stateBox(list, "Loading colleges..."); $("collegeCount").textContent = ""; return; }

  const text = $("collegeSearch").value.trim().toLowerCase();
  const country = $("collegeCountry").value;
  const major = $("collegeMajor").value;
  const found = state.colleges.filter((c) =>
    (!text || c.name.toLowerCase().includes(text) || c.city.toLowerCase().includes(text)) &&
    (!country || c.country === country) &&
    (!major || c.majors.includes(major)));

  $("collegeCount").textContent = "Showing " + found.length + " of " + state.colleges.length + " colleges.";
  if (state.colleges.length === 0) { stateBox(list, "No colleges yet. Add the first one."); return; }
  if (found.length === 0) { stateBox(list, "Nothing found. Try another name, country or major."); return; }

  list.replaceChildren(...found.map((c) => {
    const card = el("article", "college");
    card.append(el("h3", "", c.name), el("p", "muted small", c.city + ", " + c.country));
    const chips = el("div", "chips static");
    c.majors.forEach((m) => chips.append(el("span", "chip", m)));
    card.append(chips);
    const facts = el("ul", "facts");
    facts.append(
      el("li", "", "Accepts " + c.acceptance_rate + "%"),
      el("li", "", money(c.tuition_usd) + " / year"),
      el("li", "", "Avg GPA " + c.avg_gpa.toFixed(2)),
      el("li", "", "SAT " + c.sat_25 + "-" + c.sat_75),
      el("li", "", c.ielts_min === null ? "No IELTS minimum" : "IELTS " + c.ielts_min + "+")
    );
    card.append(facts);
    const edit = el("button", "btn small", "Edit");
    edit.type = "button";
    edit.addEventListener("click", () => openCollegeForm(c));
    card.append(edit);
    return card;
  }));
}

function openCollegeForm(college) {
  const form = $("collegeForm");
  state.editingCollegeId = college ? college.id : null;
  $("collegeFormTitle").textContent = college ? "Edit " + college.name : "Add a college";
  form.elements.name.value = college ? college.name : "";
  form.elements.country.value = college ? college.country : COUNTRIES[0];
  form.elements.city.value = college ? college.city : "";
  form.querySelectorAll("#c-majors input").forEach((box) => { box.checked = college ? college.majors.includes(box.value) : false; });
  form.elements.avg_gpa.value = college ? college.avg_gpa : "";
  form.elements.sat_25.value = college ? college.sat_25 : "";
  form.elements.sat_75.value = college ? college.sat_75 : "";
  form.elements.ielts_min.value = college && college.ielts_min !== null ? college.ielts_min : "";
  form.elements.acceptance_rate.value = college ? college.acceptance_rate : "";
  form.elements.tuition_usd.value = college ? college.tuition_usd : "";
  showFieldErrors(form, {});
  showMsg("collegeMsg", "", "");
  form.hidden = false;
  $("toggleCollegeForm").hidden = true;
  form.elements.name.focus();
  form.scrollIntoView({ behavior: "smooth", block: "start" });
}

function closeCollegeForm() {
  $("collegeForm").hidden = true;
  $("toggleCollegeForm").hidden = false;
  state.editingCollegeId = null;
}

async function saveCollege(event) {
  event.preventDefault();
  const form = $("collegeForm");
  const raw = {
    name: form.elements.name.value,
    country: form.elements.country.value,
    city: form.elements.city.value,
    majors: [...form.querySelectorAll("#c-majors input:checked")].map((b) => b.value),
    avg_gpa: form.elements.avg_gpa.value,
    sat_25: form.elements.sat_25.value,
    sat_75: form.elements.sat_75.value,
    ielts_min: form.elements.ielts_min.value,
    acceptance_rate: form.elements.acceptance_rate.value,
    tuition_usd: form.elements.tuition_usd.value,
  };
  const check = validateCollege(raw);
  showFieldErrors(form, check.errors);
  if (!check.ok) {
    showMsg("collegeMsg", "Please fix the fields marked in red. Nothing was saved.", "bad");
    return;
  }

  const button = $("saveCollege");
  setBusy(button, true, "Saving...");
  try {
    if (state.editingCollegeId) {
      const updated = await DB.updateCollege(state.editingCollegeId, check.value);
      state.colleges = state.colleges.map((c) => (c.id === updated.id ? updated : c));
      banner(updated.name + " was updated.", "ok");
    } else {
      const created = await DB.addCollege(check.value);
      state.colleges.push(created);
      banner(created.name + " was added.", "ok");
    }
    state.colleges.sort((a, b) => a.name.localeCompare(b.name));
    closeCollegeForm();
    renderColleges();
  } catch (err) {
    showMsg("collegeMsg", "Could not save: " + err.message, "bad");
  } finally {
    setBusy(button, false);
  }
}

// ---------- SUMMARY ----------

function bars(container, items, emptyText) {
  if (items.length === 0 || items.every((i) => i.value === 0)) {
    stateBox(container, emptyText || "No data yet.");
    return;
  }
  const max = Math.max(...items.map((i) => i.value), 1);
  const list = el("div", "bars");
  items.forEach((i) => {
    const row = el("div", "bar-row");
    const track = el("div", "bar-track");
    const fill = el("span", "bar-fill " + (i.cls || ""));
    fill.style.width = (i.value / max) * 100 + "%";
    track.append(fill);
    row.append(el("span", "bar-label", i.label), track, el("span", "bar-value", String(i.value)));
    list.append(row);
  });
  container.replaceChildren(list);
}

function renderSummary() {
  if (!state.loaded) { stateBox($("kpis"), "Loading numbers..."); return; }
  const s = summarize(state.students, state.colleges, state.applications);

  const tiles = [
    ["Students", s.students],
    ["Colleges", s.colleges],
    ["Applications", s.applications],
    ["Average GPA", s.avgGpa === null ? "-" : s.avgGpa.toFixed(2)],
    ["Average SAT", s.avgSat === null ? "-" : s.avgSat],
    ["Acceptance rate", s.acceptanceRate === null ? "-" : s.acceptanceRate + "%"],
  ];
  $("kpis").replaceChildren(...tiles.map(([label, value]) => {
    const tile = el("div", "kpi");
    tile.append(el("span", "kpi-value", String(value)), el("span", "kpi-label", label));
    return tile;
  }));

  bars($("chartStatus"), STATUSES.map((st) => ({ label: st, value: s.byStatus[st], cls: "status-" + st.toLowerCase() })), "No applications yet.");
  bars($("chartCategory"), CATEGORIES.map((c) => ({ label: c, value: s.byCategory[c], cls: c.toLowerCase() })), "No applications yet.");
  bars($("chartColleges"), s.topColleges.map((c) => ({ label: c.name, value: c.count })), "No applications yet.");
  bars($("chartMajors"), s.popularMajors.map((m) => ({ label: m.name, value: m.count })), "No students yet.");

  const box = $("attention");
  box.replaceChildren();
  const addGroup = (title, names) => {
    const group = el("div", "attention-group");
    group.append(el("h3", "", title + " (" + names.length + ")"));
    if (names.length === 0) { group.append(el("p", "ok-text small", "Nobody. Good!")); box.append(group); return; }
    const ul = el("ul", "name-list");
    names.forEach((name) => {
      const student = state.students.find((x) => x.name === name);
      const li = el("li");
      const link = el("button", "link", name);
      link.type = "button";
      link.addEventListener("click", () => { chooseStudent(student ? student.id : null); goTo("list"); });
      li.append(link);
      ul.append(li);
    });
    group.append(ul);
    box.append(group);
  };
  addGroup("No colleges in their list", s.noApplications);
  addGroup("No Safety college", s.noSafety);
}

// ---------- start ----------

async function loadAll() {
  if (!DB_READY) {
    banner("Setup needed: paste the Supabase URL and publishable key into js/config.js.", "bad");
    state.loaded = true;
    render();
    return;
  }
  banner("Loading data...", "info");
  try {
    const [students, colleges, applications] = await Promise.all([
      DB.listStudents(), DB.listColleges(), DB.listApplications(),
    ]);
    state.students = students;
    state.colleges = colleges;
    state.applications = applications;
    const saved = Number(recall("bagyt_student"));
    state.currentId = students.some((s) => s.id === saved) ? saved : null;
    state.loaded = true;
    banner("");
  } catch (err) {
    banner("Could not load data: " + err.message, "bad", true);
  }
  render();
}

function setup() {
  // dropdowns
  fillSelect($("s-major"), MAJORS);
  fillSelect($("s-country"), COUNTRIES, { label: "Any country", value: "Any" });
  fillSelect($("c-country"), COUNTRIES);
  fillSelect($("collegeCountry"), COUNTRIES, { label: "All countries", value: "" });
  fillSelect($("collegeMajor"), MAJORS, { label: "All majors", value: "" });
  MAJORS.forEach((m) => {
    const label = el("label", "chip-check");
    const box = el("input");
    box.type = "checkbox";
    box.value = m;
    label.append(box, document.createTextNode(" " + m));
    $("c-majors").append(label);
  });

  // events
  document.querySelectorAll(".tab").forEach((t) => t.addEventListener("click", () => goTo(t.dataset.view)));
  window.addEventListener("hashchange", showView);
  $("currentStudent").addEventListener("change", (e) => {
    chooseStudent(e.target.value ? Number(e.target.value) : null);
    if (!e.target.value) goTo("profile");
  });
  $("studentForm").addEventListener("submit", saveStudent);
  $("newStudent").addEventListener("click", () => { chooseStudent(null); showMsg("profileMsg", "", ""); $("s-name").focus(); });
  $("deleteStudent").addEventListener("click", deleteStudent);
  $("withinBudget").addEventListener("change", renderMatches);
  $("toggleCollegeForm").addEventListener("click", () => openCollegeForm(null));
  $("cancelCollege").addEventListener("click", closeCollegeForm);
  $("collegeForm").addEventListener("submit", saveCollege);
  ["collegeSearch", "collegeCountry", "collegeMajor"].forEach((id) => $(id).addEventListener("input", renderColleges));

  showView();
  loadAll();
}

setup();
