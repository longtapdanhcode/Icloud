# Triển khai Render và Railway MySQL

Render chạy ứng dụng Node.js/Express. Railway chạy MySQL 8.4 và lưu dữ liệu trên volume riêng.

## Bước 1. Chuẩn bị MySQL trên Railway

1. Tạo service từ image Docker `mysql:8.4`. Gắn volume `mysql-data` tại `/var/lib/mysql`.
2. Tạo schema `inventory` và tài khoản ứng dụng chỉ có quyền trên schema này. Giữ tài khoản root cho thao tác quản trị nội bộ.
3. Cấu hình chứng chỉ và khóa TLS trên MySQL, bật `require_secure_transport=ON`, rồi kiểm tra service khởi động thành công. Render cần nội dung PEM của CA ký chứng chỉ này.
4. Trong **Settings → Networking**, dùng [TCP Proxy](https://docs.railway.com/networking/tcp-proxy) cho cổng nội bộ 3306. Lấy hostname và cổng công khai từ Railway.

URL kết nối có dạng `mysql://<user>:<password>@<proxy-host>:<proxy-port>/inventory?ssl-mode=REQUIRED`. Đặt URL và CA trong biến môi trường của Render. Nếu mật khẩu có ký tự đặc biệt, mã hóa phần mật khẩu theo chuẩn URL.

## Bước 2. Chuẩn bị dữ liệu

- Nếu đã có dữ liệu, khôi phục bản sao lưu vào schema đích theo [BACKUP_RESTORE.md](BACKUP_RESTORE.md).
- Với môi trường mới cần dữ liệu mẫu, chạy `npm run db:migrate` rồi `npm run db:seed` với `DATABASE_URL` và `DB_CA_CERT` của môi trường đó. Khi seed production, đặt `SEED_ADMIN_PASSWORD` và `SEED_STAFF_PASSWORD` trước khi chạy.

## Bước 3. Cấu hình web service trên Render

1. Đăng ký https://dashboard.render.com bằng GitHub, cấp quyền cho repo `longtapdanhcode/Icloud`.
2. **New → Blueprint**, chọn repo `Icloud`. Render đọc `render.yaml` và tạo service `cloud-inventory`:
   - Build `npm ci`, start `npm run db:migrate && npm start`.
   - Health check `/health`, vùng Singapore, gói Free.
   - `JWT_SECRET` được Render tự sinh ngẫu nhiên.
   - Chỉ deploy khi CI trên GitHub xanh (`autoDeployTrigger: checksPass`).
3. Render hỏi 2 biến không lưu trong Git:

   | Biến | Giá trị |
   |---|---|
   | `DATABASE_URL` | URL MySQL qua TCP Proxy của Railway |
   | `DB_CA_CERT` | Toàn bộ nội dung `ca.pem`, gồm cả dòng `-----BEGIN/END CERTIFICATE-----` |

4. **Apply**, chờ deploy xong. Domain có dạng `https://cloud-inventory-xxxx.onrender.com`.
5. Kiểm tra: `https://<domain>/health` phải trả `{"status":"ok","db":"up",...}`, và `version` là 7 ký tự đầu của commit đang chạy.

Nếu không dùng Blueprint: **New → Web Service**, chọn repo, rồi nhập tay đúng các giá trị ở trên (Runtime Node, Build `npm ci`, Start `npm run db:migrate && npm start`, Health Check Path `/health`, thêm `NODE_ENV=production`, `NODE_VERSION=22` và các biến môi trường).

## Deploy tự động (CI/CD)

PR → GitHub Actions chạy test → merge `main` → CI xanh → Render build và deploy → health check đạt → chuyển traffic sang bản mới. Nếu health check lỗi, bản cũ vẫn chạy.

## Vận hành

| Việc | Ở đâu |
|---|---|
| Log app | Render → service → **Logs** |
| Băng thông và sự kiện deploy | Render → service → **Metrics** / **Events** |
| Rollback | Render → **Events** → chọn deploy cũ → **Rollback** |
| Metrics và log MySQL | Railway → **MySQL → Metrics** hoặc **Deployments → View logs** |
| Backup MySQL | `npm run db:backup`, xem [BACKUP_RESTORE.md](BACKUP_RESTORE.md). Kiểm tra lịch sao lưu trong Railway → **Backups** |
| Smoke test | GitHub → Actions → **Smoke test (production)** → Run workflow, hoặc `BASE_URL=<domain> npm run smoke` |

### Đọc log

Ở production, mỗi request là một dòng JSON:

```json
{"level":"warn","type":"request","requestId":"3bdbf1a2-...","method":"POST","path":"/api/auth/login","status":401,"durationMs":53.4,"ip":"...","userId":1}
```

- Lọc trên Render Logs: gõ `"level":"error"` để xem lỗi, `"status":5` để xem lỗi 5xx, hoặc dán `requestId`.
- Lỗi 500 trả về cho người dùng có `error.requestId`. Khi có người báo lỗi, xin mã này rồi tìm trong Logs để thấy đúng dòng `"type":"exception"` kèm stack trace.
- `/health` thành công không được ghi log, vì Render gọi liên tục.

### Smoke test

Workflow `.github/workflows/smoke.yml` chạy lúc 08:00 giờ Việt Nam mỗi ngày, hoặc khi bấm **Run workflow**. Nó kiểm tra 13 mục: `/health` (app và DB), trang chủ, header bảo mật, chuẩn lỗi 404, API khi không có token (401), đăng nhập, danh sách sản phẩm, danh mục, nhà cung cấp, phiếu kho, và STAFF bị chặn ở `/api/users` (403).

Để smoke test thử cả đăng nhập, thêm 2 secret trong GitHub → Settings → Secrets and variables → Actions:
`SMOKE_EMAIL`, `SMOKE_PASSWORD` (nên dùng tài khoản STAFF).

Workflow này **không chạy khi push**. Render chỉ deploy khi mọi check của commit xanh: nếu smoke test chờ bản deploy mới thì hai bên sẽ chờ nhau mãi. Sau khi merge, đợi Render deploy xong rồi bấm Run workflow, có thể nhập commit vào ô `expect_version` để chắc chắn đúng bản.

### Bảo mật đã bật

- Giới hạn đăng nhập: tối đa 10 lần mỗi 15 phút cho mỗi IP, lần vượt trả `429 TOO_MANY_REQUESTS`.
  - IP người dùng lấy từ header `CF-Connecting-IP` do Cloudflare (đứng trước Render) đặt, vì `req.ip` trên Render chỉ là IP của proxy và thay đổi theo từng request. Chỉ tin header này khi chạy trên Render (`RENDER=true`). Đặt `TRUST_CF_CONNECTING_IP=false` để tắt, hoặc `=true` để bật ở nơi khác có Cloudflare phía trước.
- GitHub secret scanning và push protection: GitHub chặn push có chứa key.
- CI job `secrets` (gitleaks, cấu hình trong `.gitleaks.toml`): quét các commit của mỗi PR, bắt cả chuỗi kết nối DB có mật khẩu và các dòng `*_SECRET=`, `*_PASSWORD=`.

## Giới hạn gói Free cần biết

Render tắt app sau 15 phút không có request, lần mở sau chờ 1–3 phút. Railway Free áp dụng hạn mức tài nguyên theo workspace. Chi tiết và cách xử lý: [LIMITS.md](LIMITS.md).

## Xử lý sự cố

Xem thêm [RUNBOOK.md](RUNBOOK.md).


| Triệu chứng | Nguyên nhân thường gặp |
|---|---|
| `/health` trả `"db":"down"` | Sai `DATABASE_URL` hoặc MySQL trên Railway chưa sẵn sàng |
| Log có `HANDSHAKE_SSL_ERROR` | `DB_CA_CERT` sai hoặc thiếu dòng BEGIN/END |
| Log có `SSL enabled without DB_CA_CERT` | Chưa đặt `DB_CA_CERT`: vẫn chạy nhưng không xác minh server, nên bổ sung |
| Deploy treo ở health check | App không kết nối được DB: xem Logs |
| `Missing required environment variables` | Thiếu `DATABASE_URL` hoặc `JWT_SECRET` |
