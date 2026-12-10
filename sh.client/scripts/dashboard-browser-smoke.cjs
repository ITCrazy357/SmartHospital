// Execute the exported function with the Playwright MCP browser_run_code_unsafe tool.
// All requests outside the local Vite origin are fulfilled with synthetic fixtures.
module.exports = async function dashboardBrowserSmoke(page) {
  page.setDefaultTimeout(6000);
  const base = 'http://127.0.0.1:5431';
  const id = '10000000-0000-4000-8000-000000000001', doctorId = '10000000-0000-4000-8000-000000000002';
  const appointmentId = '10000000-0000-4000-8000-000000000003', patientId = '10000000-0000-4000-8000-000000000004';
  const slot = { id: '10000000-0000-4000-8000-000000000005', doctorId, status: 'available', slotTime: '2030-01-08T03:00:00.000Z' };
  const oldSlot = { ...slot, id: '10000000-0000-4000-8000-000000000006', slotTime: '2030-01-07T02:00:00.000Z' };
  const doctor = { id: doctorId, fullName: 'Fixture Doctor', departmentId: null, department: null, avatarUrl: null, experienceYears: 5, bio: 'Fixture' };
  const state = { role: 'user', fail: '', consented: false, enabled: false, appointmentTime: oldSlot.slotTime, userName: 'Fixture User', mutations: [], calls: [], visit: null };
  const user = () => ({ id, role: state.role, fullName: state.userName, email: 'fixture@example.invalid', phone: '0912345678', avatarUrl: null });
  const record = { id: appointmentId, appointmentId: null, slotTime: null, createdAt: '2026-12-11T02:00:00Z', doctor, symptoms: 'Fixture symptoms', diagnosis: 'Walk-in result fixture', treatment: 'Fixture treatment', notes: null };
  let assertions = 0;
  const scenarios = [], failures = [], pageErrors = [];
  const check = (value, message) => { assertions++; if (!value) throw new Error(message); };
  const run = async (name, fn) => { try { await fn(); scenarios.push({ name, status: 'pass' }); } catch (e) { failures.push({ name, error: e.message }); scenarios.push({ name, status: 'fail' }); } };
  await page.unroute('**/*');
  page.on('pageerror', e => pageErrors.push(e.message));
  await page.addInitScript(() => { window.confirm = () => true; window.print = () => {}; });
  await page.route('**/*', async route => {
    const req = route.request(), url = new URL(req.url()), path = url.pathname, method = req.method();
    if (url.origin === base) return route.continue();
    if (req.resourceType() === 'image') return route.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg"/>' });
    const headers = { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET,POST,PATCH,DELETE,OPTIONS', 'access-control-allow-headers': '*' };
    if (method === 'OPTIONS') return route.fulfill({ status: 204, headers });
    state.calls.push(path);
    const body = ['POST', 'PATCH'].includes(method) && !req.headers()['content-type']?.includes('multipart') ? req.postDataJSON() : {};
    if (method !== 'GET') state.mutations.push({ path, method, body });
    let data = [], status = 200;
    if (state.fail === path) { status = 503; data = { message: 'Fixture service unavailable' }; }
    else if (path === '/config/booking-policy') data = { depositAmount: 50000, consultationFee: 100000 };
    else if (path === '/auth/me') { if (method === 'PATCH') state.userName = body.fullName; data = { user: user() }; }
    else if (path === '/auth/me/password') { status = body.currentPassword === 'Wrong123!' ? 400 : 200; data = { message: status === 400 ? 'Fixture wrong current password' : 'Password changed' }; }
    else if (path === '/ai/policy' || path === '/ai/consent') {
      if (method === 'POST') state.consented = true;
      if (method === 'DELETE') state.consented = false;
      if (method === 'PATCH') state.enabled = body.enabled;
      data = { enabled: state.enabled, deploymentEnabled: true, policyVersion: '2026-11-01', consented: state.consented, disclosure: 'Fixture disclosure. No provider is contacted.' };
    } else if (path === '/appointments/me') data = [{ id: appointmentId, userId: id, doctorId, slotId: oldSlot.id, status: 'confirmed', depositAmount: 50000, createdAt: '2026-12-11T02:00:00Z', doctor, slot: { slotTime: state.appointmentTime } }];
    else if (path === '/appointments/me/payments' || path === '/ads') data = [];
    else if (path === `/appointments/${appointmentId}/reschedule`) { state.appointmentTime = slot.slotTime; data = { status: 'confirmed' }; }
    else if (path === '/medical-records/me/patient') data = [record];
    else if (path === '/medical-records/me/pending-appointments' || path === '/medical-records/me/records' || path.endsWith('/revisions')) data = [];
    else if (path === '/doctor/me/patients') data = [];
    else if (path === '/doctor/me/slots' || path === `/doctors/${doctorId}/slots`) data = [slot, oldSlot];
    else if (path === `/doctors/${doctorId}`) data = doctor;
    else if (path === '/doctor/me/appointments' || path === '/doctor/me/leave-requests' || path === '/admin/leave-requests') data = [];
    else if (path === '/departments') data = [];
    else if (path === '/admin/config') data = { depositAmount: 50000 };
    else if (path === '/admin/users') data = url.searchParams.get('role') === 'doctor' ? [{ ...doctor, role: 'doctor' }] : [user(), { ...user(), id: patientId, fullName: 'Managed Patient', role: 'user' }];
    else if (path === '/admin/appointments') data = { items: [{ id: appointmentId, status: 'confirmed', createdAt: '2026-12-11T02:00:00Z', slotTime: oldSlot.slotTime, patient: { ...user(), fullName: 'Managed Patient' }, doctor, depositAmount: 50000, cancelReason: null, visitStatus: null }], total: 1, page: 1, pageSize: 20 };
    else if (path === `/admin/appointments/${appointmentId}/cancel`) data = { id: appointmentId, status: 'cancelled', depositRefunded: false };
    else if (path === '/clinic/visits') {
      if (method === 'POST') state.visit = { id: appointmentId, patient_id: patientId, doctor_id: doctorId, appointment_id: null, scheduled_at: body.scheduledAt, source: body.source, status: 'scheduled', queue_number: '001', consultation_fee: String(body.consultationFee), paid_amount: '0', version: 1, patient_name: state.userName, doctor_name: doctor.fullName, patient_code: 'BN-FIXTURE' };
      data = method === 'POST' ? state.visit : state.visit ? [state.visit] : [];
    } else if (path === `/clinic/visits/${appointmentId}`) data = { visit: state.visit, patient: { id: patientId, full_name: state.userName, patient_code: 'BN-FIXTURE', version: 1 }, encounter: null, ledger: [], refunds: [], revisions: [], legacyMedicalRecord: null, medicalRecordVersion: 0 };
    else if (path === '/clinic/follow-ups') data = [];
    else if (path === '/clinic/doctors') data = [{ id: doctorId, full_name: doctor.fullName }];
    else if (path === '/clinic/patients') data = [{ id: patientId, user_id: id, full_name: state.userName, patient_code: 'BN-FIXTURE', total: 1, version: 1 }];
    else if (path === '/clinic/waitlist') data = ['own', 'represented'].map((name) => ({ id: name, patient_id: patientId, patient_user_id: name === 'own' ? id : 'other-account', patient_name: `Fixture ${name}`, patient_code: 'BN-FIXTURE', doctor_id: doctorId, doctor_name: doctor.fullName, preferred_date: '2030-01-08', status: 'confirmed', offered_slot_id: slot.id, slot_time: slot.slotTime, note: null }));
    else if (path === '/clinic/operations') data = { unimported: [], unfinished: [], reconciliation: [], refunds: [], reminders: [] };
    else if (path === '/clinic/operations/tasks') data = [];
    else if (path === '/auth/logout') data = { message: 'Logged out' };
    return route.fulfill({ status, headers, contentType: 'application/json', body: JSON.stringify(data) });
  });
  const signIn = async (role, view) => {
    state.role = role; state.fail = ''; state.consented = false; state.enabled = false; state.userName = `Fixture ${role}`;
    await page.goto(base);
    await page.evaluate(account => { localStorage.setItem('sh_auth_token', 'fixture-only'); localStorage.setItem('sh_auth_user', JSON.stringify(account)); }, user());
    await page.goto(`${base}/?view=${view}`);
  };
  for (const width of [1280, 320]) for (const role of ['user', 'doctor', 'admin', 'receptionist', 'cashier']) await run(`AI consent ${role}@${width}`, async () => {
    await page.setViewportSize({ width, height: 900 }); await signIn(role, 'dashboard-ai');
    const grant = page.getByRole('button', { name: 'Đồng ý sử dụng AI', exact: true });
    await grant.waitFor(); check(await grant.isDisabled(), 'grant requires personal consent checkbox');
    await page.getByLabel(/Tôi đã đọc phạm vi gửi/).check(); await grant.click();
    await page.getByRole('status').filter({ hasText: 'Đã lưu đồng ý' }).waitFor(); check(state.consented, 'grant reaches consent API');
    const enable = page.getByRole('button', { name: 'Bật AI sau khi duyệt phạm vi dữ liệu', exact: true });
    check(await enable.count() === (role === 'admin' ? 1 : 0), 'only admin gets global switch');
    if (role === 'admin') {
      check(await enable.isDisabled(), 'personal consent does not approve global activation');
      await page.getByLabel(/Tôi xác nhận cơ sở đã duyệt/).check(); await enable.click();
      await page.getByRole('button', { name: 'Tắt AI toàn phòng khám' }).waitFor(); check(state.enabled, 'admin activation reaches policy API');
      check(await page.getByText('Đã bật', { exact: true }).isVisible(), 'enabled AI has an explicit status label');
    }
    await page.getByRole('button', { name: 'Thu hồi đồng ý', exact: true }).click(); await grant.waitFor();
    check(!state.consented, 'revoke reaches consent API');
    check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'AI page fits viewport');
  });
  await run('AI status becomes unknown when refresh fails', async () => {
    await signIn('admin', 'dashboard-ai');
    await page.getByText('Đang tắt', { exact: true }).waitFor();
    state.enabled = true;
    await page.getByRole('button', { name: 'Tải lại trạng thái', exact: true }).click();
    await page.getByText('Đã bật', { exact: true }).waitFor();
    state.fail = '/ai/policy';
    await page.getByRole('button', { name: 'Tải lại trạng thái', exact: true }).click();
    await page.getByRole('alert').filter({ hasText: 'Chưa xác minh được trạng thái AI' }).waitFor();
    check(await page.getByText('Đã bật', { exact: true }).count() === 0, 'failed refresh does not present a stale enabled label');
    check(await page.getByRole('button', { name: 'Tắt AI toàn phòng khám' }).count() === 0, 'global switch awaits verified status');
    state.fail = '';
    await page.getByRole('button', { name: 'Tải lại trạng thái', exact: true }).click();
    await page.getByText('Đã bật', { exact: true }).waitFor();
  });
  await run('shared account settings save, password failure, successful logout', async () => {
    await signIn('doctor', 'dashboard-ai');
    await page.getByRole('button', { name: 'Tài khoản của tôi', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Tài khoản của tôi' });
    await dialog.getByLabel('Họ tên', { exact: true }).fill('Updated fixture');
    await dialog.getByRole('button', { name: 'Lưu thông tin', exact: true }).click();
    await page.getByRole('status').filter({ hasText: 'Đã lưu thông tin' }).waitFor();
    check((await page.evaluate(() => JSON.parse(localStorage.getItem('sh_auth_user')))).fullName === 'Updated fixture', 'saved profile reaches session');
    await dialog.getByLabel('Mật khẩu hiện tại', { exact: true }).fill('Wrong123!');
    await dialog.getByLabel('Mật khẩu mới', { exact: true }).fill('NewPassword123!');
    await dialog.getByLabel('Nhập lại mật khẩu mới', { exact: true }).fill('NewPassword123!');
    await dialog.getByRole('button', { name: 'Đổi mật khẩu và đăng nhập lại' }).click();
    await dialog.getByRole('alert').filter({ hasText: 'Fixture wrong' }).waitFor();
    check(Boolean(await page.evaluate(() => localStorage.getItem('sh_auth_token'))), 'failed password retains session');
    await dialog.getByLabel('Mật khẩu hiện tại', { exact: true }).fill('CorrectPassword123!');
    await dialog.getByRole('button', { name: 'Đổi mật khẩu và đăng nhập lại' }).click();
    await dialog.waitFor({ state: 'detached' });
    check(await page.evaluate(() => localStorage.getItem('sh_auth_token')) === null, 'successful password clears session');
  });
  await run('patient error retry, reschedule shared data and walk-in medical results', async () => {
    await signIn('user', 'dashboard'); state.fail = '/appointments/me'; await page.reload();
    await page.getByRole('alert').filter({ hasText: 'Fixture service' }).waitFor(); state.fail = '';
    await page.getByRole('button', { name: 'Thử lại', exact: true }).click();
    await page.getByRole('button', { name: /Đổi lịch/ }).first().click();
    await page.getByRole('combobox', { name: /^Ca mới/ }).selectOption(slot.id);
    await page.getByLabel('Lý do', { exact: true }).fill('Fixture reschedule');
    await page.getByRole('button', { name: 'Xác nhận đổi lịch', exact: true }).click();
    await page.getByText('Đã đổi lịch khám. Tiền cọc được giữ nguyên.', { exact: true }).first().waitFor();
    check(state.appointmentTime === slot.slotTime, 'reschedule API called');
    await page.getByText(/08\/01\/2030, 10:00/).waitFor(); check(true, 'main cards refresh to the new appointment');
    await page.getByRole('tab', { name: 'Hồ sơ khám', exact: true }).click();
    await page.getByRole('button', { name: 'Xem kết quả khám', exact: true }).click();
    await page.getByText(record.diagnosis, { exact: true }).waitFor(); check(true, 'walk-in record opens without appointment');
  });
  await run('admin data failure stays visible and appointment cancel requires reason', async () => {
    await signIn('admin', 'dashboard-admin'); state.fail = '/admin/users';
    await page.getByRole('button', { name: 'Người dùng', exact: true }).click();
    await page.getByRole('alert').filter({ hasText: 'Fixture service' }).waitFor(); state.fail = '';
    await page.getByRole('button', { name: 'Thử lại', exact: true }).click();
    await page.getByText('Managed Patient', { exact: true }).waitFor(); check(true, 'admin retry loads accounts');
    await page.getByRole('button', { name: 'Lịch hẹn', exact: true }).click();
    await page.getByRole('button', { name: 'Hủy lịch hẹn', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Xác nhận hủy lịch hẹn' });
    check(await dialog.getByRole('button', { name: 'Xác nhận hủy', exact: true }).isDisabled(), 'cancel requires reason');
    await dialog.getByLabel('Lý do hủy').fill('Fixture clinic closure'); await dialog.getByRole('button', { name: 'Xác nhận hủy', exact: true }).click();
    await dialog.waitFor({ state: 'detached' }); check(state.mutations.some(m => m.path.endsWith('/cancel') && m.body.reason === 'Fixture clinic closure'), 'reason submitted');
  });
  await run('clinic waitlist cannot book a represented patient and hands off exact own slot', async () => {
    await signIn('user', 'dashboard-clinic'); await page.getByRole('button', { name: 'Tái khám / danh sách chờ', exact: true }).click();
    await page.getByText('Fixture represented', { exact: false }).waitFor();
    const own = page.locator('article').filter({ hasText: 'Fixture own' });
    const represented = page.locator('article').filter({ hasText: 'Fixture represented' });
    check(await represented.getByRole('button', { name: 'Tiếp tục đặt lịch', exact: true }).count() === 0, 'no booking under wrong identity');
    await own.getByRole('button', { name: 'Tiếp tục đặt lịch', exact: true }).click();
    await page.getByRole('heading', { name: /Triệu chứng/ }).waitFor();
    check((await page.locator('body').innerText()).includes('08/01'), 'offered date survives route transition');
    check(!state.mutations.some(m => m.path === '/appointments'), 'handoff does not charge or reserve automatically');
  });
  await run('reception registration load retry, real form payload and operational error recovery', async () => {
    await signIn('receptionist', 'dashboard-clinic'); state.fail = '/clinic/doctors'; await page.reload();
    await page.getByText('Đăng ký tại quầy / qua điện thoại', { exact: true }).click();
    await page.getByRole('button', { name: 'Tải lại dữ liệu đăng ký', exact: true }).waitFor();
    check(await page.getByRole('button', { name: 'Đăng ký ca khám', exact: true }).isDisabled(), 'registration blocks while required data unavailable');
    state.fail = ''; await page.getByRole('button', { name: 'Tải lại dữ liệu đăng ký', exact: true }).click();
    await page.getByRole('combobox', { name: /^Bệnh nhân/ }).selectOption(patientId);
    await page.getByRole('combobox', { name: /^Bác sĩ/ }).selectOption(doctorId);
    await page.getByLabel('Phí khám đã thông báo cho bệnh nhân (VND)', { exact: true }).fill('125000');
    await page.getByRole('button', { name: 'Đăng ký ca khám', exact: true }).click();
    const dialog = page.getByRole('dialog'); await dialog.getByRole('heading', { name: /BN-FIXTURE/ }).waitFor();
    check(state.mutations.some(m => m.path === '/clinic/visits' && m.body.consultationFee === 125000 && m.body.patientId === patientId && m.body.source === 'walk_in'), 'registration posts selected patient, doctor and quoted fee');
    await dialog.getByRole('button', { name: 'Đóng', exact: true }).click();
    state.fail = '/clinic/operations'; await page.getByRole('button', { name: 'Theo dõi vận hành', exact: true }).click();
    await page.getByRole('alert').filter({ hasText: 'Fixture service' }).waitFor();
    state.fail = ''; await page.getByRole('button', { name: 'Tải lại theo dõi vận hành', exact: true }).click();
    await page.getByText('Không có lịch tồn.', { exact: true }).waitFor(); check(true, 'operational failures can recover');
  });
  check(pageErrors.length === 0, `browser exceptions: ${pageErrors.join('; ')}`);
  const result = { assertions, scenarios, failures, pageErrors, interceptedMutations: state.mutations.length, evidence: 'Synthetic browser fixtures only. All API/provider traffic intercepted.' };
  page.__dashboardQaResult = result;
  return result;
};
