const AppError = require('./AppError');

function validateFullName(full_name) {
  if (
    typeof full_name !== "string" ||
    !full_name.trim() ||
    full_name.trim().length > 100
  ) {
    throw AppError.badRequest(
      "Họ tên là bắt buộc và không được vượt quá 100 ký tự",
    );
  }

  return full_name.trim();
}

// Kiểm tra email
function validateEmail(email) {
  if (
    typeof email !== "string" ||
    email.trim().length > 150 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
  ) {
    throw AppError.badRequest("Email không hợp lệ");
  }

  return email.trim().toLowerCase();
}

// Kiểm tra mật khẩu
function validatePassword(password) {
  if (
    typeof password !== "string" ||
    password.length < 8 ||
    Buffer.byteLength(password, "utf8") > 72
  ) {
    throw AppError.badRequest(
      "Mật khẩu phải có ít nhất 8 ký tự và tối đa 72 byte",
    );
  }

  return password;
}

module.exports = { validateFullName, validateEmail, validatePassword };
