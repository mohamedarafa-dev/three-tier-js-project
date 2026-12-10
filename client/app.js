// طبقة العرض (Presentation Layer)
// تتواصل مع طبقة المنطق عبر Fetch وJSON وتعرض كل طلب واستجابة في سجل الاتصال الحي

const taskForm = document.getElementById("taskForm");
const taskInput = document.getElementById("taskInput");
const tasksList = document.getElementById("tasksList");
const feedbackMsg = document.getElementById("feedbackMsg");
const networkLog = document.getElementById("networkLog");
const clearLogsBtn = document.getElementById("clearLogsBtn");

const totalCountEl = document.getElementById("totalCount");
const completedCountEl = document.getElementById("completedCount");
const remainingCountEl = document.getElementById("remainingCount");

function setFeedback(text, type = "") {
  feedbackMsg.textContent = text;
  feedbackMsg.className = `feedback ${type}`.trim();
}

function createJsonBlock(label, value) {
  const wrapper = document.createElement("div");
  const strong = document.createElement("strong");
  strong.textContent = label;
  const pre = document.createElement("pre");
  pre.textContent = JSON.stringify(value, null, 2);
  wrapper.append(strong, pre);
  return wrapper;
}

// إضافة بطاقة إلى سجل الاتصال الحي (Request / Response)
// تُبنى العناصر عبر textContent حتى لا يُنفَّذ أي نص يكتبه المستخدم كـ HTML
function appendLog({ method, url, status, requestBody, responseBody, isError = false }) {
  const card = document.createElement("div");
  card.className = isError ? "log-card error-log" : "log-card";

  const meta = document.createElement("div");
  meta.className = "log-meta";

  const route = document.createElement("span");
  route.textContent = `${method} ${url}`;

  const info = document.createElement("span");
  const time = new Date().toLocaleTimeString("ar-EG");
  info.textContent = `${status ? `HTTP ${status}` : "No Response"} • ${time}`;

  meta.append(route, info);
  card.appendChild(meta);

  if (requestBody !== undefined) {
    card.appendChild(createJsonBlock("Request Body:", requestBody));
  }
  card.appendChild(createJsonBlock("Response JSON:", responseBody));

  networkLog.prepend(card);
}

// إرسال طلب إلى الخادم وتسجيله في سجل الاتصال، مع التعامل مع أخطاء الشبكة
async function apiRequest(method, url, requestBody) {
  const options = { method };
  if (requestBody !== undefined) {
    options.headers = { "Content-Type": "application/json" };
    options.body = JSON.stringify(requestBody);
  }

  let res;
  try {
    res = await fetch(url, options);
  } catch {
    const data = {
      error: "تعذر الاتصال بالخادم. شغّل الخادم ثم افتح الصفحة عبر http://localhost:3000",
    };
    appendLog({ method, url, status: 0, requestBody, responseBody: data, isError: true });
    return { ok: false, data };
  }

  let data;
  try {
    data = await res.json();
  } catch {
    data = { error: `استجابة غير متوقعة من الخادم (HTTP ${res.status}).` };
  }

  appendLog({ method, url, status: res.status, requestBody, responseBody: data, isError: !res.ok });
  return { ok: res.ok, data };
}

function renderStats(stats) {
  totalCountEl.textContent = stats.total;
  completedCountEl.textContent = stats.completed;
  remainingCountEl.textContent = stats.remaining;
}

function renderTasks(tasks) {
  tasksList.innerHTML = "";

  if (tasks.length === 0) {
    tasksList.innerHTML = `<li class="task-item"><span class="task-title">لا توجد مهام حالياً. أضف مهمة جديدة.</span></li>`;
    return;
  }

  tasks.forEach((task) => {
    const li = document.createElement("li");
    li.className = `task-item ${task.completed ? "done" : ""}`.trim();

    const titleSpan = document.createElement("span");
    titleSpan.className = "task-title";
    titleSpan.textContent = task.title;

    const actionsDiv = document.createElement("div");
    actionsDiv.className = "task-actions";

    const toggleBtn = document.createElement("button");
    toggleBtn.type = "button";
    toggleBtn.className = "toggle-btn";
    toggleBtn.textContent = task.completed ? "إلغاء الإنجاز" : "تم الإنجاز";
    toggleBtn.addEventListener("click", () => handleToggle(task.id));

    const deleteBtn = document.createElement("button");
    deleteBtn.type = "button";
    deleteBtn.className = "delete-btn";
    deleteBtn.textContent = "حذف";
    deleteBtn.addEventListener("click", () => handleDelete(task.id));

    actionsDiv.append(toggleBtn, deleteBtn);
    li.append(titleSpan, actionsDiv);
    tasksList.appendChild(li);
  });
}

// GET: جلب المهام والإحصائيات
async function fetchTasks() {
  const { ok, data } = await apiRequest("GET", "/api/tasks");

  if (ok) {
    renderTasks(data.tasks);
    renderStats(data.stats);
  } else {
    setFeedback(data.error || "تعذر جلب المهام.", "error");
  }
}

// PATCH: تبديل حالة الإنجاز
async function handleToggle(id) {
  const { ok, data } = await apiRequest("PATCH", `/api/tasks/${id}/toggle`);

  if (ok) {
    setFeedback("تم تحديث حالة المهمة وحفظها في طبقة البيانات.", "ok");
    await fetchTasks();
  } else {
    setFeedback(data.error || "تعذر تحديث المهمة.", "error");
  }
}

// DELETE: حذف مهمة
async function handleDelete(id) {
  const { ok, data } = await apiRequest("DELETE", `/api/tasks/${id}`);

  if (ok) {
    setFeedback("تم حذف المهمة بنجاح.", "ok");
    await fetchTasks();
  } else {
    setFeedback(data.error || "تعذر حذف المهمة.", "error");
  }
}

// POST: إضافة مهمة جديدة (التحقق من طول العنوان يتم في طبقة المنطق على الخادم)
taskForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const { ok, data } = await apiRequest("POST", "/api/tasks", { title: taskInput.value });

  if (ok) {
    taskInput.value = "";
    setFeedback("تمت إضافة المهمة وإرسالها إلى الخادم.", "ok");
    await fetchTasks();
  } else {
    setFeedback(data.error || "بيانات غير صالحة.", "error");
  }
});

clearLogsBtn.addEventListener("click", () => {
  networkLog.innerHTML = "";
});

// تحميل المهام عند فتح الصفحة
fetchTasks();
