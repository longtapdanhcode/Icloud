const loginForm = document.getElementById("loginForm");
const loginButton = document.getElementById("loginButton");
const loginMessage = document.getElementById("loginMessage");

const loginView = document.getElementById("loginView");

// Hiển thị thông báo trên giao diện.
function showMessage(message, type = "danger") {
  loginMessage.textContent = message;
  loginMessage.className = `alert alert-${type}`;
}

// Chuyển sang giao diện đăng nhập.
function showLogin() {
  loginView.classList.remove("d-none");
}

// Gọi GET /api/auth/me để xác minh token và lấy thông tin user.
async function loadCurrentUser(token) {
  const response = await fetch("/api/auth/me", {
    method: "GET",
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  const result = await response.json();

  if (!response.ok || result.success === false) {
    throw new Error(
      result.message ||
        result.error?.message ||
        "Phiên đăng nhập không hợp lệ.",
    );
  }

  // Hỗ trợ response có dạng { success: true, data: {...} }.
  const user = result.data?.user || result.data;

  if (!user || !user.email) {
    throw new Error("Không tải được thông tin tài khoản. Hãy đăng nhập lại.");
  }

  return user;
}

// Xử lý sự kiện nhấn nút Đăng nhập.
loginForm.addEventListener("submit", async function (event) {
  event.preventDefault();

  const email = document.getElementById("email").value.trim();
  const password = document.getElementById("password").value;

  loginButton.disabled = true;
  loginButton.textContent = "Đang đăng nhập...";
  loginMessage.classList.add("d-none");

  try {
    const response = await fetch("/api/auth/login", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ email, password }),
    });

    const result = await response.json();

    if (!response.ok || result.success === false) {
      let msg = result.message || result.error?.message || "Email hoặc mật khẩu không chính xác.";
      if (msg === "Lỗi hệ thống" || response.status === 500) {
        msg = "Tạm thời không thể đăng nhập. Hãy thử lại sau.";
      }
      throw new Error(msg);
    }

    // Backend trả token trong data.
    const data = result.data;

    if (!data?.token) {
      throw new Error("Không thể đăng nhập. Hãy thử lại.");
    }

    // Lưu token vào localStorage theo quyết định thống nhất chung của nhóm
    if (window.Api) {
      window.Api.setToken(data.token);
    } else {
      localStorage.setItem("accessToken", data.token);
    }

    // Gọi API /me để lấy thông tin người dùng từ Backend.
    await loadCurrentUser(data.token);
    window.location.replace("/dashboard.html");
  } catch (error) {
    if (window.Api) {
      window.Api.clearToken();
    } else {
      localStorage.removeItem("accessToken");
    }
    showLogin();
    showMessage(error instanceof TypeError || error instanceof SyntaxError
      ? "Không thể đăng nhập. Kiểm tra kết nối rồi thử lại."
      : error.message || "Không thể đăng nhập. Hãy thử lại.");
  } finally {
    loginButton.disabled = false;
    loginButton.textContent = "Đăng nhập";
  }
});

// Khôi phục giao diện khi tải lại trang nếu token vẫn hợp lệ.
async function initAuth() {
  const urlParams = new URLSearchParams(window.location.search);
  const reason = urlParams.get("reason");
  if (reason === "updated") {
    showMessage("Đã cập nhật tài khoản. Vui lòng đăng nhập lại.", "success");
  } else if (reason === "expired") {
    showMessage("Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.");
  } else if (reason === "unauthenticated") {
    showMessage("Vui lòng đăng nhập để tiếp tục.");
  }

  const token = window.Api ? window.Api.getToken() : localStorage.getItem("accessToken");

  if (!token) {
    showLogin();
    return;
  }

  try {
    await loadCurrentUser(token);
    window.location.replace("/dashboard.html");
  } catch (error) {
    if (window.Api) {
      window.Api.clearToken();
    } else {
      localStorage.removeItem("accessToken");
    }
    showLogin();
  }
}

initAuth();

const togglePassword = document.getElementById('togglePassword');
togglePassword.addEventListener('click', () => {
  const input = document.getElementById('password');
  const show = input.type === 'password';
  input.type = show ? 'text' : 'password';
  togglePassword.setAttribute('aria-label', show ? 'Ẩn mật khẩu' : 'Hiện mật khẩu');
  togglePassword.querySelector('i').className = show ? 'bi bi-eye-slash' : 'bi bi-eye';
});
