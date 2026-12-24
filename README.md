# YEP Gift — Year End Party 2026

Ứng dụng web tổ chức trò chơi bốc thăm & trao quà Year End Party (**YEP Gift**), giao diện vé lô tô (xem [UI_STYLE_GUIDE.md](UI_STYLE_GUIDE.md)), sử dụng **Vercel** + **Neon Serverless Postgres**.

## Tính năng chính
- **Trang Quay Số (`/`)**: một bảng số của mọi người, đánh số theo tên.
  - Bấm **Quay số** (hoặc phím cách), hoặc bấm thẳng một ô. App bốc người nhận, phần quà và người trao trong một lần. Có âm thanh và pháo giấy.
  - **Luật quay**, nằm trọn trong [draw.ts](src/utils/draw.ts):
    1. Quà ghi sẵn người nhận (đúng cặp) chỉ đến đúng người đó.
    2. Quà còn lại có người nhận ngẫu nhiên, nhưng không bao giờ là người đã chuẩn bị phần quà đó.
    3. Mỗi đợt chỉ quay trong những người đang nhận ít quà nhất: đợt 1 ai cũng nhận phần đầu, còn dư thì đợt 2 mới nhận phần thứ hai.
    4. Lên trao không ảnh hưởng lượt nhận.
  - **Người trao**: quà có ghi người trao thì mời đúng người đó. Quà tự do thì app chọn ngẫu nhiên, ưu tiên người chưa lên trao; người được chọn vắng mặt thì bấm "Chọn người khác".
  - **Đặt lại tất cả**: nút ở góc dưới đưa mọi quà về Chưa trao, giữ nguyên danh sách và cặp. Phải nhập mật khẩu Setup, và một bản sao lưu được tải về máy.
- **Trang Setup (`/#setup`)**:
  - Chỉ vào được khi nhập đúng mật khẩu Setup. Mật khẩu do máy chủ kiểm tra (biến `SETUP_PIN`), không nằm trong code hay dữ liệu gửi xuống trình duyệt. Phiên đăng nhập kéo dài 12 giờ.
  - Quản lý **Quà** (người trao, người nhận ghi sẵn hoặc ngẫu nhiên) và **Người chơi**. Ai có trong danh sách đều được quay, nên người không tham gia thì xóa khỏi danh sách. Setup báo thiếu hay dư bao nhiêu phần quà.
  - **Tải danh sách lên** từ file Excel/CSV gồm họ tên, số lượng quà và các số quà; chọn số quà đó là quà người ấy chuẩn bị hay quà dành cho người ấy. Muốn ghi sẵn cặp trong cùng file thì thêm sheet "Cặp cố định" (người nhận và các số quà họ sẽ nhận). File được kiểm tra từng dòng và xem trước trước khi lưu. File mẫu: [mau-danh-sach.xlsx](public/mau-danh-sach.xlsx).
  - Reset lượt quay, đánh số lại theo tên, khôi phục dữ liệu PDF gốc, Export/Import JSON.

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
