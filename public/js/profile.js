(async () => {
  const $ = id => document.getElementById(id);
  let user;
  try {
    user = await Api.requireLogin();
  } catch (err) {
    $('profileLoading').textContent = err.message || 'Không tải được hồ sơ. Hãy tải lại trang.';
    return;
  }
  Layout.render({ active: 'profile', user });
  $('profileLoading').hidden = true;
  $('forms').hidden = false;
  $('fullName').value = user.full_name;
  $('email').value = $('loginEmail').value = user.email;
  const role = user.role === 'ADMIN' ? 'Quản trị viên' : 'Nhân viên';
  const date = new Date(user.created_at).toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' });
  $('accountMeta').textContent = role + ' · Ngày tạo ' + date;

  function emailChanged() {
    return $('email').value.trim().toLowerCase() !== user.email.toLowerCase();
  }
  $('email').addEventListener('input', () => {
    $('verifyEmail').hidden = !emailChanged();
    $('verify').required = emailChanged();
    if (!emailChanged()) $('verify').value = '';
  });

  const buttons = document.querySelectorAll('.profile button[type=submit]');
  for (const form of [$('personal'), $('passwordForm')]) {
    form.addEventListener('submit', async event => {
      event.preventDefault();
      const password = form === $('passwordForm');
      const feedback = form.querySelector('.feedback');
      feedback.className = 'feedback text-danger';
      feedback.textContent = '';
      if (password && $('newPassword').value !== $('repeatPassword').value) {
        feedback.textContent = 'Mật khẩu nhập lại chưa khớp.';
        $('repeatPassword').focus();
        return;
      }
      const body = password ? {
        current_password: $('current').value, new_password: $('newPassword').value,
      } : {
        full_name: $('fullName').value.trim(), email: $('email').value.trim(),
        current_password: $('verify').value,
      };
      buttons.forEach(b => { b.disabled = true; });
      try {
        const result = await Api.request(password ? '/api/auth/me/password' : '/api/auth/me', { method: 'PUT', body });
        if (result.data.loginRequired) {
          Api.clearToken();
          location.replace('/index.html?reason=updated');
          return;
        }
        user = result.data.user;
        $('fullName').value = $('sidebarName').textContent = user.full_name;
        $('email').value = user.email;
        document.querySelector('.sidebar-footer .avatar-badge').textContent = user.full_name[0].toUpperCase();
        feedback.className = 'feedback text-success';
        feedback.textContent = 'Đã lưu thông tin.';
      } catch (err) {
        feedback.textContent = err.code === 'DUPLICATE_ENTRY' ? 'Email đã được sử dụng.' : err.message;
      } finally {
        buttons.forEach(b => { b.disabled = false; });
      }
    });
  }
})();
