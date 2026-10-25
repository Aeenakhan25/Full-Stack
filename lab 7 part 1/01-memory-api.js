// Lab 7 Part 1: Student Management System
// Extended from 01-memory-api.js storing data in memory.
// Modules: Student (CRUD), Teacher (CRUD), Attendance (CRUD), Marks (CRUD)

const http = require('node:http');

// In-Memory Data Stores
let students = [
  { id: 1, name: 'Alice Johnson', email: 'alice@example.com', department: 'Computer Science' },
  { id: 2, name: 'Bob Smith', email: 'bob@example.com', department: 'Software Engineering' }
];
let nextStudentId = 3;

let teachers = [
  { id: 1, name: 'Dr. John Watson', email: 'watson@example.com', subject: 'Data Structures' },
  { id: 2, name: 'Prof. Mary Davis', email: 'davis@example.com', subject: 'Web Technologies' }
];
let nextTeacherId = 3;

let attendance = [
  { id: 1, studentId: 1, date: '2026-10-25', status: 'Present' },
  { id: 2, studentId: 2, date: '2026-10-25', status: 'Absent' }
];
let nextAttendanceId = 3;

let marks = [
  { id: 1, studentId: 1, subject: 'Data Structures', marks: 88, maxMarks: 100 },
  { id: 2, studentId: 2, subject: 'Web Technologies', marks: 74, maxMarks: 100 }
];
let nextMarkId = 3;

// Helper to parse JSON body with payload size check
async function parseJsonBody(req) {
  let raw = '';
  for await (const chunk of req) {
    raw += chunk;
    if (Buffer.byteLength(raw) > 65536) {
      const err = new Error('Too large');
      err.status = 413;
      throw err;
    }
  }
  if (!raw.trim()) return {};
  return JSON.parse(raw);
}

const server = http.createServer(async (req, res) => {
  const send = (status, body) => {
    res.writeHead(status, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(body));
  };

  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const pathname = url.pathname;
  const method = req.method;

  try {
    // ==========================================
    // 1. STUDENTS MODULE (CRUD)
    // ==========================================
    const studentMatch = pathname.match(/^\/students(?:\/(\d+))?$/);
    if (studentMatch) {
      const id = studentMatch[1] ? parseInt(studentMatch[1], 10) : null;

      // GET /students (Read All)
      if (method === 'GET' && !id) {
        return send(200, students);
      }

      // GET /students/:id (Read One)
      if (method === 'GET' && id) {
        const student = students.find(s => s.id === id);
        if (!student) return send(404, { error: 'Student not found' });
        return send(200, student);
      }

      // POST /students (Create)
      if (method === 'POST' && !id) {
        const body = await parseJsonBody(req);
        const { name, email, department } = body;
        if (typeof name !== 'string' || !name.trim()) {
          return send(400, { error: 'name required' });
        }
        const newStudent = {
          id: nextStudentId++,
          name: name.trim(),
          email: email ? String(email).trim() : '',
          department: department ? String(department).trim() : ''
        };
        students.push(newStudent);
        return send(201, newStudent);
      }

      // PUT /students/:id (Update)
      if (method === 'PUT' && id) {
        const index = students.findIndex(s => s.id === id);
        if (index === -1) return send(404, { error: 'Student not found' });

        const body = await parseJsonBody(req);
        if (body.name !== undefined) {
          if (typeof body.name !== 'string' || !body.name.trim()) {
            return send(400, { error: 'name cannot be empty' });
          }
          students[index].name = body.name.trim();
        }
        if (body.email !== undefined) students[index].email = String(body.email).trim();
        if (body.department !== undefined) students[index].department = String(body.department).trim();

        return send(200, students[index]);
      }

      // DELETE /students/:id (Delete)
      if (method === 'DELETE' && id) {
        const index = students.findIndex(s => s.id === id);
        if (index === -1) return send(404, { error: 'Student not found' });

        const [deleted] = students.splice(index, 1);
        return send(200, { message: 'Student deleted successfully', student: deleted });
      }

      return send(405, { error: 'Method not allowed on /students' });
    }

    // ==========================================
    // 2. TEACHERS MODULE (CRUD)
    // ==========================================
    const teacherMatch = pathname.match(/^\/teachers(?:\/(\d+))?$/);
    if (teacherMatch) {
      const id = teacherMatch[1] ? parseInt(teacherMatch[1], 10) : null;

      // GET /teachers (Read All)
      if (method === 'GET' && !id) {
        return send(200, teachers);
      }

      // GET /teachers/:id (Read One)
      if (method === 'GET' && id) {
        const teacher = teachers.find(t => t.id === id);
        if (!teacher) return send(404, { error: 'Teacher not found' });
        return send(200, teacher);
      }

      // POST /teachers (Create)
      if (method === 'POST' && !id) {
        const body = await parseJsonBody(req);
        const { name, email, subject } = body;
        if (typeof name !== 'string' || !name.trim()) {
          return send(400, { error: 'name required' });
        }
        const newTeacher = {
          id: nextTeacherId++,
          name: name.trim(),
          email: email ? String(email).trim() : '',
          subject: subject ? String(subject).trim() : ''
        };
        teachers.push(newTeacher);
        return send(201, newTeacher);
      }

      // PUT /teachers/:id (Update)
      if (method === 'PUT' && id) {
        const index = teachers.findIndex(t => t.id === id);
        if (index === -1) return send(404, { error: 'Teacher not found' });

        const body = await parseJsonBody(req);
        if (body.name !== undefined) {
          if (typeof body.name !== 'string' || !body.name.trim()) {
            return send(400, { error: 'name cannot be empty' });
          }
          teachers[index].name = body.name.trim();
        }
        if (body.email !== undefined) teachers[index].email = String(body.email).trim();
        if (body.subject !== undefined) teachers[index].subject = String(body.subject).trim();

        return send(200, teachers[index]);
      }

      // DELETE /teachers/:id (Delete)
      if (method === 'DELETE' && id) {
        const index = teachers.findIndex(t => t.id === id);
        if (index === -1) return send(404, { error: 'Teacher not found' });

        const [deleted] = teachers.splice(index, 1);
        return send(200, { message: 'Teacher deleted successfully', teacher: deleted });
      }

      return send(405, { error: 'Method not allowed on /teachers' });
    }

    // ==========================================
    // 3. ATTENDANCE MODULE (CRUD)
    // ==========================================
    const attendanceMatch = pathname.match(/^\/attendance(?:\/(\d+))?$/);
    if (attendanceMatch) {
      const id = attendanceMatch[1] ? parseInt(attendanceMatch[1], 10) : null;

      // GET /attendance (Read All)
      if (method === 'GET' && !id) {
        return send(200, attendance);
      }

      // GET /attendance/:id (Read One)
      if (method === 'GET' && id) {
        const record = attendance.find(a => a.id === id);
        if (!record) return send(404, { error: 'Attendance record not found' });
        return send(200, record);
      }

      // POST /attendance (Create)
      if (method === 'POST' && !id) {
        const body = await parseJsonBody(req);
        const { studentId, status, date } = body;
        if (!studentId || isNaN(Number(studentId))) {
          return send(400, { error: 'valid studentId required' });
        }
        if (typeof status !== 'string' || !status.trim()) {
          return send(400, { error: 'status required (e.g., Present, Absent, Late)' });
        }
        const newRecord = {
          id: nextAttendanceId++,
          studentId: Number(studentId),
          date: date ? String(date).trim() : new Date().toISOString().split('T')[0],
          status: status.trim()
        };
        attendance.push(newRecord);
        return send(201, newRecord);
      }

      // PUT /attendance/:id (Update)
      if (method === 'PUT' && id) {
        const index = attendance.findIndex(a => a.id === id);
        if (index === -1) return send(404, { error: 'Attendance record not found' });

        const body = await parseJsonBody(req);
        if (body.studentId !== undefined && !isNaN(Number(body.studentId))) {
          attendance[index].studentId = Number(body.studentId);
        }
        if (body.date !== undefined) attendance[index].date = String(body.date).trim();
        if (body.status !== undefined) {
          if (typeof body.status !== 'string' || !body.status.trim()) {
            return send(400, { error: 'status cannot be empty' });
          }
          attendance[index].status = body.status.trim();
        }

        return send(200, attendance[index]);
      }

      // DELETE /attendance/:id (Delete)
      if (method === 'DELETE' && id) {
        const index = attendance.findIndex(a => a.id === id);
        if (index === -1) return send(404, { error: 'Attendance record not found' });

        const [deleted] = attendance.splice(index, 1);
        return send(200, { message: 'Attendance record deleted successfully', attendance: deleted });
      }

      return send(405, { error: 'Method not allowed on /attendance' });
    }

    // ==========================================
    // 4. MARKS MODULE (CRUD)
    // ==========================================
    const marksMatch = pathname.match(/^\/marks(?:\/(\d+))?$/);
    if (marksMatch) {
      const id = marksMatch[1] ? parseInt(marksMatch[1], 10) : null;

      // GET /marks (Read All)
      if (method === 'GET' && !id) {
        return send(200, marks);
      }

      // GET /marks/:id (Read One)
      if (method === 'GET' && id) {
        const record = marks.find(m => m.id === id);
        if (!record) return send(404, { error: 'Marks record not found' });
        return send(200, record);
      }

      // POST /marks (Create)
      if (method === 'POST' && !id) {
        const body = await parseJsonBody(req);
        const { studentId, subject, marks: score, maxMarks } = body;
        if (!studentId || isNaN(Number(studentId))) {
          return send(400, { error: 'valid studentId required' });
        }
        if (typeof subject !== 'string' || !subject.trim()) {
          return send(400, { error: 'subject required' });
        }
        if (score === undefined || isNaN(Number(score))) {
          return send(400, { error: 'marks required and must be a number' });
        }
        const newRecord = {
          id: nextMarkId++,
          studentId: Number(studentId),
          subject: subject.trim(),
          marks: Number(score),
          maxMarks: maxMarks !== undefined && !isNaN(Number(maxMarks)) ? Number(maxMarks) : 100
        };
        marks.push(newRecord);
        return send(201, newRecord);
      }

      // PUT /marks/:id (Update)
      if (method === 'PUT' && id) {
        const index = marks.findIndex(m => m.id === id);
        if (index === -1) return send(404, { error: 'Marks record not found' });

        const body = await parseJsonBody(req);
        if (body.studentId !== undefined && !isNaN(Number(body.studentId))) {
          marks[index].studentId = Number(body.studentId);
        }
        if (body.subject !== undefined) marks[index].subject = String(body.subject).trim();
        if (body.marks !== undefined && !isNaN(Number(body.marks))) {
          marks[index].marks = Number(body.marks);
        }
        if (body.maxMarks !== undefined && !isNaN(Number(body.maxMarks))) {
          marks[index].maxMarks = Number(body.maxMarks);
        }

        return send(200, marks[index]);
      }

      // DELETE /marks/:id (Delete)
      if (method === 'DELETE' && id) {
        const index = marks.findIndex(m => m.id === id);
        if (index === -1) return send(404, { error: 'Marks record not found' });

        const [deleted] = marks.splice(index, 1);
        return send(200, { message: 'Marks record deleted successfully', marks: deleted });
      }

      return send(405, { error: 'Method not allowed on /marks' });
    }

    // 404 For any unhandled route
    return send(404, { error: 'Not found' });

  } catch (error) {
    if (error.status === 413) {
      return send(413, { error: 'Too large' });
    }
    if (error instanceof SyntaxError) {
      return send(400, { error: 'Invalid JSON' });
    }
    console.error('Internal Server Error:', error);
    return send(500, { error: 'Server error' });
  }
});

const PORT = process.env.PORT || 3004;
server.listen(PORT, () => {
  console.log(`Student Management API running at: http://localhost:${PORT}`);
  console.log(`Available endpoints:`);
  console.log(`- Students:   http://localhost:${PORT}/students`);
  console.log(`- Teachers:   http://localhost:${PORT}/teachers`);
  console.log(`- Attendance: http://localhost:${PORT}/attendance`);
  console.log(`- Marks:      http://localhost:${PORT}/marks`);
});
