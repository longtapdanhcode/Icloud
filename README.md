# Cloud Inventory

Hệ thống quản lý sản phẩm và tồn kho cho cửa hàng/doanh nghiệp nhỏ, triển khai trên Render (web) và Railway (MySQL 8.4).

**Stack:** Node.js 22+ • Express 5 • MySQL 8 • Bootstrap • Render + Railway MySQL • GitHub Actions

**Production:** https://cloud-inventory-ruyb.onrender.com (kiểm tra trạng thái: [`/health`](https://cloud-inventory-ruyb.onrender.com/health)). Lần mở đầu có thể chờ 1–3 phút vì gói Free của Render tắt app khi không có ai dùng.

## Kiến trúc

```mermaid
flowchart LR
  user[Trình duyệt] -- HTTPS --> render
  subgraph render[Render, gói Free]
    app[Node.js / Express<br/>API + trang tĩnh public/]
  end
  app -- TLS --> db[(Railway MySQL 8.4)]
  dev[Lập trình viên] -- Pull Request --> gh[GitHub]
  gh -- "CI: test + gitleaks" --> gh
  gh -- "merge main, CI xanh: auto-deploy" --> render
  gh -- "smoke test mỗi sáng" --> app
```

Một backend Express chia module (modular monolith), phục vụ cả API `/api/*` lẫn giao diện HTML/Bootstrap. Secret (`DATABASE_URL`, `JWT_SECRET`, `DB_CA_CERT`) chỉ nằm trong biến môi trường của Render.

## Chạy trên máy (khoảng 10 phút)

Yêu cầu: Node.js 22+, Docker Desktop (để chạy MySQL).

```bash
git clone https://github.com/longtapdanhcode/Icloud.git && cd Icloud
npm install
cp .env.example .env
docker compose up -d       # chạy MySQL local trên cổng 3306
npm run db:migrate         # tạo/cập nhật bảng
npm run db:seed            # nạp dữ liệu mẫu
npm run dev                # http://localhost:3000, tự restart khi sửa code
```

Kiểm tra: mở http://localhost:3000/health và thấy `"db":"up"`.

Tài khoản mẫu (chỉ dùng ở local): `admin@inventory.local / Admin@123` (ADMIN), `staff@inventory.local / Staff@123` (STAFF). Production dùng mật khẩu khác, hỏi Người 4.

Không dùng Docker? Có thể cài MySQL 8 trực tiếp, tạo database `inventory`, rồi sửa `DATABASE_URL` trong `.env`.

## Lệnh

| Lệnh | Mô tả |
|---|---|
| `npm run dev` | Chạy server, tự reload khi sửa code |
| `npm start` | Chạy server (production) |
| `npm test` | Chạy test |
| `npm run db:migrate` | Chạy các migration chưa chạy trong `db/migrations/` (không xóa dữ liệu) |
| `npm run db:migrate:status` | Xem migration nào đã chạy, đang chờ, hoặc bị sửa |
| `npm run db:migrate:new -- <ten>` | Tạo file migration mới để thay đổi schema |
| `npm run db:seed` | Nạp dữ liệu mẫu (chạy lại không bị trùng) |
| `npm run db:reset` | **Xóa toàn bộ bảng**, tạo lại và seed (chỉ dùng local) |
| `npm run db:backup` | Sao lưu DB ra `backups/*.sql.gz` (cần Docker). Xem [docs/BACKUP_RESTORE.md](docs/BACKUP_RESTORE.md) |
| `npm run db:restore -- <file>` | Khôi phục file backup vào DB local `inventory_restore` |
| `npm run db:compare` | Đối chiếu DB gốc với bản khôi phục, từng bảng |
| `BASE_URL=<url> npm run smoke` | Smoke test một môi trường đang chạy (mặc định `http://localhost:3000`) |

## Cấu trúc

```
src/
├── app.js                 # cấu hình Express, gắn router các module
├── server.js              # khởi động server, tắt an toàn khi redeploy
├── config/                # env.js (biến môi trường), db.js (pool MySQL, withTransaction)
├── middlewares/           # errorHandler.js, auth.js, role.js
├── utils/                 # response.js, AppError.js, pagination.js
└── modules/
    ├── health/            # GET /health
    ├── auth/              # /api/auth
    ├── products/          # /api/products
    ├── categories/        # /api/categories
    ├── suppliers/         # /api/suppliers
    ├── inventory/         # /api/stock-transactions
    └── dashboard/         # /api/dashboard
public/                    # frontend tĩnh (HTML/CSS/JS)
db/migrations/             # thay đổi schema theo thứ tự (xem docs/DATABASE_MIGRATIONS.md)
scripts/                   # migrate, seed, smoke test, backup/restore
tests/                     # node:test + supertest
docs/                      # tài liệu, xem mục Tài liệu bên dưới
postman/                   # Postman collection và environment
```

Mỗi người chỉ làm trong thư mục module của mình. Router đã được gắn sẵn trong `src/app.js` nên **không cần sửa app.js**, tránh xung đột merge.

## Quy ước

- API: xem [docs/API_CONVENTIONS.md](docs/API_CONVENTIONS.md). Mọi response theo dạng `{ success, data, meta }` hoặc `{ success: false, error }`.
- Lỗi: `throw AppError.notFound(...)`, `AppError.conflict('INSUFFICIENT_STOCK', ...)`. Express 5 tự bắt lỗi async, không cần `try/catch` trong controller.
- Nghiệp vụ kho: dùng `db.withTransaction(async (conn) => { ... })`.
- Đổi schema (thêm bảng/cột/index): **không sửa file migration cũ**, tạo file mới bằng `npm run db:migrate:new -- <ten>`. Xem [docs/DATABASE_MIGRATIONS.md](docs/DATABASE_MIGRATIONS.md).

## Quy trình Git

1. Tạo nhánh từ `main`: `git checkout -b feature/products-crud`.
2. Commit nhỏ, rõ ràng: `feat(products): add pagination`.
3. Mỗi ngày cập nhật: `git pull origin main` vào nhánh của mình.
4. Push và mở Pull Request vào `main`. CI phải xanh và có ít nhất 1 người duyệt.
5. Merge vào `main`, CI xanh thì Render tự deploy.

**Không bao giờ commit `.env`, mật khẩu hoặc key.**

## Tài liệu

| Tài liệu | Nội dung |
|---|---|
| [docs/API_CONVENTIONS.md](docs/API_CONVENTIONS.md) | Quy ước API, mã lỗi, phân trang |
| [docs/DATABASE_MIGRATIONS.md](docs/DATABASE_MIGRATIONS.md) | Cách thay đổi schema |
| [docs/RENDER_SETUP.md](docs/RENDER_SETUP.md) | Triển khai Render + Railway, CI/CD, log, bảo mật |
| [docs/RUNBOOK.md](docs/RUNBOOK.md) | Vận hành: deploy, rollback, xem log, xử lý sự cố |
| [docs/BACKUP_RESTORE.md](docs/BACKUP_RESTORE.md) | Sao lưu, khôi phục và biên bản restore thử |
| [docs/LIMITS.md](docs/LIMITS.md) | Giới hạn, chi phí gói Free và số liệu hiệu năng |
| [docs/DEMO.md](docs/DEMO.md) | Kịch bản demo và chuẩn bị |
| [docs/ACCEPTANCE.md](docs/ACCEPTANCE.md) | Checklist và biên bản nghiệm thu |
| [postman/README.md](postman/README.md) | Postman collection cho toàn bộ API, chạy trên local hoặc production |
