# Year End Party 2026 — Vòng Quay Quà Tặng

Ứng dụng web tổ chức trò chơi bốc thăm / trao quà Year End Party, hỗ trợ 2 chế độ chơi và trang Setup quản lý số cho Ban Tổ Chức.

## Tính năng chính
- **Trang Quay Số (`/`)**:
  - **Quay Số May Mắn**: Hiệu ứng quay số hồi hộp, âm thanh Web Audio, pháo hoa confetti.
  - **Hộp Quà Bí Ẩn**: Chọn trực tiếp các hộp quà mang số còn lại.
  - **Xử lý 2 trường hợp tặng quà**:
    - **Tự do**: Tự bóc quà hoặc mời bất kỳ ai lên tặng.
    - **Chỉ định người tặng**: Hiển thị rõ tên và số STT của người lên trao quà (VD: Hóa số 30 ← Điệp số 70).
  - Tự động loại số đã quay khỏi vòng quay tiếp theo (có nút Hoàn tác nếu bấm nhầm).
- **Trang Setup & Quản lý số (`/#setup`)**:
  - Bảo vệ bằng đăng nhập cho **3 thành viên BTC** (mã PIN mặc định: `2026`, có thể đổi trong giao diện).
  - Cảnh báo tự động nếu phát hiện **trùng số**.
  - Thêm/sửa/xóa nhân sự, chuyển trạng thái tham gia (người không có số sẽ tự động bị loại), Reset lượt quay, Export/Import JSON.

## Chạy ở máy cá nhân (Local)
```bash
npm install
npm run dev
```

## Deploy lên Cloudflare Pages
1. Kết nối repository GitHub này vào **Cloudflare Dashboard → Workers & Pages → Create → Pages → Connect to Git**.
2. Cấu hình build:
   - **Build command**: `npm run build`
   - **Build output directory**: `dist`
3. *(Khuyên dùng để đồng bộ nhiều thiết bị)* Tạo một **KV Namespace** trong Cloudflare và bind vào Pages project với tên biến **`YEP_KV`** (Settings → Functions → KV namespace bindings). Khi có `YEP_KV`, mọi thay đổi từ trang Setup sẽ tự động đồng bộ lên màn hình sân khấu!
