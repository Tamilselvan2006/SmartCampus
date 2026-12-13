const user = getUser();
if (!getToken() || !user) location.href = 'login.html';

const $ = id => document.getElementById(id);
const show = (id, yes = true) => $(id).classList.toggle('hidden', !yes);
const message = (id, text) => { $(id).textContent = text; };

$('logoutBtn').addEventListener('click', () => {
  localStorage.removeItem('sc_token'); localStorage.removeItem('sc_user'); location.href = 'login.html';
});

async function loadStudent() {
  show('studentPanel');
  const [profile, attendance, marks, assignments] = await Promise.all([
    api('/students/me'), api('/academics/my-attendance'), api('/academics/my-marks'), api('/academics/my-assignments')
  ]);
  $('profile').innerHTML = [
    ['Name', profile.full_name], ['Email', profile.email], ['Register number', profile.register_number],
    ['Department', profile.department], ['Year', profile.year_level], ['Role', 'Student']
  ].map(([k,v]) => `<div class="profile-item"><small>${k}</small><b>${escapeHtml(v)}</b></div>`).join('');
  $('attendance').innerHTML = attendance.length ? table(['Course','Present','Classes','%'], attendance.map(x => [x.course_name,x.present_count,x.total_classes,`${x.percentage}%`])) : empty('No attendance records yet.');
  $('marks').innerHTML = marks.length ? table(['Course','Assessment','Score'], marks.map(x => [x.course_name,x.assessment_name,`${x.score}/${x.max_score}`])) : empty('No marks entered yet.');
  $('assignments').innerHTML = assignments.length ? table(['Course','Assignment','Due date','Status'], assignments.map(x => [x.course_name,x.title,x.due_date || '—',x.submission_id ? 'Submitted' : 'Pending'])) : empty('No assignments yet.');
  if (assignments.length) {
    $('assignments').innerHTML += `<form id="submitAssignment" class="stack-form"><label>Assignment<select id="assignmentId">${assignments.filter(a=>!a.submission_id).map(a=>`<option value="${a.id}">${escapeHtml(a.title)}</option>`).join('')}</select></label><label>Submission text<textarea id="submissionText" rows="3" required></textarea></label><button class="button" type="submit">Submit assignment</button><p id="submitMessage" class="form-message"></p></form>`;
    $('submitAssignment').addEventListener('submit', async e => {
      e.preventDefault();
      try {
        await api(`/academics/assignments/${$('assignmentId').value}/submit`, {method:'POST',body:JSON.stringify({submissionText:$('submissionText').value})});
        message('submitMessage','Assignment submitted.'); await loadStudent();
      } catch (err) { message('submitMessage',err.message); }
    });
  }
}

async function loadStaff() {
  show('staffPanel');
  const [courses, students] = await Promise.all([api('/academics/courses'), api('/students')]);
  const options = courses.map(c=>`<option value="${c.id}">${escapeHtml(c.course_code)} — ${escapeHtml(c.course_name)}</option>`).join('');
  ['attendanceCourse','marksCourse','assignmentCourse'].forEach(id => $(id).innerHTML = options || '<option value="">No assigned courses</option>');
  $('studentList').innerHTML = students.length ? table(['Student ID','Name','Register no.','Department'],students.map(s=>[s.student_id,s.full_name,s.register_number,s.department])) : empty('No enrolled students found. Student ID is from the students table.');
  $('attendanceDate').value = new Date().toISOString().slice(0,10);
  $('attendanceForm').addEventListener('submit', async e=>{
    e.preventDefault();
    try { await api('/academics/attendance',{method:'POST',body:JSON.stringify({studentId:$('attendanceStudent').value,courseId:$('attendanceCourse').value,date:$('attendanceDate').value,status:$('attendanceStatus').value})}); message('attendanceMessage','Attendance saved.'); }
    catch(err){message('attendanceMessage',err.message);}
  });
  $('marksForm').addEventListener('submit', async e=>{
    e.preventDefault();
    try { await api('/academics/marks',{method:'POST',body:JSON.stringify({studentId:$('marksStudent').value,courseId:$('marksCourse').value,assessmentName:$('assessmentName').value,score:$('score').value,maxScore:$('maxScore').value})}); message('marksMessage','Marks saved.'); }
    catch(err){message('marksMessage',err.message);}
  });
  $('assignmentForm').addEventListener('submit', async e=>{
    e.preventDefault();
    try { await api('/academics/assignments',{method:'POST',body:JSON.stringify({courseId:$('assignmentCourse').value,title:$('assignmentTitle').value,description:$('assignmentDescription').value,dueDate:$('dueDate').value || null})}); message('assignmentMessage','Assignment published.'); e.target.reset(); }
    catch(err){message('assignmentMessage',err.message);}
  });
}

async function loadPendingApprovals() {
  const pending = await api('/admin/pending-approvals');
  if (!pending.length) { $('pendingApprovals').innerHTML = empty('No pending requests.'); return; }
  $('pendingApprovals').innerHTML = pending.map(item => `
    <div class="approval-row" data-id="${item.id}">
      <div><b>${escapeHtml(item.full_name)}</b><p class="muted small-text">${escapeHtml(item.role)} · ${escapeHtml(item.email)}${item.staff_id ? ` · ${escapeHtml(item.staff_id)}` : ''}${item.department ? ` · ${escapeHtml(item.department)}` : ''}${item.staff_role ? ` · ${escapeHtml(item.staff_role)}` : ''}</p></div>
      <div class="approval-actions"><button class="button small" data-status="approved">Approve</button><button class="button secondary small" data-status="rejected">Reject</button></div>
    </div>`).join('');
  $('pendingApprovals').querySelectorAll('button[data-status]').forEach(button => button.addEventListener('click', async () => {
    const row = button.closest('.approval-row');
    try {
      await api(`/admin/approvals/${row.dataset.id}`, {method:'PATCH',body:JSON.stringify({status:button.dataset.status})});
      await loadPendingApprovals();
    } catch (error) { alert(error.message); }
  }));
}

async function loadAdmin() {
  show('adminPanel');
  const [overview, students] = await Promise.all([api('/admin/overview'),api('/students')]);
  $('adminStats').innerHTML = [['Students',overview.students],['Faculty',overview.faculty],['Courses',overview.courses]].map(([k,v])=>`<div class="stat"><small>${k}</small><b>${v}</b></div>`).join('');
  $('adminStudents').innerHTML = students.length ? table(['Student ID','Name','Register no.','Department'],students.map(s=>[s.student_id,s.full_name,s.register_number,s.department])) : empty('No students registered.');
  await loadPendingApprovals();
  $('courseForm').addEventListener('submit',async e=>{
    e.preventDefault();
    try{await api('/admin/courses',{method:'POST',body:JSON.stringify({courseName:$('courseName').value,courseCode:$('courseCode').value,facultyId:$('facultyId').value || null})});message('courseMessage','Course created.');e.target.reset();}
    catch(err){message('courseMessage',err.message);}
  });
  $('enrollForm').addEventListener('submit',async e=>{
    e.preventDefault();
    try{await api('/admin/enrollments',{method:'POST',body:JSON.stringify({studentId:$('enrollStudentId').value,courseId:$('enrollCourseId').value})});message('enrollMessage','Student enrolled.');}
    catch(err){message('enrollMessage',err.message);}
  });
  $('roleForm').addEventListener('submit',async e=>{
    e.preventDefault();
    try{await api(`/admin/users/${$('roleUserId').value}/role`,{method:'PATCH',body:JSON.stringify({role:$('newRole').value})});message('roleMessage','User role updated. They must log in again.');}
    catch(err){message('roleMessage',err.message);}
  });
}

function table(headers, rows) {
  return `<div style="overflow-x:auto"><table class="data-table"><thead><tr>${headers.map(h=>`<th>${escapeHtml(h)}</th>`).join('')}</tr></thead><tbody>${rows.map(r=>`<tr>${r.map(v=>`<td>${escapeHtml(v)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}
function empty(text) { return `<p class="empty">${escapeHtml(text)}</p>`; }

(async function init(){
  $('userLabel').textContent = `${user.name} · ${user.role}`;
  $('welcomeTitle').textContent = `Hello, ${user.name}`;
  $('rolePill').textContent = user.role.toUpperCase();
  try {
    if(user.role==='student') await loadStudent();
    else if(user.role==='faculty') await loadStaff();
    else if(user.role==='admin') await loadAdmin();
    else throw new Error('Unknown account role.');
  } catch(error) {
    const panel = user.role==='student'?'studentPanel':user.role==='faculty'?'staffPanel':'adminPanel';
    show(panel); $(panel).insertAdjacentHTML('beforeend',`<article class="data-card"><p class="form-message">${escapeHtml(error.message)}</p></article>`);
  }
})();
