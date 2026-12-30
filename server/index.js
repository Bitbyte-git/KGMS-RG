import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MongoClient } from 'mongodb';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
try {
  process.loadEnvFile(path.join(ROOT_DIR, '.env'));
} catch {
  // .env is optional
}

const DIST_DIR = path.join(ROOT_DIR, 'dist');
const PORT = Number(process.env.PORT || 3001);
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017';
const MONGODB_DB = process.env.MONGODB_DB || 'kgms_rg';

let client;
let attendeesCol;
let responsesCol;

async function connectMongo() {
  if (attendeesCol && responsesCol) return;
  client = new MongoClient(MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
  await client.connect();
  const db = client.db(MONGODB_DB);
  attendeesCol = db.collection('attendees');
  responsesCol = db.collection('responses');

  await responsesCol.createIndex({ phone_no: 1, question_id: 1 }, { unique: true });
}

function normalizePhone(raw) {
  return String(raw ?? '').trim().replace(/\s+/g, '');
}

function sendJson(res, status, data) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  });
  res.end(JSON.stringify(data));
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 1_000_000) {
        reject(new Error('Payload too large'));
        req.destroy();
      }
    });
    req.on('end', () => {
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new Error('Invalid JSON'));
      }
    });
    req.on('error', reject);
  });
}

async function getAttendeeWithResponses(phoneNo) {
  const attendee = await attendeesCol.findOne(
    { _id: phoneNo },
    { projection: { _id: 0 } }
  );
  if (!attendee) return null;

  const rows = await responsesCol
    .find({ phone_no: phoneNo }, { projection: { _id: 0, phone_no: 0 } })
    .toArray();

  return { attendee, rows };
}

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.json': 'application/json; charset=utf-8',
};

function tryServeStatic(req, res) {
  if (!fs.existsSync(DIST_DIR)) return false;
  const reqPath = (req.url || '/').split('?')[0];
  const safePath = path.normalize(reqPath).replace(/^(\.\.[/\\])+/, '');
  let filePath = path.join(DIST_DIR, safePath === '/' ? 'index.html' : safePath);

  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    filePath = path.join(DIST_DIR, 'index.html');
  }
  if (!fs.existsSync(filePath)) return false;

  const ext = path.extname(filePath);
  res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
  fs.createReadStream(filePath).pipe(res);
  return true;
}

const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, PUT, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    });
    return res.end();
  }

  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  const pathname = url.pathname;

  try {
    if (pathname.startsWith('/api/')) {
      try {
        await connectMongo();
      } catch (dbErr) {
        return sendJson(res, 503, {
          error: `MongoDB connection failed (${dbErr.message}). Check MONGODB_URI in .env.`,
        });
      }
    }

    if (req.method === 'GET' && pathname === '/api/health') {
      return sendJson(res, 200, { ok: true, db: MONGODB_DB });
    }

    if (req.method === 'GET' && pathname.startsWith('/api/attendees/')) {
      const phoneNo = normalizePhone(decodeURIComponent(pathname.slice('/api/attendees/'.length)));
      if (!phoneNo) return sendJson(res, 400, { error: 'Phone number is required.' });

      const data = await getAttendeeWithResponses(phoneNo);
      if (!data) return sendJson(res, 404, { error: 'Attendee not found.' });

      return sendJson(res, 200, {
        attendee: data.attendee,
        answeredCount: data.rows.filter((r) => Boolean(r.answer)).length,
        responses: data.rows,
      });
    }

    if (req.method === 'POST' && pathname === '/api/attendees/enter') {
      const body = await readJsonBody(req);
      const phoneNo = normalizePhone(body.phoneNo);
      const name = String(body.name ?? '').trim();
      const designation = String(body.designation ?? '').trim();

      if (!phoneNo || phoneNo.length < 5) {
        return sendJson(res, 400, { error: 'Please enter a valid phone number.' });
      }

      const now = new Date().toISOString();
      const existing = await attendeesCol.findOne({ _id: phoneNo });

      if (existing) {
        const nextName = name || existing.name;
        const nextDesignation = designation || existing.designation;
        await attendeesCol.updateOne(
          { _id: phoneNo },
          { $set: { name: nextName, designation: nextDesignation, updated_at: now } }
        );
        const updated = await getAttendeeWithResponses(phoneNo);
        return sendJson(res, 200, {
          isReturning: true,
          attendee: updated.attendee,
          responses: updated.rows,
        });
      }

      if (!name) {
        return sendJson(res, 400, { error: 'Please enter attendee name.' });
      }
      if (!designation) {
        return sendJson(res, 400, { error: 'Please enter designation.' });
      }

      await attendeesCol.insertOne({
        _id: phoneNo,
        phone_no: phoneNo,
        name,
        designation,
        attempt_count: 1,
        created_at: now,
        updated_at: now,
      });

      const created = await getAttendeeWithResponses(phoneNo);
      return sendJson(res, 201, {
        isReturning: false,
        attendee: created.attendee,
        responses: created.rows,
      });
    }

    if (req.method === 'PUT' && pathname === '/api/responses') {
      const body = await readJsonBody(req);
      const phoneNo = normalizePhone(body.phoneNo);
      const questionId = String(body.questionId ?? '').trim();
      const answer = body.answer ? String(body.answer) : null;
      const flagged = Boolean(body.flagged);
      const note = String(body.note ?? '');

      if (!phoneNo || !questionId) {
        return sendJson(res, 400, { error: 'phoneNo and questionId are required.' });
      }

      const attendee = await attendeesCol.findOne({ _id: phoneNo }, { projection: { _id: 1 } });
      if (!attendee) {
        return sendJson(res, 404, { error: 'Attendee not found for this phone number.' });
      }

      const now = new Date().toISOString();

      if (!answer && !flagged && !note.trim()) {
        await responsesCol.deleteOne({ phone_no: phoneNo, question_id: questionId });
      } else {
        await responsesCol.updateOne(
          { phone_no: phoneNo, question_id: questionId },
          {
            $set: {
              phone_no: phoneNo,
              question_id: questionId,
              answer,
              flagged,
              note,
              updated_at: now,
            },
          },
          { upsert: true }
        );
      }

      await attendeesCol.updateOne({ _id: phoneNo }, { $set: { updated_at: now } });
      return sendJson(res, 200, { ok: true, updatedAt: now });
    }

    if (req.method === 'POST' && pathname.endsWith('/reset') && pathname.startsWith('/api/attendees/')) {
      const phonePart = pathname.slice('/api/attendees/'.length, -'/reset'.length);
      const phoneNo = normalizePhone(decodeURIComponent(phonePart));
      if (!phoneNo) return sendJson(res, 400, { error: 'Phone number is required.' });

      const existing = await attendeesCol.findOne({ _id: phoneNo }, { projection: { _id: 1 } });
      if (!existing) return sendJson(res, 404, { error: 'Attendee not found.' });

      const now = new Date().toISOString();
      await responsesCol.deleteMany({ phone_no: phoneNo });
      await attendeesCol.updateOne(
        { _id: phoneNo },
        { $inc: { attempt_count: 1 }, $set: { updated_at: now } }
      );

      const updated = await getAttendeeWithResponses(phoneNo);
      return sendJson(res, 200, { attendee: updated.attendee, responses: [] });
    }

    if (!pathname.startsWith('/api/') && tryServeStatic(req, res)) {
      return;
    }

    return sendJson(res, 404, { error: 'Not found' });
  } catch (err) {
    return sendJson(res, 500, { error: err.message || 'Internal server error' });
  }
});

server.listen(PORT, () => {
  console.log(`KGMS-RG API server running at http://localhost:${PORT}`);
});

connectMongo()
  .then(() => {
    console.log(`Connected to MongoDB (${MONGODB_DB})`);
  })
  .catch((err) => {
    console.warn(`MongoDB not connected yet: ${err.message}. Will retry on API requests.`);
  });
