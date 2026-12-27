/**
 * Cloud Inventory - Common Layout Component
 * Tự động render Sidebar + Topbar vào `<div id="app-layout">`,
 * tô sáng mục đang mở, ẩn menu ADMIN nếu user là STAFF, gắn nút Đăng xuất.
 */

(function () {
  function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, (char) => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#039;',
    })[char]);
  }

  const Layout = {
    /**
     * Render layout hoàn chỉnh
     * @param {object} params
     * @param {'products'|'product-form'|'categories'|'category-form'|'dashboard'|'users'|'suppliers'|'stock-transactions'|'profile'} params.active
     * @param {object} params.user
     */
    render({ active = 'dashboard', user = null } = {}) {
      const container = document.getElementById('app-layout');
      if (!container) return;

      const role = String(user?.role || 'STAFF').toUpperCase();
      const fullName = user?.full_name || 'Người dùng';
      const email = user?.email || 'user@cloudinventory.vn';
      const avatarInitial = (fullName || 'U').trim().charAt(0).toUpperCase();

      const safeRole = escapeHtml(role);
      const safeFullName = escapeHtml(fullName);
      const safeEmail = escapeHtml(email);
      const safeInitial = escapeHtml(avatarInitial);

      const roleBadgeClass = role === 'ADMIN'
        ? 'badge bg-success-subtle text-success-emphasis border border-success-subtle px-2 py-1'
        : 'badge bg-info-subtle text-info-emphasis border border-info-subtle px-2 py-1';

      // 1. Sidebar HTML
      const menus = [
        ['dashboard', 'grid-1x2', 'Tổng quan', 'Kho hàng'],
        ['products', 'box-seam', 'Sản phẩm'],
        ['categories', 'tags', 'Danh mục'],
        ['suppliers', 'truck', 'Nhà cung cấp'],
        ['stock-transactions', 'arrow-left-right', 'Nhập / Xuất kho', 'Giao dịch'],
      ];
      if (role === 'ADMIN') menus.push(['users', 'people', 'Nhân viên', 'Quản trị']);
      menus.push(['profile', 'person-circle', 'Hồ sơ cá nhân', 'Tài khoản']);
      const sidebarHtml = `
        <div class="sidebar-backdrop" id="sidebarBackdrop"></div>
        <aside class="admin-sidebar" id="adminSidebar" aria-label="Menu điều hướng chính">
          <a href="/dashboard.html" class="sidebar-brand text-decoration-none" aria-label="Cloud Inventory">
            <div class="brand-icon" aria-hidden="true">
              <i class="bi bi-boxes"></i>
            </div>
            <div>
              <div class="fw-bold text-white">Cloud Inventory</div>
              <div style="font-size: 0.7rem; font-weight: 400; color: #cbd5e1;">Quản lý kho</div>
            </div>
          </a>

          <button type="button" class="btn menu-close" id="closeMenu" aria-label="Đóng menu">
            <i class="bi bi-x-lg" aria-hidden="true"></i>
          </button>
          <ul class="sidebar-menu">
            ${menus.map(([href, icon, title, section]) => {
              const current = active === href || (active === 'category-form' && href === 'categories') ||
                (active === 'product-form' && href === 'products');
              return `${section ? '<li class="menu-header">' + section + '</li>' : ''}
                <li class="menu-item"><a href="/${href}.html" title="${title}" aria-label="${title}"
                  class="menu-link${current ? ' active' : ''}" ${current ? 'aria-current="page"' : ''}>
                  <i class="bi bi-${icon}" aria-hidden="true"></i><span>${title}</span>
                </a></li>`;
            }).join('')}
          </ul>

          <div class="sidebar-footer">
            <div class="d-flex align-items-center justify-content-between gap-2">
              <div class="d-flex align-items-center gap-2 text-truncate">
                <div class="avatar-badge bg-primary text-white" aria-hidden="true">${safeInitial}</div>
                <div class="text-truncate">
                  <div id="sidebarName" class="small fw-bold text-white text-truncate">${safeFullName}</div>
                  <div class="small text-truncate" style="font-size: 0.75rem; color: #cbd5e1;">${safeEmail}</div>
                </div>
              </div>
            </div>
          </div>
        </aside>
      `;

      // 2. Navbar HTML
      const navbarHtml = `
        <header class="admin-navbar">
          <div class="d-flex align-items-center gap-2 gap-sm-3 min-w-0">
            <button class="btn sidebar-toggle" id="sidebarToggle" type="button" aria-label="Mở menu điều hướng" aria-controls="adminSidebar" aria-expanded="false">
              <i class="bi bi-list fs-5" aria-hidden="true"></i>
            </button>
            <nav aria-label="breadcrumb" class="min-w-0">
              <ol class="breadcrumb mb-0 small flex-nowrap">
                <li class="breadcrumb-item d-none d-sm-inline-block"><a href="/dashboard.html" class="text-decoration-none text-muted">Trang chủ</a></li>
                <li class="breadcrumb-item active text-dark fw-semibold text-truncate" aria-current="page">${this.getPageTitle(active)}</li>
              </ol>
            </nav>
          </div>

          <div class="d-flex align-items-center gap-2 gap-sm-3 flex-shrink-0">
            <span class="${roleBadgeClass}">
              <i class="bi bi-shield-check me-1" aria-hidden="true"></i>${safeRole}
            </span>
            <button id="btnNavbarLogout" class="btn btn-sm btn-outline-danger" type="button">
              <i class="bi bi-box-arrow-right me-1" aria-hidden="true"></i><span class="d-none d-sm-inline">Đăng xuất</span><span class="d-inline d-sm-none">Thoát</span>
            </button>
          </div>
        </header>
      `;

      // Tìm thẻ main nội dung trang
      const mainEl = document.querySelector('main') || document.querySelector('.page-content');

      // Thiết lập wrapper flexbox
      container.className = 'admin-wrapper';
      container.innerHTML = `
        ${sidebarHtml}
        <div class="admin-main" id="adminMainContainer">
          ${navbarHtml}
        </div>
      `;

      // Đưa main nội dung vào trong .admin-main
      if (mainEl) {
        document.getElementById('adminMainContainer').appendChild(mainEl);
      }

      // Xử lý sự kiện đăng xuất
      const handleLogout = () => {
        if (confirm('Bạn muốn đăng xuất?')) {
          if (window.Api) {
            window.Api.clearToken();
          } else {
            localStorage.removeItem('accessToken');
          }
          window.location.href = '/index.html';
        }
      };

      const btnNavbarLogout = document.getElementById('btnNavbarLogout');
      if (btnNavbarLogout) btnNavbarLogout.addEventListener('click', handleLogout);

      // Xử lý toggle sidebar trên thiết bị di động
      const toggleBtn = document.getElementById('sidebarToggle');
      const sidebar = document.getElementById('adminSidebar');
      const backdrop = document.getElementById('sidebarBackdrop');
      if (toggleBtn && sidebar) {
        const setMenuOpen = (isOpen) => {
          sidebar.classList.toggle('show', isOpen);
          sidebar.inert = !isOpen;
          document.getElementById('adminMainContainer').inert = isOpen;
          toggleBtn.setAttribute('aria-label', isOpen ? 'Đóng menu' : 'Mở menu');
          if (backdrop) backdrop.classList.toggle('show', isOpen);
          toggleBtn.setAttribute('aria-expanded', String(isOpen));
        };
        const desktop = window.matchMedia('(min-width: 992px)');
        const applyMode = () => {
          setMenuOpen(false);
          const compact = desktop.matches && localStorage.getItem('compactMenu') === '1';
          container.classList.toggle('compact', compact);
          sidebar.inert = !desktop.matches;
          toggleBtn.setAttribute('aria-expanded', String(desktop.matches && !compact));
          toggleBtn.setAttribute('aria-label', desktop.matches && !compact ? 'Thu gọn menu' : 'Mở menu');
        };
        desktop.addEventListener('change', applyMode);
        applyMode();
        toggleBtn.addEventListener('click', () => {
          if (desktop.matches) {
            localStorage.setItem('compactMenu', container.classList.contains('compact') ? '0' : '1');
            applyMode();
          } else {
            setMenuOpen(!sidebar.classList.contains('show'));
            if (sidebar.classList.contains('show')) sidebar.querySelector('.menu-link.active')?.focus();
          }
        });
        document.getElementById('closeMenu').addEventListener('click', () => {
          setMenuOpen(false);
          toggleBtn.focus();
        });
        if (backdrop) {
          backdrop.addEventListener('click', () => setMenuOpen(false));
        }
        document.addEventListener('keydown', (e) => {
          if (e.key === 'Escape' && sidebar.classList.contains('show')) {
            setMenuOpen(false);
            toggleBtn.focus();
          }
        });
      }
    },

    getPageTitle(active) {
      switch (active) {
        case 'profile': return 'Hồ sơ cá nhân';
        case 'products': return 'Danh sách sản phẩm';
        case 'product-form': return 'Thông tin sản phẩm';
        case 'categories': return 'Quản lý danh mục';
        case 'category-form': return 'Thông tin danh mục';
        case 'dashboard': return 'Tổng quan';
        case 'users': return 'Quản lý nhân viên';
        case 'suppliers': return 'Quản lý nhà cung cấp';
        case 'stock-transactions': return 'Quản lý nhập / xuất kho';
        default: return 'Quản trị hệ thống';

      }
    },
  };

  window.Layout = Layout;
})();
