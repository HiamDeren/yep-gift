# YEP Gift — Year End Party 2026

Ứng dụng web tổ chức trò chơi bốc thăm & trao quà Year End Party (**YEP Gift**), giao diện vé lô tô (xem [UI_STYLE_GUIDE.md](UI_STYLE_GUIDE.md)), sử dụng **Vercel** + **Neon Serverless Postgres**.

## Tính năng chính
- **Trang Quay Số (`/`)**:
  - Bấm **Quay số** (hoặc phím cách), hoặc bấm thẳng một ô trên bảng số. Có âm thanh và pháo giấy.
  - **2 trường hợp tặng quà**:
    - **Tự do**: Mời bất kỳ ai lên tặng. Nhập số của người đó (ví dụ 37), app hiện tên người đó. Số đã lên trao rồi thì không nhập lại được. Người không có số thì nhập tên.
    - **Chỉ định người tặng**: Hiển thị rõ tên và số STT người lên trao quà.
    - Trong cả hai trường hợp, số của người lên trao bị loại khỏi vòng quay sau khi trao. Hoàn tác lượt đó thì số được trả lại.
  - **Hỗ trợ tặng/nhận nhiều phần quà**:
    - 1 người tặng có thể chuẩn bị nhiều phần quà và được mời lên tặng nhiều lần (số của họ bị loại, nhưng vẫn được mời lên trao các phần quà còn lại).
    - 1 người nhận có thể sở hữu nhiều số quà và nhận nhiều phần quà; quay trúng số nào chỉ loại đúng số đó.
- **Trang Setup & Số (`/#setup`)**:
  - Chỉ vào được khi nhập đúng mật khẩu Setup. Mật khẩu do máy chủ kiểm tra (biến `SETUP_PIN`), không nằm trong code hay dữ liệu gửi xuống trình duyệt. Phiên đăng nhập kéo dài 12 giờ.
  - Quản lý tách biệt **Số Quà** và **Danh sách Người chơi** (không hiển thị bộ phận; người không có số quà tự động không tham gia).
  - **Tải danh sách lên** từ file Excel/CSV gồm họ tên, số lượng quà và các số quà. File được kiểm tra từng dòng và xem trước trước khi lưu. File mẫu: [mau-danh-sach.xlsx](public/mau-danh-sach.xlsx).
  - Reset lượt quay, khôi phục dữ liệu PDF gốc, Export/Import JSON.

## Neon Postgres và mật khẩu Setup
Project Vercel `yep-gift` cần 2 biến môi trường (**Settings → Environment Variables**):

| Biến | Giá trị |
| --- | --- |
| `NEON_DATABASE_URL` | Connection string của project Neon `yep-gift` |
| `SETUP_PIN` | Mật khẩu vào trang Setup. Đổi giá trị này rồi deploy lại là đổi mật khẩu và đăng xuất mọi phiên cũ |

Repo này public, **không commit hai giá trị trên**. Lần mở web đầu tiên máy chủ tự tạo bảng ([schema.ts](server/schema.ts)) và nạp dữ liệu gốc.

## Chạy và deploy
API nằm ở `api/` và `server/`, chạy tại Singapore (`sin1`), cùng vùng với Neon.

```bash
npm install
npm run dev      # chỉ giao diện, dữ liệu lưu trên máy
npx vercel dev   # chạy cả API, cần 2 biến trên trong .env.local
```
