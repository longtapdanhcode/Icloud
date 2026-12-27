# Ảnh sản phẩm

Ảnh là tùy chọn. ADMIN và STAFF có thể thêm, thay hoặc gỡ ảnh khi lưu sản phẩm. Chỉ ADMIN có quyền xóa sản phẩm. Khi có lịch sử giao dịch, hệ thống giữ nguyên quy tắc chặn xóa.

## Cấu hình

- Cài các thư viện trong tệp khóa bằng `npm ci` trên Node.js 22 hoặc mới hơn. Chạy `npm run db:migrate` cho cơ sở dữ liệu của môi trường tương ứng. Migration bổ sung hai cột cho phép NULL vào bảng products. Không cần chạy lại seed hoặc reset.
- Khi phát triển trên máy với MySQL local, để trống ba biến bên dưới để lưu ảnh trong `.local-product-images/`. Git bỏ qua thư mục này. Giữ cả thư mục và cơ sở dữ liệu nếu sao lưu bản demo.
- Trên Render, đặt `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` trong Environment của dịch vụ web. Giữ khóa ở máy chủ. Đặt `NODE_ENV=production`. Cấu hình trong render.yaml chạy migration trước khi khởi động.
- Production thiếu cấu hình Cloudinary vẫn lưu được sản phẩm không có ảnh. Yêu cầu lưu kèm tệp sẽ trả lỗi 503. Ảnh local không tự chuyển sang Cloudinary khi deploy. Chọn lại ảnh theo SKU ở môi trường đích.
- Ảnh dùng URL công khai. Chỉ dùng ảnh sản phẩm được phép công bố. Nếu thao tác dọn ảnh cũ gặp lỗi, kiểm tra cảnh báo `[product-images]` trên máy chủ trước khi dọn thủ công.

## API

Các yêu cầu POST và PUT sản phẩm cũ vẫn dùng JSON. Khi gửi ảnh, dùng multipart/form-data với trường `product` chứa chuỗi JSON của thông tin sản phẩm và trường `image` chứa một tệp JPG, PNG hoặc WebP tĩnh, tối đa 5 MB và 25 megapixel. Máy chủ kiểm tra nội dung và chuyển ảnh sang WebP, cạnh dài tối đa 960 px.

Khi PUT, bỏ qua ảnh để giữ nguyên hoặc gửi `{"remove_image": true}` để gỡ. API danh sách và chi tiết trả `image_url`. Máy chủ quản lý `image_public_id`.

## Kiểm tra trước khi demo trên cloud

Tạo sản phẩm thử có ảnh, tải lại danh sách, kiểm tra cả bảng và lưới. Thay ảnh, lưu, xác nhận URL mới và kiểm tra ảnh cũ đã được dọn trên Cloudinary. Thử gỡ ảnh rồi lưu lại. Bộ kiểm thử tự động dùng ổ đĩa local và mô phỏng SDK Cloudinary, không cần khóa thật.
