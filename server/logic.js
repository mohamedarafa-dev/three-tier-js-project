// طبقة المنطق (Business Logic Layer)
// مسؤولة عن قواعد العمل والتحقق من المدخلات، والتعامل مع طبقة البيانات (data/tasks.json)

const fs = require("fs");
const path = require("path");

const DATA_DIR = path.join(__dirname, "..", "data");
const DATA_FILE = path.join(DATA_DIR, "tasks.json");

// القيم الابتدائية التي تُكتب عند إنشاء ملف البيانات لأول مرة
const INITIAL_TASKS = [
  { id: 1, title: "مراجعة درس الهيكلة ثلاثية الطبقات", completed: false },
  { id: 2, title: "تجربة إرسال طلب Fetch بين العميل والخادم", completed: true },
];

function createError(message, statusCode) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

// إنشاء مجلد data وملف tasks.json تلقائياً إذا لم يكونا موجودين (أو كان الملف فارغاً)
function ensureDataFile() {
  fs.mkdirSync(DATA_DIR, { recursive: true });

  if (!fs.existsSync(DATA_FILE) || fs.statSync(DATA_FILE).size === 0) {
    writeTasks(INITIAL_TASKS);
  }
}

// قراءة المهام من طبقة البيانات
function readTasks() {
  ensureDataFile();

  // إزالة علامة BOM إن وُجدت (تضيفها بعض محررات Windows)
  const raw = fs.readFileSync(DATA_FILE, "utf8").replace(/^﻿/, "");

  let tasks;
  try {
    tasks = JSON.parse(raw);
  } catch {
    throw createError("ملف البيانات data/tasks.json يحتوي على JSON غير صالح.", 500);
  }

  if (!Array.isArray(tasks)) {
    throw createError("ملف البيانات data/tasks.json يجب أن يحتوي على مصفوفة مهام.", 500);
  }

  return tasks;
}

// حفظ المهام في طبقة البيانات
function writeTasks(tasks) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(tasks, null, 2), "utf8");
}

// GET: جميع المهام مع إحصائية بسيطة
function getAllTasks() {
  const tasks = readTasks();
  const completedCount = tasks.filter((t) => t.completed).length;

  return {
    tasks,
    stats: {
      total: tasks.length,
      completed: completedCount,
      remaining: tasks.length - completedCount,
    },
  };
}

// POST: إضافة مهمة جديدة بعد التحقق من أن العنوان حرفان على الأقل
function createTask(title) {
  if (typeof title !== "string" || title.trim().length < 2) {
    throw createError("عنوان المهمة يجب أن يكون حرفين على الأقل.", 400);
  }

  const tasks = readTasks();
  const nextId = tasks.length > 0 ? Math.max(...tasks.map((t) => t.id)) + 1 : 1;

  const newTask = {
    id: nextId,
    title: title.trim(),
    completed: false,
  };

  tasks.push(newTask);
  writeTasks(tasks);
  return newTask;
}

// PATCH: تبديل حالة الإنجاز لمهمة محددة
function toggleTask(id) {
  const tasks = readTasks();
  const task = tasks.find((t) => t.id === id);

  if (!task) {
    throw createError("المهمة غير موجودة.", 404);
  }

  task.completed = !task.completed;
  writeTasks(tasks);
  return task;
}

// DELETE: حذف مهمة بالمعرّف
function deleteTask(id) {
  const tasks = readTasks();
  const filtered = tasks.filter((t) => t.id !== id);

  if (filtered.length === tasks.length) {
    throw createError("المهمة غير موجودة لحذفها.", 404);
  }

  writeTasks(filtered);
  return { deletedId: id };
}

module.exports = {
  DATA_FILE,
  ensureDataFile,
  getAllTasks,
  createTask,
  toggleTask,
  deleteTask,
};
