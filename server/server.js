// خادم Node.js: يخدم ملفات طبقة العرض (client/) ويستقبل طلبات JSON على /api/tasks
// التشغيل من مجلد المشروع الرئيسي:  node server/server.js

const http = require("http");
const fs = require("fs");
const path = require("path");
const logic = require("./logic");

const PORT = Number(process.env.PORT) || 3000; // المنفذ الافتراضي 3000
const CLIENT_DIR = path.join(__dirname, "..", "client");

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
};

function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(payload));
}

function sendText(res, statusCode, text) {
  res.writeHead(statusCode, { "Content-Type": "text/plain; charset=utf-8" });
  res.end(text);
}

// قراءة جسم الطلب وتحويله من JSON إلى كائن
function parseBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on("data", (chunk) => chunks.push(chunk));
    req.on("error", reject);
    req.on("end", () => {
      const raw = Buffer.concat(chunks).toString("utf8").trim();
      if (!raw) return resolve({});

      try {
        const parsed = JSON.parse(raw);
        resolve(parsed && typeof parsed === "object" ? parsed : {});
      } catch {
        const error = new Error("صيغة JSON غير صحيحة في الطلب.");
        error.statusCode = 400;
        reject(error);
      }
    });
  });
}

// مسارات واجهة البرمجة (API)
async function handleApi(req, res, urlPath) {
  if (urlPath === "/api/tasks") {
    if (req.method === "GET") {
      return sendJson(res, 200, logic.getAllTasks());
    }
    if (req.method === "POST") {
      const body = await parseBody(req);
      return sendJson(res, 201, { task: logic.createTask(body.title) });
    }
    return sendJson(res, 405, { error: "الطريقة غير مدعومة على هذا المسار." });
  }

  const toggleMatch = urlPath.match(/^\/api\/tasks\/(\d+)\/toggle$/);
  if (toggleMatch) {
    if (req.method === "PATCH") {
      return sendJson(res, 200, { task: logic.toggleTask(Number(toggleMatch[1])) });
    }
    return sendJson(res, 405, { error: "الطريقة غير مدعومة على هذا المسار." });
  }

  const idMatch = urlPath.match(/^\/api\/tasks\/(\d+)$/);
  if (idMatch) {
    if (req.method === "DELETE") {
      return sendJson(res, 200, logic.deleteTask(Number(idMatch[1])));
    }
    return sendJson(res, 405, { error: "الطريقة غير مدعومة على هذا المسار." });
  }

  return sendJson(res, 404, { error: "المسار غير موجود في واجهة البرمجة." });
}

// تقديم ملفات طبقة العرض من مجلد client/
function serveStaticFile(urlPath, res) {
  let reqPath;
  try {
    reqPath = decodeURIComponent(urlPath);
  } catch {
    return sendText(res, 400, "طلب غير صالح");
  }
  if (reqPath.endsWith("/")) reqPath += "index.html";

  const filePath = path.join(CLIENT_DIR, reqPath);

  // منع الوصول إلى أي ملف خارج مجلد client/
  if (!filePath.startsWith(CLIENT_DIR + path.sep)) {
    return sendText(res, 403, "Forbidden");
  }

  fs.readFile(filePath, (err, content) => {
    if (err) return sendText(res, 404, "الملف غير موجود");

    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, { "Content-Type": MIME_TYPES[ext] || "application/octet-stream" });
    res.end(content);
  });
}

const server = http.createServer(async (req, res) => {
  const urlPath = req.url.split("?")[0];
  const isApi = urlPath === "/api" || urlPath.startsWith("/api/");

  if (isApi) {
    res.on("finish", () => console.log(`${req.method} ${urlPath} -> ${res.statusCode}`));
  }

  try {
    if (isApi) return await handleApi(req, res, urlPath);
    return serveStaticFile(urlPath, res);
  } catch (err) {
    if (!err.statusCode || err.statusCode >= 500) console.error(err);
    return sendJson(res, err.statusCode || 500, {
      error: err.statusCode ? err.message : "حدث خطأ داخلي في الخادم.",
    });
  }
});

server.on("error", (err) => {
  if (err.code === "EADDRINUSE") {
    console.error(`المنفذ ${PORT} مستخدم بالفعل. أغلق البرنامج الذي يستخدمه ثم أعد التشغيل.`);
  } else {
    console.error(err);
  }
  process.exit(1);
});

// إنشاء مجلد data وملف tasks.json عند بدء التشغيل إن لم يكونا موجودين
logic.ensureDataFile();

server.listen(PORT, () => {
  console.log(`الخادم يعمل الآن على: http://localhost:${PORT}`);
  console.log(`ملف البيانات: ${logic.DATA_FILE}`);
});
