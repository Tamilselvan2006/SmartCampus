const loginForm = document.getElementById('loginForm');
const registerForm = document.getElementById('registerForm');
const byId = id => document.getElementById(id);

if (loginForm) {
  const role = byId('role'), identifier = byId('identifier');
  role.addEventListener('change', () => {
    const config = {
      admin: ['Admin email address', 'admin@college.edu'],
      faculty: ['Staff ID', 'Enter your Staff ID'],
      student: ['Register number', 'Enter your Register number']
    }[role.value] || ['Login ID', 'Select your role first'];
    byId('identifierLabel').firstChild.textContent = config[0];
    identifier.placeholder = config[1];
    identifier.value = '';
  });
  loginForm.addEventListener('submit', async event => {
    event.preventDefault();
    const message = byId('message'); message.textContent = 'Signing in...';
    try {
      const result = await api('/auth/login', { method:'POST', body:JSON.stringify({
        role:role.value, identifier:identifier.value, password:byId('password').value
      }) });
      localStorage.setItem('sc_token', result.token);
      localStorage.setItem('sc_user', JSON.stringify(result.user));
      location.href = 'dashboard.html';
    } catch (error) { message.textContent = error.message; }
  });
}

if (registerForm) {
  const type = byId('registerRole');
  function updateRegistrationFields() {
    const value = type.value;
    byId('studentFields').classList.toggle('hidden', value !== 'student');
    byId('facultyFields').classList.toggle('hidden', value !== 'faculty');
    byId('department').required = value === 'student';
    byId('registerNumber').required = value === 'student';
    byId('facultyDepartment').required = value === 'faculty';
    byId('staffId').required = value === 'faculty';
    byId('registerButton').textContent = value === 'student' ? 'Create student account' : value === 'faculty' ? 'Submit faculty approval request' : 'Request admin access';
  }
  type.addEventListener('change', updateRegistrationFields);
  if (location.hash === '#admin') type.value = 'admin';
  updateRegistrationFields();

  registerForm.addEventListener('submit', async event => {
    event.preventDefault();
    const message = byId('message'); message.textContent = 'Submitting...';
    const value = type.value;
    const common = { fullName:byId('fullName').value, email:byId('email').value, password:byId('password').value };
    let path, payload;
    if (value === 'student') {
      path = '/auth/register'; payload = {...common, department:byId('department').value, registerNumber:byId('registerNumber').value};
    } else if (value === 'faculty') {
      path = '/auth/register-faculty'; payload = {...common, department:byId('facultyDepartment').value, staffId:byId('staffId').value, staffRole:byId('staffRole').value};
    } else { path = '/auth/request-admin'; payload = common; }
    try {
      const result = await api(path, {method:'POST',body:JSON.stringify(payload)});
      message.textContent = result.message; registerForm.reset(); type.value = value; updateRegistrationFields();
    } catch (error) { message.textContent = error.message; }
  });
}
