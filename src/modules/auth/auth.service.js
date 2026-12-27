const { validateFullName, validateEmail, validatePassword } = require('../../utils/accountFields');
const { sessionTag } = require('../../utils/sessionTag');
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

const { query } = require("../../config/db");
const env = require("../../config/env");
const AppError = require("../../utils/AppError");

async function login(email, password) {
  // Chuẩn hóa email.
  const normalizedEmail = email.trim().toLowerCase();

  // Tìm tài khoản trong database.
  const users = await query(
    `SELECT id, full_name, email, password_hash, role, status
   FROM users
   WHERE email = ?
   LIMIT 1`,
    [normalizedEmail],
  );

  const user = users[0];

  // Không tiết lộ email có tồn tại hay không.
  if (!user) {
    throw AppError.unauthorized("Email hoặc mật khẩu không đúng");
  }
  // So sánh mật khẩu với password_hash đã lưu.
  const passwordIsValid = await bcrypt.compare(password, user.password_hash);

  if (!passwordIsValid) {
    throw AppError.unauthorized("Email hoặc mật khẩu không đúng");
  }

  // Kiểm tra tài khoản có bị khóa không sau khi xác thực mật khẩu.
  if (user.status === "LOCKED") {
    throw AppError.forbidden("Tài khoản đã bị khóa");
  }
  // Kiểm tra cấu hình JWT.
  if (!env.JWT_SECRET) {
    throw new Error("JWT_SECRET chưa được cấu hình trong file .env");
  }

  // Tạo JWT chứa thông tin cần thiết của người dùng.
  const token = jwt.sign(
    {
      id: user.id,
      session: sessionTag(user),
      email: user.email,
      role: user.role,
    },
    env.JWT_SECRET,
    {
      expiresIn: env.JWT_EXPIRES_IN,
    },
  );

  // Trả dữ liệu cho controller.
  return {
    token,
    token_type: "Bearer",
    expires_in: env.JWT_EXPIRES_IN,
    user: {
      id: user.id,
      full_name: user.full_name,
      email: user.email,
      role: user.role,
    },
  };
}

async function getCurrentUser(userId) {
  const users = await query(
    `SELECT id, full_name, email, role, created_at
     FROM users
     WHERE id = ?
     LIMIT 1`,
    [userId],
  );

  if (users.length === 0) {
    throw AppError.unauthorized("Tài khoản không còn tồn tại");
  }

  return users[0];
}

async function updateMe(id, data, changePassword = false) {
  const [user] = await query('SELECT email, password_hash FROM users WHERE id = ?', [id]);
  if (!user) throw AppError.unauthorized();
  const email = changePassword ? user.email : validateEmail(data.email);
  const sensitive = changePassword || email !== user.email;
  if (sensitive && (typeof data.current_password !== 'string' ||
      !await bcrypt.compare(data.current_password, user.password_hash))) {
    throw AppError.badRequest('Mật khẩu hiện tại không đúng.');
  }
  let fields;
  if (changePassword) {
    const password = validatePassword(data.new_password);
    if (await bcrypt.compare(password, user.password_hash)) {
      throw AppError.badRequest('Mật khẩu mới phải khác mật khẩu hiện tại.');
    }
    fields = { password_hash: await bcrypt.hash(password, 10) };
  } else {
    fields = { full_name: validateFullName(data.full_name), email };
  }
  const result = await query(
    "UPDATE users SET ? WHERE id = ? AND BINARY password_hash = ? AND email = ? AND status = 'ACTIVE'",
    [fields, id, user.password_hash, user.email],
  );
  if (!result.affectedRows) throw AppError.conflict('PROFILE_CHANGED', 'Hồ sơ đã thay đổi. Hãy tải lại trang.');
  return { user: await getCurrentUser(id), loginRequired: sensitive };
}

module.exports = {
  updateMe,
  login,
  getCurrentUser,
};
