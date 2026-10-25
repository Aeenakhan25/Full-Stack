/**
 * Lab 7 Part 1: Automated Client Test
 * Demonstrates CRUD operations on all 4 modules (Students, Teachers, Attendance, Marks)
 * using Node.js global fetch().
 * 
 * Works with both:
 *   node 01-memory-api.js
 *   node server.js
 */

const PORT = process.env.PORT || 3004;
const BASE_URL = `http://localhost:${PORT}`;

async function request(endpoint, options = {}) {
  const url = `${BASE_URL}${endpoint}`;
  const response = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    ...options
  });
  const data = await response.json();
  return { status: response.status, data };
}

async function runStudentManagementDemo() {
  console.log('====================================================');
  console.log('   LAB 7 PART 1: STUDENT MANAGEMENT SYSTEM CRUD TESTS');
  console.log(`   Connecting to: ${BASE_URL}`);
  console.log('====================================================\n');

  // ==========================================
  // 1. STUDENT CRUD
  // ==========================================
  console.log('--- 1. STUDENTS MODULE (CRUD) ---');
  // CREATE
  const createStudent = await request('/students', {
    method: 'POST',
    body: JSON.stringify({ name: 'Zara Khan', email: 'zara@example.com', department: 'AI & Data Science' })
  });
  console.log('POST /students (Create) [Status:', createStudent.status + ']:', createStudent.data);
  const studentId = createStudent.data.id;

  // READ ALL
  const getAllStudents = await request('/students');
  console.log('GET /students (Read All) [Status:', getAllStudents.status + ']: Total students =', getAllStudents.data.length);

  // READ ONE
  const getOneStudent = await request(`/students/${studentId}`);
  console.log(`GET /students/${studentId} (Read One) [Status:`, getOneStudent.status + ']:', getOneStudent.data);

  // UPDATE
  const updateStudent = await request(`/students/${studentId}`, {
    method: 'PUT',
    body: JSON.stringify({ department: 'Robotics & AI' })
  });
  console.log(`PUT /students/${studentId} (Update) [Status:`, updateStudent.status + ']:', updateStudent.data);

  // DELETE
  const deleteStudent = await request(`/students/${studentId}`, { method: 'DELETE' });
  console.log(`DELETE /students/${studentId} (Delete) [Status:`, deleteStudent.status + ']:', deleteStudent.data);

  console.log('\n----------------------------------------------------\n');

  // ==========================================
  // 2. TEACHER CRUD
  // ==========================================
  console.log('--- 2. TEACHERS MODULE (CRUD) ---');
  // CREATE
  const createTeacher = await request('/teachers', {
    method: 'POST',
    body: JSON.stringify({ name: 'Dr. Sarah Connor', email: 'sconnor@example.com', subject: 'Machine Learning' })
  });
  console.log('POST /teachers (Create) [Status:', createTeacher.status + ']:', createTeacher.data);
  const teacherId = createTeacher.data.id;

  // READ ALL
  const getAllTeachers = await request('/teachers');
  console.log('GET /teachers (Read All) [Status:', getAllTeachers.status + ']: Total teachers =', getAllTeachers.data.length);

  // READ ONE
  const getOneTeacher = await request(`/teachers/${teacherId}`);
  console.log(`GET /teachers/${teacherId} (Read One) [Status:`, getOneTeacher.status + ']:', getOneTeacher.data);

  // UPDATE
  const updateTeacher = await request(`/teachers/${teacherId}`, {
    method: 'PUT',
    body: JSON.stringify({ subject: 'Deep Learning & Neural Networks' })
  });
  console.log(`PUT /teachers/${teacherId} (Update) [Status:`, updateTeacher.status + ']:', updateTeacher.data);

  // DELETE
  const deleteTeacher = await request(`/teachers/${teacherId}`, { method: 'DELETE' });
  console.log(`DELETE /teachers/${teacherId} (Delete) [Status:`, deleteTeacher.status + ']:', deleteTeacher.data);

  console.log('\n----------------------------------------------------\n');

  // ==========================================
  // 3. ATTENDANCE CRUD
  // ==========================================
  console.log('--- 3. ATTENDANCE MODULE (CRUD) ---');
  // CREATE
  const createAttendance = await request('/attendance', {
    method: 'POST',
    body: JSON.stringify({ studentId: 1, date: '2026-10-25', status: 'Present' })
  });
  console.log('POST /attendance (Create) [Status:', createAttendance.status + ']:', createAttendance.data);
  const attendanceId = createAttendance.data.id;

  // READ ALL
  const getAllAttendance = await request('/attendance');
  console.log('GET /attendance (Read All) [Status:', getAllAttendance.status + ']: Total records =', getAllAttendance.data.length);

  // READ ONE
  const getOneAttendance = await request(`/attendance/${attendanceId}`);
  console.log(`GET /attendance/${attendanceId} (Read One) [Status:`, getOneAttendance.status + ']:', getOneAttendance.data);

  // UPDATE
  const updateAttendance = await request(`/attendance/${attendanceId}`, {
    method: 'PUT',
    body: JSON.stringify({ status: 'Late' })
  });
  console.log(`PUT /attendance/${attendanceId} (Update) [Status:`, updateAttendance.status + ']:', updateAttendance.data);

  // DELETE
  const deleteAttendance = await request(`/attendance/${attendanceId}`, { method: 'DELETE' });
  console.log(`DELETE /attendance/${attendanceId} (Delete) [Status:`, deleteAttendance.status + ']:', deleteAttendance.data);

  console.log('\n----------------------------------------------------\n');

  // ==========================================
  // 4. MARKS CRUD
  // ==========================================
  console.log('--- 4. MARKS MODULE (CRUD) ---');
  // CREATE
  const createMark = await request('/marks', {
    method: 'POST',
    body: JSON.stringify({ studentId: 1, subject: 'Cloud Computing', marks: 92, maxMarks: 100 })
  });
  console.log('POST /marks (Create) [Status:', createMark.status + ']:', createMark.data);
  const markId = createMark.data.id;

  // READ ALL
  const getAllMarks = await request('/marks');
  console.log('GET /marks (Read All) [Status:', getAllMarks.status + ']: Total records =', getAllMarks.data.length);

  // READ ONE
  const getOneMark = await request(`/marks/${markId}`);
  console.log(`GET /marks/${markId} (Read One) [Status:`, getOneMark.status + ']:', getOneMark.data);

  // UPDATE
  const updateMark = await request(`/marks/${markId}`, {
    method: 'PUT',
    body: JSON.stringify({ marks: 96 })
  });
  console.log(`PUT /marks/${markId} (Update) [Status:`, updateMark.status + ']:', updateMark.data);

  // DELETE
  const deleteMark = await request(`/marks/${markId}`, { method: 'DELETE' });
  console.log(`DELETE /marks/${markId} (Delete) [Status:`, deleteMark.status + ']:', deleteMark.data);

  console.log('\n----------------------------------------------------\n');

  // ==========================================
  // 5. ERROR HANDLING TESTS
  // ==========================================
  console.log('--- 5. ERROR HANDLING VALIDATIONS ---');
  // 400 Bad Request
  const badReq = await request('/students', {
    method: 'POST',
    body: JSON.stringify({})
  });
  console.log('POST /students (Missing name) [Expected 400]:', badReq.status, badReq.data);

  // 404 Not Found
  const notFoundReq = await request('/students/9999');
  console.log('GET /students/9999 (Non-existent ID) [Expected 404]:', notFoundReq.status, notFoundReq.data);

  console.log('\n====================================================');
  console.log('     ALL CRUD OPERATIONS & TESTS COMPLETED!         ');
  console.log('====================================================');
}

runStudentManagementDemo().catch(err => {
  console.error('Test run failed. Make sure the server is running on port 3004:', err.message);
});
