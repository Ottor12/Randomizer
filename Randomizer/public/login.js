/**
 * File:    login.js
 * Author:  Jessica Ottor
 * Version: 3.1 (Iteration 3 polish)
 * Purpose: Landing page sign in for students (US-7) and teachers (US-1).
 */
const $ = id => document.getElementById(id);
const msg = $('message');

/** Shows the student or teacher form. */
function showTab(student) {
  $('studentForm').classList.toggle('hidden', !student);
  $('loginForm').classList.toggle('hidden', student);
  $('tabStudent').classList.toggle('active', student);
  $('tabTeacher').classList.toggle('active', !student);
  msg.textContent = '';
}
$('tabStudent').onclick = () => showTab(true);
$('tabTeacher').onclick = () => showTab(false);

/** Posts JSON and either goes to the next page or shows the error. */
async function signIn(url, body, next) {
  const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const data = await res.json();
  if (!res.ok) { msg.textContent = data.error; msg.className = 'msg err'; return; }
  location.href = next;
}

$('studentForm').addEventListener('submit', e => {
  e.preventDefault();
  signIn('/api/student/login', { code: $('code').value, pin: $('pin').value }, '/me.html');
});
$('loginForm').addEventListener('submit', e => {
  e.preventDefault();
  signIn('/api/login', { username: $('username').value, password: $('password').value }, '/home.html');
});
