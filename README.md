# YEP Gift — Year End Party 2026

Ứng dụng web tổ chức trò chơi bốc thăm & trao quà Year End Party (**YEP Gift**), thiết kế theo theme sáng vui vẻ dịp cuối năm, sử dụng **Cloudflare Workers** + **Neon Serverless Postgres**.

## Tính năng chính
- **Trang Quay Số (`/`)**:
  - 2 chế độ: **Quay Số May Mắn** (âm thanh + confetti) và **Hộp Quà Bí Ẩn**.
  - **2 trường hợp tặng quà**:
    - **Tự do**: Tự bóc quà hoặc mời bất kỳ ai lên tặng.
    - **Chỉ định người tặng**: Hiển thị rõ tên và số STT người lên trao quà.
  - **Hỗ trợ tặng/nhận nhiều phần quà**:
    - 1 người tặng có thể chuẩn bị nhiều phần quà và được mời lên tặng nhiều lần (không bị loại sau 1 lần tặng).
    - 1 người nhận có thể sở hữu nhiều số quà và nhận nhiều phần quà; quay trúng số nào chỉ loại đúng số đó.
- **Trang Setup & Số (`/#setup`)**:
  - Phân quyền 3 tài khoản Ban Tổ Chức (mã PIN mặc định: `2026`, chỉnh sửa được trực tiếp trên web).
  - Quản lý tách biệt **Số Quà** và **Danh sách Người chơi** (không hiển thị bộ phận; người không có số quà tự động không tham gia).
  - Reset lượt quay, khôi phục dữ liệu PDF gốc, Export/Import JSON.

## Cấu hình Neon Postgres trên Cloudflare Workers
1. Tạo database Postgres miễn phí tại [Neon](https://neon.tech) và copy **Connection String** (`postgres://...`).
2. Vào **Cloudflare Dashboard → Workers & Pages → `yep-gift` → Settings → Variables and Secrets**.
3. Thêm Secret tên **`DATABASE_URL`** với giá trị là Neon Connection String.
4. Khi mở web lần đầu, Worker sẽ tự động tạo các bảng trong Neon ([schema.sql](db/schema.sql)) và nạp dữ liệu ban đầu!
